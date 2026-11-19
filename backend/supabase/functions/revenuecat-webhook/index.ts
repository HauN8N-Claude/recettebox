// =============================================================================
// Edge Function : POST /revenuecat-webhook
// =============================================================================
// Reçoit les webhooks RevenueCat et met à jour public.subscriptions, qui fait
// autorité pour les quotas (cf. Edge Function imports/ + vue user_import_quota).
//
// Sécurité : RevenueCat envoie l'en-tête `Authorization` égal à la valeur que
// tu configures dans le dashboard (Project > Integrations > Webhooks >
// Authorization header). On la compare à REVENUECAT_WEBHOOK_SECRET.
//   → Déclare le secret : supabase secrets set REVENUECAT_WEBHOOK_SECRET=...
//   → Déploie sans vérif JWT : supabase functions deploy revenuecat-webhook --no-verify-jwt
//     (l'appel vient de RevenueCat, pas d'un user Supabase authentifié).
//
// Modèle de données (cf. 0001_init_schema.sql + 0008_premium_plans_enum.sql) :
//   - un seul abonnement status='active' par user (index unique partiel)
//   - plan ∈ free | premium_weekly | premium_monthly | premium_annual | premium_lifetime
//   - status ∈ active | expired | cancelled
//   - app_user_id RevenueCat = user.id Supabase (posé via Purchases.logIn côté app)
//
// Stratégie d'upsert :
//   - Événement "grant" (achat / renouvellement) : on expire TOUTE ligne active
//     de l'user, puis on insère une nouvelle ligne active (plan + expires_at).
//   - Événement "revoke" (expiration) : on expire la ligne active premium.
//     Plus aucune ligne active ⇒ la vue retombe sur 'free' (coalesce). On ne
//     réinsère PAS de ligne free (inutile).
//   - CANCELLATION (auto-renew coupé mais encore abonné) et BILLING_ISSUE
//     (période de grâce) : on NE touche à rien, l'accès reste actif jusqu'à
//     l'EXPIRATION effective.
// =============================================================================

import { createClient } from "npm:@supabase/supabase-js@2.45.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const WEBHOOK_SECRET = Deno.env.get("REVENUECAT_WEBHOOK_SECRET") ?? "";

type SubPlan =
  | "free"
  | "premium_weekly"
  | "premium_monthly"
  | "premium_annual"
  | "premium_lifetime";

type SubStatus = "active" | "expired" | "cancelled";

// Événements RevenueCat qui ACCORDENT / PROLONGENT l'accès premium.
const GRANT_EVENTS = new Set([
  "INITIAL_PURCHASE",
  "RENEWAL",
  "UNCANCELLATION",
  "PRODUCT_CHANGE",
  "NON_RENEWING_PURCHASE", // achat "à vie" (non consommable)
  "SUBSCRIPTION_EXTENDED",
]);

// Événements qui RÉVOQUENT l'accès.
const REVOKE_EVENTS = new Set(["EXPIRATION"]);

// Repli si la migration 0008 n'est pas appliquée sur la base : vers quelle
// valeur historique de l'enum retomber pour ne jamais perdre un achat payé.
const LEGACY_ENUM_FALLBACK: Partial<Record<SubPlan, SubPlan>> = {
  premium_weekly: "premium_monthly",
  premium_lifetime: "premium_annual",
};

// Événements volontairement ignorés (accès inchangé) :
//   CANCELLATION (auto-renew off), BILLING_ISSUE (grâce), SUBSCRIBER_ALIAS,
//   TRANSFER, TEST, etc.

/**
 * Déduit le plan enum depuis le product_id RevenueCat (= l'id de produit
 * App Store / Google Play). Convention recommandée pour nommer tes produits
 * dans App Store Connect : inclure la période dans l'identifiant, p.ex.
 *   com.recettebox.premium.weekly / .monthly / .annual / .lifetime
 * Le matching est volontairement tolérant (insensible à la casse, sous-chaîne).
 */
