import { Stack, useSegments } from "expo-router";
import React, { useEffect } from "react";

import { Colors } from "@/constants/theme";
import { track } from "@/lib/analytics";

const NOT_A_STEP = ["index", "analytics-consent"];

export default function OnboardingLayout() {
  const segments = useSegments() as string[];
  const step = segments[0] === "onboarding" ? segments[1] : undefined;

  useEffect(() => {
    if (step && !NOT_A_STEP.includes(step)) {
      track("onboarding_step_viewed", { step });
    }
  }, [step]);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.creme },
        animation: "slide_from_right",
        gestureEnabled: false,
      }}
    />
  );
}
