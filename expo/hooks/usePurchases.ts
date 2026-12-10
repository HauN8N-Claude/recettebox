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
//
// Tant que RevenueCat n'est pas branché (pas de clé, Expo Go, web), tout est
// inerte : supported=false, offering=null, et priceFor renvoie le fallback
// (= les prix dessinés dans le paywall). L'app ne crashe jamais.
// =============================================================================

import { useCallback, useEffect, useRef, useState } from "react";
import type { PurchasesOffering, PurchasesPackage } from "react-native-purchases";

import {
  addCustomerInfoListener,
  configurePurchases,
  ENTITLEMENT_ID,
  getCurrentOffering,
  getIsPremium,
  isPurchasesSupported,
  purchasePackage as doPurchase,
  restorePurchases as doRestore,
} from "@/lib/purchases";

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
  reason: "package_introuvable" | "non_supporte" | "erreur" | null;
};

export function usePurchases() {
  const [offering, setOffering] = useState<PurchasesOffering | null>(null);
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
      if (!mountedRef.current) return;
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

  return { offering, isPremium, loading, supported, purchase, restore, priceFor };
}
