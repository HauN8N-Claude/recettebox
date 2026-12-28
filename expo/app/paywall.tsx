/**
 * Paywall in-app — déclenché depuis le profil ou quand un user free atteint
 * son quota d'imports offerts (cf. Edge Function imports/ code QUOTA_FREE_REACHED).
 *
 * Comportement :
 *   - bouton de fermeture (X) en haut à droite
 *   - annuel + mensuel visibles, les autres derrière "Voir toutes les formules"
 *   - tout ce qui parle d'essai gratuit disparaît si le compte store n'y a plus droit
 *   - le CTA déclenche l'achat in-app réel (RevenueCat /
 *     StoreKit, cf. hooks/usePurchases + lib/purchases)
 *   - bouton "Restaurer mes achats" (exigence App Store) + liens CGU/Confidentialité
 *   - dismiss → router.back()
 *
 * Sur web / Expo Go / build sans clé RevenueCat, l'achat est inopérant
 * (supported=false) : le CTA affiche une alerte "indisponible", les prix
 * dessinés restent affichés. Les prix réels (localisés App Store) remplacent
 * automatiquement les prix dessinés dès que l'offre RevenueCat est chargée,
 * et l'économie / le prix par mois de l'annuel sont calculés dessus.
 */
import { Stack, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, X } from "lucide-react-native";
import * as Haptics from "expo-haptics";

import { Colors, Radius, Spacing } from "@/constants/theme";
import { PressableScale } from "@/components/PressableScale";
import { Reveal } from "@/components/Reveal";
import {
  usePurchases,
  type AnnualDeal,
  type PlanId,
} from "@/hooks/usePurchases";
import { track } from "@/lib/analytics";

type Plan = {
  id: PlanId;
  title: string;
  price: string;
  period: string;
};

const MAIN_PLANS: Plan[] = [
  { id: "annual", title: "Annuel", price: "49,99€", period: "/ an" },
  { id: "monthly", title: "Mensuel", price: "5,99€", period: "/ mois" },
];

const OTHER_PLANS: Plan[] = [
  { id: "weekly", title: "Hebdomadaire", price: "3,49€", period: "/ semaine" },
  { id: "lifetime", title: "À vie", price: "79,90€", period: "paiement unique" },
];

const ALL_PLANS = [...MAIN_PLANS, ...OTHER_PLANS];

const DRAWN_ANNUAL_DEAL: AnnualDeal = { savingsPercent: 30, perMonth: "4,17€" };

const BENEFITS = [
  "Beaucoup plus d'imports depuis TikTok & Instagram",
  "Liste de courses générée automatiquement",
  "Toutes tes recettes synchronisées",
];

