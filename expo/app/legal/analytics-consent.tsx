import { useRouter } from "expo-router";
import React from "react";

import { AnalyticsConsentScreen } from "@/components/AnalyticsConsentScreen";

export default function LegalAnalyticsConsent() {
  const router = useRouter();
  return <AnalyticsConsentScreen onDone={() => router.back()} />;
}
