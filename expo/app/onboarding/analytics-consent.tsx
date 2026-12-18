import { useRouter } from "expo-router";
import React from "react";

import { AnalyticsConsentScreen } from "@/components/AnalyticsConsentScreen";
import { track } from "@/lib/analytics";

export default function OnboardingAnalyticsConsent() {
  const router = useRouter();
  return (
    <AnalyticsConsentScreen
      onDone={() => {
        track("onboarding_started");
        router.replace("/onboarding/q4");
      }}
    />
  );
}