export default function PaywallScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState<PlanId>("annual");
  const [showAll, setShowAll] = useState(false);
  const [purchasing, setPurchasing] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const { supported, purchase, restore, priceFor, hasTrial, annualDeal } =
    usePurchases();

  const plans = showAll ? ALL_PLANS : MAIN_PLANS;
  const deal = annualDeal ?? DRAWN_ANNUAL_DEAL;
  const selectedPlan =
    ALL_PLANS.find((p) => p.id === selected) ?? MAIN_PLANS[0];
  const selectedHasTrial = hasTrial(selected);
  const anyTrial = ALL_PLANS.some((p) => hasTrial(p.id));

  const planNote = (id: PlanId): string | null => {
    if (id === "lifetime") return "Paiement unique, sans essai";
    const trial = hasTrial(id);
    if (id === "annual" && deal.perMonth) {
      const perMonth = `soit ${deal.perMonth} / mois`;
      return trial ? `3 jours gratuits · ${perMonth}` : perMonth;
    }
    return trial ? "3 jours gratuits, puis" : null;
  };

  const trialSteps = [
    {
      when: "Aujourd'hui",
      what: "Tu as accès à tout Premium, sans rien payer.",
    },
    {
      when: "2 jours avant la fin",
      what: "Tu reçois un rappel, si tes notifications sont activées.",
    },
    {
      when: "Jour 3",
      what: `Ton abonnement démarre à ${priceFor(selected, selectedPlan.price)} ${selectedPlan.period}, sauf si tu as annulé au moins 24 h avant.`,
    },
  ];

  const legalText =
    selected === "lifetime"
      ? "Paiement unique : aucun abonnement, aucun renouvellement."
      : selectedHasTrial
        ? "Gratuit pendant 3 jours, puis renouvellement automatique au tarif indiqué. Pour ne rien payer, annule au moins 24 h avant la fin de l'essai. Annulable à tout moment dans les réglages de ton compte App Store."
        : "Abonnement à renouvellement automatique au tarif indiqué. Annulable à tout moment dans les réglages de ton compte App Store.";

  const ctaText =
    selected === "lifetime"
      ? "Débloquer à vie"
      : selectedHasTrial
        ? "Commencer mes 3 jours gratuits"
        : "Passer en Premium";

  const haptic = (style: Haptics.ImpactFeedbackStyle) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(style).catch(() => {});
    }
  };

  const select = (id: PlanId) => {
    haptic(Haptics.ImpactFeedbackStyle.Light);
    setSelected(id);
  };

  const expandPlans = () => {
    haptic(Haptics.ImpactFeedbackStyle.Light);
    setShowAll(true);
  };

  const close = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)");
    }
  };

  useEffect(() => {
    track("paywall_viewed");
  }, []);

  const onContinue = async () => {
    if (purchasing || restoring) return;
    haptic(Haptics.ImpactFeedbackStyle.Medium);

    if (!supported) {
      Alert.alert(
        "Achat indisponible",
        "Les achats in-app ne sont pas disponibles sur cet appareil pour le moment. Réessaie depuis l'application iOS.",
        [{ text: "OK" }],
      );
      return;
    }

    setPurchasing(true);
    track("purchase_started", { plan: selected });
    try {
      const res = await purchase(selected);
      if (res.ok) {
        track("purchase_succeeded", { plan: selected });
        haptic(Haptics.ImpactFeedbackStyle.Heavy);
        Alert.alert(
          "Bienvenue en Premium 🎉",
          "Ton Premium est activé. Bon appétit !",
          [{ text: "Super", onPress: close }],
        );
      } else if (res.cancelled) {
        // L'utilisateur a fermé la feuille d'achat — rien à signaler.
      } else if (res.reason === "compte_non_reconnu") {
        Alert.alert(
          "Connexion au compte impossible",
          "On n'a pas pu relier l'achat à ton compte. Vérifie ta connexion internet et réessaie.",
        );
      } else if (res.reason === "package_introuvable") {
        Alert.alert(
          "Formule indisponible",
          "Cette formule n'est pas disponible pour l'instant. Choisis-en une autre ou réessaie plus tard.",
          [{ text: "OK" }],
        );
      } else {
        Alert.alert(
          "Achat impossible",
          "Une erreur est survenue pendant l'achat. Réessaie dans un instant.",
          [{ text: "OK" }],
        );
      }
    } finally {
      setPurchasing(false);
    }
  };

  const onRestore = async () => {
    if (purchasing || restoring) return;
    setRestoring(true);
    try {
      const premium = await restore();
      Alert.alert(
        premium ? "Premium restauré ✅" : "Aucun achat trouvé",
        premium
          ? "Ton abonnement a bien été restauré sur ce compte."
          : "Aucun achat à restaurer sur ce compte App Store.",
        [{ text: "OK", onPress: premium ? close : undefined }],
      );
    } catch {
      Alert.alert(
        "Restauration impossible",
        "Impossible de restaurer tes achats pour le moment. Réessaie plus tard.",
        [{ text: "OK" }],
      );
    } finally {
      setRestoring(false);
    }
  };

  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 12 }]}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Top bar avec close X */}
      <View style={styles.topBar}>
        <Pressable
          onPress={close}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Fermer"
          style={styles.closeBtn}
        >
          <X size={20} color={Colors.encre} strokeWidth={2} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Reveal delay={60}>
          <Text style={styles.eyebrow}>DÉBLOQUE TOUT</Text>
        </Reveal>

        <Reveal delay={140}>
          <Text style={styles.title}>Toutes tes recettes, enfin réunies.</Text>
        </Reveal>

        <Reveal delay={220}>
          <Text style={styles.subtitle}>
            {anyTrial
              ? "Essaie Premium 3 jours gratuitement. Tu changes d'avis quand tu veux."
              : "Tous les avantages Premium. Tu changes d'avis quand tu veux."}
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

        <View style={styles.plans}>
          {plans.map((p, i) => {
            const isSelected = selected === p.id;
            const price = priceFor(p.id, p.price);
            const note = planNote(p.id);
            const delay =
              i < MAIN_PLANS.length
                ? 420 + i * 70
                : (i - MAIN_PLANS.length) * 70;
            return (
              <Reveal key={p.id} delay={delay}>
                <Pressable
                  onPress={() => select(p.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${p.title} ${price} ${p.period}`}
                >
                  <View
                    style={[
                      styles.planCard,
                      isSelected && styles.planCardSelected,
                    ]}
                  >
                    {p.id === "annual" && deal.savingsPercent ? (
                      <View style={styles.planBadge}>
                        <Text style={styles.planBadgeText}>
                          Économise {deal.savingsPercent}%
                        </Text>
                      </View>
                    ) : null}

                    <View
                      style={[
                        styles.radioOuter,
                        isSelected && styles.radioOuterSelected,
                      ]}
                    >
                      {isSelected ? <View style={styles.radioInner} /> : null}
                    </View>

                    <View style={styles.planMid}>
                      <Text style={styles.planTitle}>{p.title}</Text>
                      {note ? (
                        <Text style={styles.planTrial}>{note}</Text>
                      ) : null}
                    </View>

                    <View style={styles.planRight}>
                      <Text style={styles.planPrice}>{price}</Text>
                      <Text style={styles.planPeriod}>{p.period}</Text>
                    </View>
                  </View>
                </Pressable>
              </Reveal>
            );
          })}
        </View>

        {showAll ? null : (
          <Reveal delay={560}>
            <Pressable
              onPress={expandPlans}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Voir toutes les formules"
              style={styles.showAll}
            >
              <Text style={styles.showAllText}>Voir toutes les formules</Text>
            </Pressable>
          </Reveal>
        )}

        <Reveal delay={640}>
          {selectedHasTrial ? (
            <View style={styles.timeline}>
              <Text style={styles.timelineTitle}>
                Comment se passe ton essai
              </Text>
              {trialSteps.map((step, i) => (
                <View key={step.when} style={styles.timelineRow}>
                  <View style={styles.timelineRail}>
                    <View style={styles.timelineDot} />
                    {i < trialSteps.length - 1 ? (
                      <View style={styles.timelineLine} />
                    ) : null}
                  </View>
                  <View
                    style={[
                      styles.timelineBody,
                      i < trialSteps.length - 1 && styles.timelineBodyGap,
                    ]}
                  >
                    <Text style={styles.timelineWhen}>{step.when}</Text>
                    <Text style={styles.timelineWhat}>{step.what}</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          <Text style={styles.legal}>{legalText}</Text>
        </Reveal>
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: insets.bottom > 0 ? insets.bottom + 12 : 22 },
        ]}
      >
        <PressableScale
          onPress={onContinue}
          style={[styles.cta, (purchasing || restoring) && styles.ctaDisabled]}
          scaleTo={0.97}
          haptic={false}
          disabled={purchasing || restoring}
        >
          {purchasing ? (
            <ActivityIndicator color={Colors.creme} />
          ) : (
            <Text style={styles.ctaText}>{ctaText}</Text>
          )}
        </PressableScale>

        <View style={styles.footerLinks}>
          <Pressable
            onPress={onRestore}
            hitSlop={8}
            disabled={purchasing || restoring}
            accessibilityRole="button"
            accessibilityLabel="Restaurer mes achats"
          >
            <Text style={styles.footerLink}>
              {restoring ? "Restauration…" : "Restaurer mes achats"}
            </Text>
          </Pressable>
          <Text style={styles.footerDot}>·</Text>
          <Pressable
            onPress={() => router.push("/legal/terms")}
            hitSlop={8}
            accessibilityRole="link"
            accessibilityLabel="Conditions d'utilisation"
          >
            <Text style={styles.footerLink}>CGU</Text>
          </Pressable>
          <Text style={styles.footerDot}>·</Text>
          <Pressable
            onPress={() => router.push("/legal/privacy")}
            hitSlop={8}
            accessibilityRole="link"
            accessibilityLabel="Politique de confidentialité"
          >
            <Text style={styles.footerLink}>Confidentialité</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: Colors.creme },
  topBar: {
    paddingHorizontal: Spacing.screen,
    paddingBottom: 8,
    alignItems: "flex-end",
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.cremeDeep,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.rule,
  },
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
    marginTop: 22,
    gap: 12,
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
    fontSize: 15,
    lineHeight: 21,
    color: Colors.encre,
  },
  plans: {
    marginTop: 26,
    gap: 10,
  },
  planCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: Radius.card,
    borderWidth: 1.5,
    borderColor: Colors.rule,
    backgroundColor: Colors.creme,
    position: "relative",
  },
  planCardSelected: {
    borderColor: Colors.terracotta,
    borderWidth: 2,
    backgroundColor: "#FBEFE9",
  },
  planBadge: {
    position: "absolute",
    top: -10,
    right: 14,
    backgroundColor: Colors.terracotta,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  planBadgeText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 10,
    letterSpacing: 1.1,
    color: Colors.creme,
    textTransform: "uppercase" as const,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: Colors.rule,
    alignItems: "center",
    justifyContent: "center",
  },
  radioOuterSelected: {
    borderColor: Colors.terracotta,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 999,
    backgroundColor: Colors.terracotta,
  },
  planMid: {
    flex: 1,
    gap: 2,
  },
  planTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.encre,
  },
  planTrial: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 16,
    color: Colors.sauge,
  },
  planRight: {
    alignItems: "flex-end",
  },
  planPrice: {
    fontFamily: "Fraunces_500Medium",
    fontSize: 18,
    color: Colors.encre,
  },
  planPeriod: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.cacao,
    marginTop: 1,
  },
  showAll: {
    alignSelf: "center",
    marginTop: 14,
    paddingVertical: 4,
  },
  showAllText: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.terracotta,
    textDecorationLine: "underline",
  },
  timeline: {
    marginTop: 22,
    padding: 16,
    borderRadius: Radius.card,
    backgroundColor: Colors.cremeDeep,
  },
  timelineTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.encre,
    marginBottom: 14,
  },
  timelineRow: {
    flexDirection: "row",
    gap: 12,
  },
  timelineRail: {
    width: 12,
    alignItems: "center",
  },
  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 999,
    marginTop: 3,
    backgroundColor: Colors.terracotta,
  },
  timelineLine: {
    flex: 1,
    width: 2,
    marginTop: 3,
    backgroundColor: Colors.rule,
  },
  timelineBody: {
    flex: 1,
    gap: 2,
  },
  timelineBodyGap: {
    paddingBottom: 14,
  },
  timelineWhen: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 18,
    color: Colors.encre,
  },
  timelineWhat: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 18,
    color: Colors.cacao,
  },
  legal: {
    marginTop: 18,
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    lineHeight: 15,
    color: Colors.cacao,
    textAlign: "center",
  },
  footer: {
    paddingHorizontal: Spacing.screen,
    paddingTop: 12,
  },
  cta: {
    height: 56,
    borderRadius: Radius.cta,
    backgroundColor: Colors.terracotta,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: Colors.encre,
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  ctaDisabled: {
    opacity: 0.7,
  },
  ctaText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.creme,
    letterSpacing: 0.2,
  },
  footerLinks: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 14,
  },
  footerLink: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.cacao,
    textDecorationLine: "underline",
  },
  footerDot: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.cacao,
    opacity: 0.6,
  },
});
