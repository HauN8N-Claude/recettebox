// =============================================================================
// hooks/usePurchases.ts — état achat in-app pour l'UI du paywall
// =============================================================================
// S'appuie sur lib/purchases.ts (wrapper RevenueCat). Expose à l'écran paywall :
//   - offering        : l'offre RevenueCat courante (null tant que non chargée)
//   - isPremium       : l'entitlement "Premium" est-il actif
//   - loading         : chargement initial de l'offre + customerInfo
//   - supported       : l'achat est-il opérant (clé API + build natif)
//   - purchase(plan)   : lance l'achat du package correspondant au PlanId
//   - restore()        : restaure les achats (exigence Apple)
//   - priceFor(plan, fallback) : prix localisé du store, sinon le prix affiché
//   - hasTrial(plan)  : l'essai gratuit est-il encore proposé à ce compte store
//   - annualDeal      : économie et prix par mois de l'annuel, calculés sur les
//                       prix réels (null tant que l'offre n'est pas chargée)
//
// Tant que RevenueCat n'est pas branché (pas de clé, Expo Go, web), tout est
// inerte : supported=false, offering=null, et priceFor renvoie le fallback
// (= les prix dessinés dans le paywall). L'app ne crashe jamais.
// =============================================================================

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PurchasesOffering, PurchasesPackage } from "react-native-purchases";

import {
  addCustomerInfoListener,
  configurePurchases,
  ensurePurchasesUser,
  ENTITLEMENT_ID,
  getCurrentOffering,
  getIsPremium,
  getTrialEligibleIds,
  isPurchasesSupported,
  purchasePackage as doPurchase,
  restorePurchases as doRestore,
} from "@/lib/purchases";
import { useAuthStore } from "@/stores/authStore";

/** Un achat fait sans compte reconnu ne débloquerait pas Premium. */
async function isAccountLinked(): Promise<boolean> {
  const userId = useAuthStore.getState().user?.id;
  return !!userId && (await ensurePurchasesUser(userId));
}

export type PlanId = "weekly" | "monthly" | "annual" | "lifetime";

/** PlanId → PACKAGE_TYPE RevenueCat (valeurs string stables de l'enum natif). */
const PACKAGE_TYPE_BY_PLAN: Record<PlanId, string> = {
  weekly: "WEEKLY",
  monthly: "MONTHLY",
  annual: "ANNUAL",
  lifetime: "LIFETIME",
};

function findPackage(
  offering: PurchasesOffering | null,
  plan: PlanId,
): PurchasesPackage | null {
  if (!offering) return null;
  const wanted = PACKAGE_TYPE_BY_PLAN[plan];
  return (
    offering.availablePackages.find((p) => p.packageType === wanted) ?? null
  );
}

export type PurchaseOutcome = {
  ok: boolean;
  cancelled: boolean;
  reason:
    | "package_introuvable"
    | "non_supporte"
    | "compte_non_reconnu"
    | "erreur"
    | null;
};

export type AnnualDeal = {
  savingsPercent: number | null;
  perMonth: string | null;
};

function computeAnnualDeal(offering: PurchasesOffering | null): AnnualDeal | null {
  if (!offering) return null;
  const annual = findPackage(offering, "annual")?.product;
  const monthly = findPackage(offering, "monthly")?.product;

  let savingsPercent: number | null = null;
  if (
    annual &&
    monthly &&
    monthly.price > 0 &&
    annual.currencyCode === monthly.currencyCode
  ) {
    // Arrondi vers le bas : ne jamais annoncer plus que l'économie réelle.
    const pct = Math.floor((1 - annual.price / (monthly.price * 12)) * 100);
    if (pct > 0) savingsPercent = pct;
  }
  return { savingsPercent, perMonth: annual?.pricePerMonthString ?? null };
}

export function usePurchases() {
  const [offering, setOffering] = useState<PurchasesOffering | null>(null);
  const [trialIds, setTrialIds] = useState<string[]>([]);
  const [isPremium, setIsPremium] = useState(false);
  const [loading, setLoading] = useState(true);
  const supported = isPurchasesSupported();
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    // Filet de sécurité : configure() est idempotent (déjà appelé au boot).
    configurePurchases();

    (async () => {
      const [off, premium] = await Promise.all([
        getCurrentOffering(),
        getIsPremium(),
      ]);
      const eligible = await getTrialEligibleIds(
        off?.availablePackages.map((p) => p.product.identifier) ?? [],
      );
      if (!mountedRef.current) return;
      setTrialIds(eligible);
      setOffering(off);
      setIsPremium(premium);
      setLoading(false);
    })().catch(() => {
      if (mountedRef.current) setLoading(false);
    });

    const unsub = addCustomerInfoListener((info) => {
      if (!mountedRef.current) return;
      setIsPremium(!!info.entitlements.active[ENTITLEMENT_ID]);
    });

    return () => {
      mountedRef.current = false;
      unsub();
    };
  }, []);

  const purchase = useCallback(
    async (plan: PlanId): Promise<PurchaseOutcome> => {
      if (!supported) {
        return { ok: false, cancelled: false, reason: "non_supporte" };
      }
      const pkg = findPackage(offering, plan);
      if (!pkg) {
        return { ok: false, cancelled: false, reason: "package_introuvable" };
      }
      try {
        if (!(await isAccountLinked())) {
          return { ok: false, cancelled: false, reason: "compte_non_reconnu" };
        }
        const res = await doPurchase(pkg);
        if (res.premium && mountedRef.current) setIsPremium(true);
        return {
          ok: res.premium,
          cancelled: res.cancelled,
          reason: res.cancelled ? null : res.premium ? null : "erreur",
        };
      } catch {
        return { ok: false, cancelled: false, reason: "erreur" };
      }
    },
    [offering, supported],
  );

  const restore = useCallback(async (): Promise<boolean> => {
    if (!(await isAccountLinked())) throw new Error("compte_non_reconnu");
    const premium = await doRestore();
    if (mountedRef.current) setIsPremium(premium);
    return premium;
  }, []);

  const priceFor = useCallback(
    (plan: PlanId, fallback: string): string => {
      const pkg = findPackage(offering, plan);
      return pkg?.product?.priceString ?? fallback;
    },
    [offering],
  );

  const hasTrial = useCallback(
    (plan: PlanId): boolean => {
      if (plan === "lifetime") return false;
      // Offre non chargée : aucun achat possible, on garde les textes dessinés.
      if (!offering) return true;
      const pkg = findPackage(offering, plan);
      return !!pkg && trialIds.includes(pkg.product.identifier);
    },
    [offering, trialIds],
  );

  const annualDeal = useMemo(() => computeAnnualDeal(offering), [offering]);

  return {
    offering,
    isPremium,
    loading,
    supported,
    purchase,
    restore,
    priceFor,
    hasTrial,
    annualDeal,
  };
}
