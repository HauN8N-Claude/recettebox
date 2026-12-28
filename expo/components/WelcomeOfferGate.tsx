import { useRouter, useSegments } from "expo-router";
import { useEffect, useRef } from "react";

import { BYPASS_AUTH } from "@/constants/devFlags";
import {
  ensureNotificationPermission,
  registerPushTokenForUser,
} from "@/lib/pushNotifications";
import {
  ensurePurchasesUser,
  getCurrentOffering,
  getIsPremium,
  refreshTrialReminders,
} from "@/lib/purchases";
import { useAuthStore } from "@/stores/authStore";
import { usePendingImportStore } from "@/stores/pendingImportStore";
import { useWelcomeOfferStore } from "@/stores/welcomeOfferStore";

const OFFER_CHECK_TIMEOUT_MS = 5000;

type Phase = "idle" | "checking" | "opening" | "open" | "done";

async function canShowOffer(userId: string): Promise<boolean> {
  if (!(await ensurePurchasesUser(userId))) return false;
  const [offering, premium] = await Promise.all([
    getCurrentOffering(),
    getIsPremium(),
  ]);
  return !premium && !!offering && offering.availablePackages.length > 0;
}

function withTimeout(check: Promise<boolean>): Promise<boolean> {
  return Promise.race([
    check.catch(() => false),
    new Promise<boolean>((resolve) =>
      setTimeout(() => resolve(false), OFFER_CHECK_TIMEOUT_MS),
    ),
  ]);
}

async function askNotifications(userId: string): Promise<void> {
  const granted = await ensureNotificationPermission();
  if (!granted) return;
  registerPushTokenForUser(userId).catch(() => {});
  // Un essai démarré juste avant l'autorisation n'a pas encore ses rappels.
  refreshTrialReminders().catch(() => {});
}

/**
 * Après une inscription : ouvre l'offre Premium une seule fois, puis demande
 * les notifications quand elle est refermée. Pour tous les autres comptes, la
 * demande de notifications part tout de suite.
 */
export function WelcomeOfferGate() {
  const router = useRouter();
  const root = useSegments()[0] as string | undefined;
  const ready = useAuthStore((s) => s.ready);
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const hydrated = useWelcomeOfferStore((s) => s.hydrated);
  const signupInProgress = useWelcomeOfferStore((s) => s.signupInProgress);

  const phaseRef = useRef<Phase>("idle");
  const phaseUserRef = useRef<string | null>(null);
  const rootRef = useRef(root);

  useEffect(() => {
    rootRef.current = root;
    if (phaseUserRef.current !== userId) {
      phaseUserRef.current = userId;
      phaseRef.current = "idle";
    }
    if (BYPASS_AUTH || !ready || !userId || !hydrated || signupInProgress) return;

    const finish = () => {
      phaseRef.current = "done";
      askNotifications(userId).catch(() => {});
    };

    if (phaseRef.current === "opening" && root === "paywall") {
      phaseRef.current = "open";
      return;
    }
    if (phaseRef.current === "open" && root === "(tabs)") {
      finish();
      return;
    }
    if (phaseRef.current !== "idle") return;

    const { dueUserIds, consume } = useWelcomeOfferStore.getState();
    if (!dueUserIds.includes(userId)) {
      finish();
      return;
    }
    if (usePendingImportStore.getState().url) {
      consume(userId);
      finish();
      return;
    }
    if (root !== "(tabs)") return;

    phaseRef.current = "checking";
    withTimeout(canShowOffer(userId)).then((ok) => {
      if (phaseUserRef.current !== userId || phaseRef.current !== "checking") return;
      consume(userId);
      const stillFree =
        rootRef.current === "(tabs)" && !usePendingImportStore.getState().url;
      if (!ok || !stillFree) {
        finish();
        return;
      }
      phaseRef.current = "opening";
      router.push("/paywall");
    });
  }, [ready, userId, hydrated, signupInProgress, root, router]);

  return null;
}
