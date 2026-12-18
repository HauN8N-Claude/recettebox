import { useRouter } from "expo-router";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check } from "lucide-react-native";

import { Colors, Spacing } from "@/constants/theme";
import { OnboardingFooter } from "@/components/onboarding";
import { Reveal } from "@/components/Reveal";
import { track } from "@/lib/analytics";
import { useOnboardingStore, type OnboardingAnswers } from "@/stores/onboardingStore";

type Saved = NonNullable<OnboardingAnswers["q4_weeklySaved"]>;
type Ratio = NonNullable<OnboardingAnswers["q5_cooked_ratio"]>;

const SAVED_TEXT: Record<Saved, string> = {
  few: "1 à 3",
  ten: "4 à 10",
  many: "11 à 20",
  countless: "plus de 20",
};

const RESULTS: Record<Ratio, { title: string; situation: string; goal: string }> = {
  none: {
    title: "Ta première recette t'attend.",
    situation: "mais tu n'en as encore cuisiné aucune.",
    goal: "Choisis une recette facile et cuisine-la cette semaine.",
  },
  few: {
    title: "Tes envies sont là. Passons en cuisine.",
    situation: "mais tu n'en cuisines que quelques-unes.",
    goal: "Cuisine une recette enregistrée cette semaine.",
  },
  half: {
    title: "Tu es déjà sur la bonne voie.",
    situation: "et tu en cuisines environ la moitié.",
    goal: "Cuisine une recette de plus cette semaine.",
  },
  almost_all: {
    title: "Tu cuisines déjà. Gardons tout au même endroit.",
    situation: "et tu les cuisines presque toutes.",
    goal: "Importe tes 3 recettes préférées.",
  },
};

const BENEFITS = [
  "10 recettes à importer gratuitement",
  "Les ingrédients et les étapes au même endroit",
  "Ta liste de courses prête pour chaque recette",
];

export default function ResultScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const finish = useOnboardingStore((s) => s.finish);
  const saved = useOnboardingStore((s) => s.q4_weeklySaved);
  const ratio = useOnboardingStore((s) => s.q5_cooked_ratio);
  const result = RESULTS[ratio ?? "few"];

  const onContinue = () => {
    finish();
    track("onboarding_completed");
    router.replace("/auth/signup");
  };

  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 16 }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Reveal delay={60}>
          <Text style={styles.eyebrow}>TON POINT DE DÉPART</Text>
        </Reveal>

        <Reveal delay={140}>
          <Text style={styles.title}>{result.title}</Text>
        </Reveal>

        {saved && ratio && (
          <Reveal delay={220}>
            <Text style={styles.subtitle}>
              {`Tu enregistres ${SAVED_TEXT[saved]} recettes par semaine, ${result.situation}`}
            </Text>
          </Reveal>
        )}

        <Reveal delay={300}>
          <View style={styles.goalCard}>
            <Text style={styles.goalLabel}>Ton premier objectif</Text>
            <Text style={styles.goalText}>{result.goal}</Text>
          </View>
        </Reveal>

        <Reveal delay={380}>
          <Text style={styles.sectionLabel}>Pour commencer</Text>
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
          <Text style={styles.note}>Sans carte bancaire.</Text>
        </Reveal>
      </ScrollView>

      <OnboardingFooter label="Créer mon compte" onPress={onContinue} />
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
  goalCard: {
    marginTop: 28,
    padding: 20,
    borderRadius: 22,
    backgroundColor: Colors.cremeDeep,
    borderWidth: 1,
    borderColor: Colors.rule,
    gap: 8,
  },
  goalLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.terracotta,
  },
  goalText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 18,
    lineHeight: 25,
    color: Colors.encre,
  },
  sectionLabel: {
    marginTop: 28,
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.encre,
  },
  note: {
    marginTop: 18,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.cacao,
  },
  benefits: {
    marginTop: 14,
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
