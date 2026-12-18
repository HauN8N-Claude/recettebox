/**
 * Paywall in-app — déclenché depuis le profil ou quand un user free atteint
 * son quota de 1 import offert à vie (cf. Edge Function imports/ code QUOTA_FREE_REACHED).
 *
 * Comportement :
 *   - bouton de fermeture (X) en haut à droite
 *   - CTA "Commencer Premium" déclenche l'achat in-app réel (RevenueCat /
 *     StoreKit, cf. hooks/usePurchases + lib/purchases)
 *   - bouton "Restaurer mes achats" (exigence App Store) + liens CGU/Confidentialité
 *   - dismiss → router.back()
 *
 * Sur web / Expo Go / build sans clé RevenueCat, l'achat est inopérant
 * (supported=false) : le CTA affiche une alerte "indisponible", les prix
 * dessinés restent affichés. Les prix réels (localisés App Store) remplacent
 * automatiquement les prix dessinés dès que l'offre RevenueCat est chargée.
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
import { usePurchases, type PlanId } from "@/hooks/usePurchases";
import { track } from "@/lib/analytics";

type Plan = {
  id: PlanId;
  title: string;
  price: string;
  period: string;
  trial?: string;
  badge?: string;
};

const PLANS: Plan[] = [
  {
    id: "weekly",
    title: "Hebdomadaire",
    price: "3,49€",
    period: "/ semaine",
    trial: "3 jours gratuits, puis",
  },
  {
    id: "monthly",
    title: "Mensuel",
    price: "5,99€",
    period: "/ mois",
    trial: "3 jours gratuits, puis",
  },
  {
    id: "annual",
    title: "Annuel",
    price: "49,99€",
    period: "/ an",
    trial: "3 jours gratuits · soit 4,17€ / mois",
    badge: "Économise 30%",
  },
  {
    id: "lifetime",
    title: "À vie",
    price: "79,90€",
    period: "paiement unique",
    trial: "Paiement unique, sans essai",
  },
];

const BENEFITS = [
  "Beaucoup plus d'imports depuis TikTok & Instagram",
  "Liste de courses générée automatiquement",
  "Toutes tes recettes synchronisées",
];

export default function PaywallScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState<PlanId>("annual");
  const [purchasing, setPurchasing] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const { supported, purchase, restore, priceFor } = usePurchases();

  const haptic = (style: Haptics.ImpactFeedbackStyle) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(style).catch(() => {});
    }
  };

  const select = (id: PlanId) => {
    haptic(Haptics.ImpactFeedbackStyle.Light);
    setSelected(id);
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
            Essaie Premium 3 jours gratuitement. Tu changes d&apos;avis quand
            tu veux.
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
          {PLANS.map((p, i) => {
            const isSelected = selected === p.id;
            return (
              <Reveal key={p.id} delay={420 + i * 70}>
                <Pressable
                  onPress={() => select(p.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${p.title} ${p.price} ${p.period}`}
                >
                  <View
                    style={[
                      styles.planCard,
                      isSelected && styles.planCardSelected,
                    ]}
                  >
                    {p.badge ? (
                      <View style={styles.planBadge}>
                        <Text style={styles.planBadgeText}>{p.badge}</Text>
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
                      {p.trial ? (
                        <Text style={styles.planTrial}>{p.trial}</Text>
                      ) : null}
                    </View>

                    <View style={styles.planRight}>
                      <Text style={styles.planPrice}>
                        {priceFor(p.id, p.price)}
                      </Text>
                      <Text style={styles.planPeriod}>{p.period}</Text>
                    </View>
                  </View>
                </Pressable>
              </Reveal>
            );
          })}
        </View>

        <Reveal delay={780}>
          <Text style={styles.legal}>
            Gratuit pendant 3 jours, puis renouvellement automatique au tarif
            indiqué. Aucun prélèvement si tu annules avant la fin de
            l&apos;essai. Annulable à tout moment dans les réglages de ton
            compte App Store.
          </Text>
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
            <Text style={styles.ctaText}>
              {selected === "lifetime"
                ? "Débloquer à vie"
                : "Commencer mes 3 jours gratuits"}
            </Text>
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