function planFromProductId(
  productId: string | undefined,
  periodType: string | undefined,
): SubPlan {
  const p = (productId ?? "").toLowerCase();
  if (p.includes("lifetime") || p.includes("life") || p.includes("forever")) {
    return "premium_lifetime";
  }
  if (p.includes("week")) return "premium_weekly";
  if (p.includes("year") || p.includes("annual") || p.includes("annuel")) {
    return "premium_annual";
  }
  if (p.includes("month") || p.includes("mensuel")) return "premium_monthly";

  // Repli : period_type RevenueCat ("NORMAL" / "TRIAL" / ...) ne porte pas la
  // durée. On ne peut pas déduire précisément → premium_monthly par défaut.
  // L'important pour le quota : tout ce qui n'est pas "free" = premium.
  console.warn(
    `[revenuecat-webhook] product_id non reconnu ("${productId}", period="${periodType}") → premium_monthly par défaut`,
  );
  return "premium_monthly";
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  // 1. Authentification du webhook (secret partagé)
  if (!WEBHOOK_SECRET) {
    console.error("[revenuecat-webhook] REVENUECAT_WEBHOOK_SECRET non défini");
    return json({ error: "Webhook secret not configured" }, 500);
  }
  const auth = req.headers.get("Authorization") ?? "";
  if (auth !== WEBHOOK_SECRET) {
    return json({ error: "Unauthorized" }, 401);
  }

  // 2. Parse body
  let payload: { event?: Record<string, unknown> };
  try {
    payload = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const event = payload.event ?? {};
  const type = String(event.type ?? "");
  const userId = String(event.app_user_id ?? "");
  const productId =
    (event.product_id as string | undefined) ??
    (event.product_identifier as string | undefined);
  const periodType = event.period_type as string | undefined;
  const expirationMs = event.expiration_at_ms as number | undefined;
  const transactionId =
    (event.transaction_id as string | undefined) ??
    (event.original_transaction_id as string | undefined) ??
    null;

  if (!userId) {
    // RevenueCat peut envoyer des events de test sans app_user_id exploitable.
    return json({ ok: true, ignored: "missing app_user_id", type });
  }

  // Événements sans effet sur l'accès (CANCELLATION, BILLING_ISSUE, TEST, ...)
  const isGrant = GRANT_EVENTS.has(type);
  const isRevoke = REVOKE_EVENTS.has(type);
  if (!isGrant && !isRevoke) {
    return json({ ok: true, ignored: type, user: userId });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  // Toujours expirer la ligne active courante (satisfait l'index unique partiel
  // et "remet à zéro" avant un éventuel ré-insert).
  const { error: expireError } = await supabase
    .from("subscriptions")
    .update({ status: "expired" as SubStatus })
    .eq("user_id", userId)
    .eq("status", "active");

  if (expireError) {
    console.error("[revenuecat-webhook] expire active a échoué", expireError);
    return json({ error: "DB update failed", details: expireError.message }, 500);
  }

  if (isRevoke) {
    // Plus de ligne active ⇒ la vue user_import_quota retombe sur 'free'.
    return json({ ok: true, action: "revoked", user: userId, type });
  }

  // 3. Grant : insérer la nouvelle ligne active.
  const plan = planFromProductId(productId, periodType);
  const isLifetime = plan === "premium_lifetime";
  const expiresAt =
    isLifetime || !expirationMs ? null : new Date(expirationMs).toISOString();

  const insertActive = (p: SubPlan) =>
    supabase.from("subscriptions").insert({
      user_id: userId,
      plan: p,
      status: "active" as SubStatus,
      expires_at: expiresAt,
      store_subscription_id: transactionId,
    });

  let effectivePlan = plan;
  let { error: insertError } = await insertActive(effectivePlan);

  // Filet de sécurité : si 0008_premium_plans_enum.sql n'est pas (encore)
  // appliquée sur la base, 'premium_weekly' / 'premium_lifetime' n'existent pas
  // dans l'enum et l'insert échoue (code 22P02 / "invalid input value for
  // enum"). Sans repli, un achat RÉEL serait perdu : l'utilisateur a payé et
  // resterait en 'free'. On retombe donc sur une valeur historique de l'enum.
  // Le quota (checkQuota + vue user_import_quota) ne distingue que
  // "free vs le reste", donc l'accès premium est correct dans les deux cas ;
  // seule l'étiquette de la formule est approximative, et le log le signale.
  const isUnknownEnumValue =
    !!insertError &&
    (insertError.code === "22P02" ||
      /invalid input value for enum/i.test(insertError.message ?? ""));
  const fallbackPlan = LEGACY_ENUM_FALLBACK[plan];

  if (isUnknownEnumValue && fallbackPlan) {
    console.warn(
      `[revenuecat-webhook] l'enum subscription_plan ne connaît pas "${plan}" → repli sur "${fallbackPlan}". ACTION REQUISE : applique la migration 0008_premium_plans_enum.sql.`,
    );
    effectivePlan = fallbackPlan;
    ({ error: insertError } = await insertActive(effectivePlan));
  }

  if (insertError) {
    console.error("[revenuecat-webhook] insert active a échoué", insertError);
    return json({ error: "DB insert failed", details: insertError.message }, 500);
  }

  return json({
    ok: true,
    action: "granted",
    user: userId,
    plan: effectivePlan,
    requested_plan: plan,
    expires_at: expiresAt,
    type,
  });
});
