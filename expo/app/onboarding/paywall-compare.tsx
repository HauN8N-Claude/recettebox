import { useRouter } from "expo-router";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check } from "lucide-react-native";

import { Colors, Spacing } from "@/constants/theme";
import { OnboardingFooter } from "@/components/onboarding";
import { Reveal } from "@/components/Reveal";
import { useOnboardingStore } from "@/stores/onboardingStore";

// V1.0 gratuite : aucun prix affiché. L'offre payante reviendra avec RevenueCat.
const BENEFITS = [
  "10 recettes à importer gratuitement",
  "Depuis TikTok & Instagram, en un lien",
  "Liste de courses générée automatiquement",
  "Toutes tes recettes synchronisées",
];

export default function PaywallCompareScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const finish = useOnboardingStore((s) => s.finish);

  const onContinue = () => {
    finish();
    router.replace("/auth/signup");
  };

  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 16 }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Reveal delay={60}>
          <Text style={styles.eyebrow}>OFFERT POUR LE LANCEMENT</Text>
        </Reveal>

        <Reveal delay={140}>
          <Text style={styles.title}>Tout est offert pour commencer.</Text>
        </Reveal>

        <Reveal delay={220}>
          <Text style={styles.subtitle}>
            Crée ton compte et importe tes premières recettes, sans carte
            bancaire.
          </Text>
        </Reveal>

        <Reveal delay={300}>
          <View style={styles.benefits}>
            {BENEFITS.map((b, i) => (
              <View key={i} style={styles.benefitRow}>
                <View style={styles.checkCircle}>
                  <Check size={13} color={Colors.creme} strokeWidth={3} />
                </View>
                <Text style={styles.benefitText}>{b}</Text>
              </View>
            ))}
          </View>
        </Reveal>
      </ScrollView>

      <OnboardingFooter label="Commencer" onPress={onContinue} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: Colors.creme },
  content: {
    paddingHorizontal: Spacing.screen,
    paddingBottom: 24,
  },
  eyebrow: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    letterSpacing: 1.54,
    color: Colors.terracotta,
    marginBottom: 12,
  },
  title: {
    fontFamily: "Fraunces_400Regular_Italic",
    fontSize: 30,
    lineHeight: 36,
    color: Colors.encre,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    lineHeight: 22,
    color: Colors.cacao,
    marginTop: 10,
  },
  benefits: {
    marginTop: 28,
    gap: 16,
  },
  benefitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 999,
    backgroundColor: Colors.sauge,
    alignItems: "center",
    justifyContent: "center",
  },
  benefitText: {
    flex: 1,
    fontFamily: "Inter_500Medium",
    fontSize: 16,
    lineHeight: 22,
    color: Colors.encre,
  },
});
