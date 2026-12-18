import PostHog from "posthog-react-native";

import { useAnalyticsConsentStore } from "@/stores/analyticsConsentStore";

const API_KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY;
const HOST = "https://eu.i.posthog.com";

// Liste fermée : tout ce qui n'est pas ici est bloqué avant l'envoi. La
// politique de confidentialité décrit exactement ces événements, donc la
// mettre à jour en même temps que cette liste.
type AnalyticsEvents = {
  onboarding_started: undefined;
  onboarding_step_viewed: { step: string };
  onboarding_completed: undefined;
  account_created: undefined;
  import_started: undefined;
  import_succeeded: undefined;
  import_failed: { reason: string };
  shopping_list_shared: undefined;
  paywall_viewed: undefined;
  purchase_started: { plan: string };
  purchase_succeeded: { plan: string };
};

const ALLOWED_EVENTS: Record<keyof AnalyticsEvents, true> = {
  onboarding_started: true,
  onboarding_step_viewed: true,
  onboarding_completed: true,
  account_created: true,
  import_started: true,
  import_succeeded: true,
  import_failed: true,
  shopping_list_shared: true,
  paywall_viewed: true,
  purchase_started: true,
  purchase_succeeded: true,
};

type EventArgs<E extends keyof AnalyticsEvents> =
  AnalyticsEvents[E] extends undefined ? [] : [AnalyticsEvents[E]];

let client: PostHog | null = null;

function hasConsent(): boolean {
  return useAnalyticsConsentStore.getState().consent === true;
}

// Un message d'erreur peut citer un lien importé, un email ou un bout de
// recette : on retire tout ce qui y ressemble.
function scrub(text: string): string {
  return text
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, "[lien]")
    .replace(/\bwww\.\S+/gi, "[lien]")
    .replace(/[^\s@"'<>]+@[^\s@"'<>]+/g, "[email]")
    .replace(/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/gi, "[id]")
    .replace(/(["'`«]).{40,}?(["'`»])/gs, "$1[texte]$2")
    .slice(0, 300);
}

function createClient(apiKey: string): PostHog {
  return new PostHog(apiKey, {
    host: HOST,
    // Le client n'existe qu'après un accord : avec `false`, l'événement envoyé
    // juste après « accepter » serait perdu.
    defaultOptIn: true,
    personProfiles: "never",
    disableGeoip: true,
    captureAppLifecycleEvents: false,
    enableSessionReplay: false,
    setDefaultPersonProperties: false,
    preloadFeatureFlags: false,
    disableRemoteFeatureFlags: true,
    disableSurveys: true,
    errorTracking: {
      autocapture: {
        uncaughtExceptions: true,
        unhandledRejections: true,
        console: false,
        nativeCrashes: false,
      },
    },
    before_send: (event) => {
      if (!event || !hasConsent()) return null;
      const properties = { ...event.properties };

      if (event.event === "$exception") {
        const list = properties.$exception_list as
          | { type: string; value?: string }[]
          | undefined;
        if (!Array.isArray(list)) return null;
        properties.$exception_list = list.map((item) => ({
          ...item,
          value: scrub(item.value ?? ""),
        }));
        delete properties.$exception_steps;
        delete properties.$exception_message;
      } else if (!(event.event in ALLOWED_EVENTS)) {
        return null;
      }

      return { ...event, properties, $set: undefined, $set_once: undefined };
    },
  });
}

async function stop(current: PostHog) {
  await current.ready();
  if (hasConsent()) return;
  current.reset();
  // `reset()` garde la file d'attente : on la vide pour que rien ne parte
  // après un refus.
  current.setPersistedProperty(
    "queue" as Parameters<PostHog["setPersistedProperty"]>[0],
    null,
  );
  await current.optOut();
}

function applyConsent() {
  if (!API_KEY) return;
  if (hasConsent()) {
    client ??= createClient(API_KEY);
    client.optIn().catch(() => {});
  } else if (client) {
    stop(client).catch(() => {});
  }
}

let initialized = false;

/** Aucun contact avec PostHog tant que la personne n'a pas accepté. */
export function initAnalytics() {
  if (initialized) return;
  initialized = true;
  applyConsent();
  useAnalyticsConsentStore.subscribe((state, previous) => {
    if (state.consent !== previous.consent) applyConsent();
  });
}

export function track<E extends keyof AnalyticsEvents>(
  event: E,
  ...args: EventArgs<E>
) {
  if (!client || !hasConsent()) return;
  client.capture(event, args[0]);
}

export function captureError(error: unknown) {
  if (!client || !hasConsent()) return;
  client.captureException(error);
}

/** À la déconnexion : le prochain compte sur ce téléphone n'est pas relié au précédent. */
export function resetAnalytics() {
  if (!client) return;
  client.reset();
  applyConsent();
}
