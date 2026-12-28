// =============================================================================
// lib/purchases.ts — wrapper bas-niveau RevenueCat (StoreKit / Google Play)
// =============================================================================
// Monétisation V1.0 (09/11/2026). On ne dépend PAS statiquement de
// `react-native-purchases` : le module est chargé en `require` paresseux, ce qui
// permet :
//   - de ne pas casser le bundle web (react-native-web) où le natif n'existe pas
//   - de ne pas crasher sous Expo Go (module natif absent → require échoue →
//     tout devient no-op, le paywall affiche juste "indisponible")
//
// La clé API publique RevenueCat se branche via variable d'env (voir .env) :
//   EXPO_PUBLIC_REVENUECAT_IOS_KEY=appl_xxx
//   EXPO_PUBLIC_REVENUECAT_ANDROID_KEY=goog_xxx   (optionnel pour l'instant)
//
// L'autorité des quotas reste le serveur (table public.subscriptions, mise à
// jour par le webhook revenuecat-webhook/). RevenueCat côté app sert à (1)
// déclencher l'achat et (2) débloquer l'UI instantanément via l'entitlement.
// =============================================================================

import { Platform } from "react-native";
import type {
  CustomerInfo,
  PurchasesOffering,
  PurchasesPackage,
} from "react-native-purchases";

import { syncTrialReminders } from "@/lib/trialReminders";

/** Id de l'entitlement configuré dans le dashboard RevenueCat. */
export const ENTITLEMENT_ID = "Premium";

const IOS_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY;
const ANDROID_KEY = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let Purchases: any = null;
let loadAttempted = false;
let configured = false;

/** Charge le module natif de façon paresseuse (no-op sur web / Expo Go). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function load(): any | null {
  if (Platform.OS === "web") return null;
  if (!loadAttempted) {
    loadAttempted = true;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require("react-native-purchases");
      Purchases = mod.default ?? mod;
    } catch {
      Purchases = null;
    }
  }
  return Purchases;
}

function apiKeyForPlatform(): string | undefined {
  if (Platform.OS === "ios") return IOS_KEY;
  if (Platform.OS === "android") return ANDROID_KEY;
  return undefined;
}

/** True si l'achat in-app est réellement opérant sur cet appareil/build. */
export function isPurchasesSupported(): boolean {
  return Platform.OS !== "web" && !!apiKeyForPlatform() && !!load();
}

/** À appeler une fois au boot de l'app. Idempotent. */
export function configurePurchases(): void {
  if (configured) return;
  const P = load();
  const apiKey = apiKeyForPlatform();
  if (!P || !apiKey) {
    if (Platform.OS !== "web") {
      console.warn(
        "[purchases] RevenueCat non configuré (clé API EXPO_PUBLIC_REVENUECAT_* manquante). Paywall en lecture seule.",
      );
    }
    return;
  }
  try {
    if (__DEV__ && P.LOG_LEVEL) {
      P.setLogLevel(P.LOG_LEVEL.WARN);
    }
    P.configure({ apiKey });
    configured = true;
  } catch (e) {
    console.warn("[purchases] configure a échoué", e);
  }
}

/**
 * Associe l'achat à l'utilisateur Supabase (app_user_id côté RevenueCat).
 * Renvoie false si l'association n'a pas pu se faire.
 */
export async function identifyPurchasesUser(userId: string): Promise<boolean> {
  const P = load();
  if (!P || !configured) return false;
  try {
    const { customerInfo } = await P.logIn(userId);
    syncTrialReminders(customerInfo);
    return true;
  } catch (e) {
    console.warn("[purchases] logIn a échoué", e);
    return false;
  }
}

/** Vérifie que RevenueCat est bien sur ce compte, et l'y associe sinon. */
export async function ensurePurchasesUser(userId: string): Promise<boolean> {
  const P = load();
  if (!P || !configured) return false;
  try {
    if ((await P.getAppUserID()) === userId) return true;
  } catch {
    return false;
  }
  return identifyPurchasesUser(userId);
}

/** Reprogramme les rappels d'essai d'après l'abonnement actuel. */
export async function refreshTrialReminders(): Promise<void> {
  const P = load();
  if (!P || !configured) return;
  try {
    await syncTrialReminders(await P.getCustomerInfo());
  } catch (e) {
    console.warn("[purchases] rappels d'essai non actualisés", e);
  }
}

/** Repasse RevenueCat en utilisateur anonyme (à la déconnexion). */
export async function logOutPurchases(): Promise<void> {
  const P = load();
  if (!P || !configured) return;
  try {
    await P.logOut();
  } catch {
    // RevenueCat refuse logOut si déjà anonyme — sans conséquence.
  }
}

export function isEntitlementActive(info: CustomerInfo): boolean {
  return !!info.entitlements.active[ENTITLEMENT_ID];
}

/** Offre "current" configurée dans RevenueCat (contient les packages à vendre). */
export async function getCurrentOffering(): Promise<PurchasesOffering | null> {
  const P = load();
  if (!P || !configured) return null;
  try {
    const offerings = await P.getOfferings();
    return offerings.current ?? null;
  } catch (e) {
    console.warn("[purchases] getOfferings a échoué", e);
    return null;
  }
}

/** INTRO_ELIGIBILITY_STATUS_ELIGIBLE (enum natif, non importable statiquement). */
const TRIAL_ELIGIBLE = 2;

/**
 * Ids des produits dont l'essai gratuit est encore disponible pour ce compte
 * store. Statut inconnu ou erreur → exclu : on ne promet pas un essai incertain.
 */
export async function getTrialEligibleIds(
  productIds: string[],
): Promise<string[]> {
  const P = load();
  if (!P || !configured || productIds.length === 0) return [];
  try {
    const res: Record<string, { status: number }> =
      await P.checkTrialOrIntroductoryPriceEligibility(productIds);
    return productIds.filter((id) => res[id]?.status === TRIAL_ELIGIBLE);
  } catch (e) {
    console.warn("[purchases] vérification de l'essai a échoué", e);
    return [];
  }
}

export async function getIsPremium(): Promise<boolean> {
  const P = load();
  if (!P || !configured) return false;
  try {
    const info = await P.getCustomerInfo();
    return isEntitlementActive(info);
  } catch {
    return false;
  }
}

export type PurchaseResult = { premium: boolean; cancelled: boolean };

export async function purchasePackage(
  pkg: PurchasesPackage,
): Promise<PurchaseResult> {
  const P = load();
  if (!P || !configured) return { premium: false, cancelled: false };
  try {
    const { customerInfo } = await P.purchasePackage(pkg);
    syncTrialReminders(customerInfo);
    return { premium: isEntitlementActive(customerInfo), cancelled: false };
  } catch (e) {
    // react-native-purchases pose `userCancelled` sur l'erreur quand l'user
    // ferme la feuille d'achat Apple/Google.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((e as any)?.userCancelled) return { premium: false, cancelled: true };
    throw e;
  }
}

export async function restorePurchases(): Promise<boolean> {
  const P = load();
  if (!P || !configured) return false;
  const info = await P.restorePurchases();
  syncTrialReminders(info);
  return isEntitlementActive(info);
}

/** Écoute les mises à jour d'entitlement (renouvellement, achat sur autre device). */
export function addCustomerInfoListener(
  cb: (info: CustomerInfo) => void,
): () => void {
  const P = load();
  if (!P || !configured) return () => {};
  P.addCustomerInfoUpdateListener(cb);
  return () => {
    try {
      P.removeCustomerInfoUpdateListener(cb);
    } catch {
      // ignore
    }
  };
}
