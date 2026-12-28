import React, { useCallback, useState } from "react";
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ArrowRight, ChefHat, Clock, Link2 } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Colors, Fonts, Radius } from "@/constants/theme";
import type { Recipe } from "@/constants/mockData";
import { useRecipes } from "@/lib/api/recipes";
import { Reveal } from "@/components/Reveal";
import { PressableScale } from "@/components/PressableScale";
import { SourceIcon } from "@/components/SourceIcon";

const TINTS = [Colors.saugePale, Colors.rosePale, Colors.mielPale];

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width: screenWidth } = useWindowDimensions();
  const camilleWidth = Math.min(150, Math.round(screenWidth * 0.4));
  const camilleHeight = camilleWidth * 2.02;
  const [isFocused, setIsFocused] = useState<boolean>(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [revealKey, setRevealKey] = useState<number>(0);

  // Recettes du user depuis Supabase. Le cache est partagé avec library.tsx
  // (queryKey ["recipes"]) : pas de double fetch en passant d'un tab à l'autre.
  const recipesQuery = useRecipes();
  const recipesList = recipesQuery.data ?? [];
  // Triées par imported_at desc dans fetchRecipes → la plus récente est en [0],
  // les 4 suivantes alimentent le carrousel "Récemment importées".
  const suggestedRecipe = recipesList[0];
  const recentlyImported = recipesList.slice(1, 5);
  const isEmpty = !recipesQuery.isLoading && recipesList.length === 0;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await recipesQuery.refetch();
    } finally {
      setRefreshing(false);
      setRevealKey((k) => k + 1);
    }
  }, [recipesQuery]);

  const suggestedMinutes = suggestedRecipe
    ? suggestedRecipe.prepTimeMinutes + suggestedRecipe.cookTimeMinutes
    : 0;

  return (
    <View style={styles.screen}>
      {isFocused && <StatusBar style="light" />}
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.blanc}
            colors={[Colors.terracotta]}
            progressViewOffset={insets.top}
          />
        }
      >
        {/* Prolonge le terracotta quand on tire l'écran vers le bas (iOS). */}
        <View style={styles.overscroll} />

        <View style={[styles.hero, { paddingTop: insets.top + 12 }]}>
          <View style={styles.scene} pointerEvents="none">
            <View style={styles.sun} />
            <Image
              source={require("@/assets/images/camille.png")}
              style={[
                styles.camille,
                {
                  width: camilleWidth,
                  height: camilleHeight,
                  bottom: -camilleHeight * 0.342,
                },
              ]}
              resizeMode="contain"
            />
          </View>

          <View style={styles.logoRow}>
            <PressableScale
              onPress={() => router.push("/(tabs)/profile")}
              accessibilityRole="button"
              accessibilityLabel="Ouvrir mon profil"
              hitSlop={8}
            >
              <Image
                source={require("@/assets/images/logo-blanc.png")}
                style={styles.logo}
              />
            </PressableScale>
          </View>

          <Text style={[styles.heroTitle, screenWidth < 360 && styles.heroTitleSmall]} maxFontSizeMultiplier={1.1}>
            Une recette{"\n"}à garder ?
          </Text>
          <Text style={styles.heroSub} maxFontSizeMultiplier={1.2}>
            Colle le lien, je m&apos;occupe du reste.
          </Text>

          <PressableScale
            onPress={() => router.push("/import")}
            style={styles.pasteBtn}
            accessibilityRole="button"
          >
            <Link2 size={22} color={Colors.terracottaFonce} strokeWidth={2.2} />
            <Text style={styles.pasteBtnText} maxFontSizeMultiplier={1.2}>
              Coller un lien de recette
            </Text>
          </PressableScale>
        </View>

        {isEmpty && (
          <Reveal key={`e-${revealKey}`} delay={120}>
            <View style={styles.section}>
              <Text style={styles.heading}>Ta première recette en 3 gestes</Text>
              <View style={styles.steps}>
                <EmptyStep
                  n={1}
                  text="Ouvre un Reel ou une vidéo TikTok de recette"
                />
                <EmptyStep n={2} text="Appuie sur « Partager »" />
                <EmptyStep
                  n={3}
                  text="Choisis RecetteBox, on s'occupe du reste"
                />
              </View>
            </View>
          </Reveal>
        )}

        {suggestedRecipe && (
          <Reveal key={`s-${revealKey}`} delay={120}>
            <View style={styles.section}>
              <Text style={styles.heading}>Suggestion du jour</Text>
              <PressableScale
                onPress={() => router.push(`/recipe/${suggestedRecipe.id}`)}
                style={styles.suggestionCard}
              >
                <RecipePhoto
                  recipe={suggestedRecipe}
                  style={styles.suggestionImage}
                />
                <View style={styles.suggestionBody}>
                  <Text style={styles.suggestionTitle} numberOfLines={3}>
                    {suggestedRecipe.title}
                  </Text>
                  {suggestedMinutes > 0 && (
                    <View style={styles.metaRow}>
                      <Clock size={16} color={Colors.encre} strokeWidth={2} />
                      <Text style={styles.metaText}>{suggestedMinutes} min</Text>
                    </View>
                  )}
                </View>
              </PressableScale>
            </View>
          </Reveal>
        )}

        {recentlyImported.length > 0 && (
          <Reveal key={`r-${revealKey}`} delay={220}>
            <View style={[styles.section, styles.sectionHeader]}>
              <Text style={[styles.heading, styles.headingInline]}>
                Récemment importées
              </Text>
              <PressableScale
                onPress={() => router.push("/(tabs)/library")}
                style={styles.linkRow}
                hitSlop={10}
              >
                <Text style={styles.linkText}>Voir tout</Text>
                <ArrowRight
                  size={15}
                  color={Colors.terracottaFonce}
                  strokeWidth={2.2}
                />
              </PressableScale>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={170}
              decelerationRate="fast"
              contentContainerStyle={styles.carousel}
            >
              {recentlyImported.map((r, i) => (
                <PressableScale
                  key={r.id}
                  onPress={() => router.push(`/recipe/${r.id}`)}
                  style={[
                    styles.miniCard,
                    { backgroundColor: TINTS[i % TINTS.length] },
                  ]}
                >
                  <RecipePhoto recipe={r} style={styles.miniImage} />
                  <View style={styles.miniBody}>
                    <Text style={styles.miniTitle} numberOfLines={2}>
                      {r.title}
                    </Text>
                    <View style={styles.miniSourceRow}>
                      <SourceIcon source={r.source} size={13} />
                      <Text style={styles.miniSource} numberOfLines={1}>
                        {r.sourceAuthor ?? "Carnet perso"}
                      </Text>
                    </View>
                  </View>
                </PressableScale>
              ))}
            </ScrollView>
          </Reveal>
        )}
      </ScrollView>

      {/* Garde l'heure et la batterie lisibles quand le contenu défile dessous. */}
      <View
        style={[styles.statusStrip, { height: insets.top }]}
        pointerEvents="none"
      />
    </View>
  );
}

function RecipePhoto({
  recipe,
  style,
}: {
  recipe: Recipe;
  style: { width: number; height?: number; minHeight?: number };
}) {
  return (
    <View style={[style, styles.photo]}>
      <ChefHat size={34} color={Colors.terracotta} strokeWidth={1.6} />
      {!!recipe.imageUrl && (
        <Image
          source={{ uri: recipe.imageUrl }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      )}
    </View>
  );
}

function EmptyStep({ n, text }: { n: number; text: string }) {
  return (
    <View style={[styles.step, { backgroundColor: TINTS[n - 1] }]}>
      <Text style={styles.stepNum}>{n}</Text>
      <Text style={styles.stepText}>{text}</Text>
    </View>
  );
}

const SIDE = 20;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.creme,
  },
  content: {
    paddingBottom: 32,
  },
  overscroll: {
    position: "absolute",
    top: -600,
    left: 0,
    right: 0,
    height: 600,
    backgroundColor: Colors.terracotta,
  },
  statusStrip: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.terracotta,
  },

  hero: {
    backgroundColor: Colors.terracotta,
    borderBottomLeftRadius: Radius.hero,
    borderBottomRightRadius: Radius.hero,
    paddingHorizontal: SIDE,
    paddingBottom: 20,
    overflow: "hidden",
  },
  scene: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 49,
    overflow: "hidden",
  },
  sun: {
    position: "absolute",
    right: -14,
    bottom: -6,
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: Colors.miel,
  },
  camille: {
    position: "absolute",
    right: 22,
  },
  logoRow: {
    flexDirection: "row",
  },
  logo: {
    width: 48,
    height: 48,
  },
  heroTitle: {
    ...Fonts.hero,
    color: Colors.blanc,
    marginTop: 18,
  },
  heroTitleSmall: {
    fontSize: 30,
    lineHeight: 34,
  },
  heroSub: {
    fontFamily: "Inter_500Medium",
    fontSize: 16,
    lineHeight: 22,
    color: Colors.blanc,
    marginTop: 10,
    width: 150,
  },
  pasteBtn: {
    height: 58,
    marginTop: 26,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: Radius.pill,
    backgroundColor: Colors.blanc,
  },
  pasteBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 17,
    color: Colors.terracottaFonce,
  },

  section: {
    paddingHorizontal: SIDE,
    marginTop: 26,
  },
  heading: {
    ...Fonts.heading,
    marginBottom: 12,
  },
  headingInline: {
    flexShrink: 1,
    marginBottom: 0,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 12,
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  linkText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.terracottaFonce,
  },

  steps: {
    gap: 10,
  },
  step: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    borderRadius: Radius.tile,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  stepNum: {
    fontFamily: "Fraunces_900Black",
    fontSize: 28,
    lineHeight: 34,
    width: 22,
    textAlign: "center",
    color: Colors.terracottaFonce,
  },
  stepText: {
    flex: 1,
    fontFamily: "Inter_500Medium",
    fontSize: 16,
    lineHeight: 22,
    color: Colors.encre,
  },

  photo: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    backgroundColor: Colors.cremeDeep,
  },
  suggestionCard: {
    flexDirection: "row",
    minHeight: 132,
    borderRadius: Radius.block,
    overflow: "hidden",
    backgroundColor: Colors.miel,
  },
  suggestionImage: {
    width: 148,
    minHeight: 132,
  },
  suggestionBody: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 8,
  },
  suggestionTitle: {
    ...Fonts.heading,
    lineHeight: 25,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  metaText: {
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    color: Colors.encre,
  },

  carousel: {
    gap: 12,
    paddingHorizontal: SIDE,
  },
  miniCard: {
    width: 158,
    borderRadius: Radius.tile,
    overflow: "hidden",
  },
  miniImage: {
    width: 158,
    height: 112,
  },
  miniBody: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 14,
    gap: 6,
  },
  miniTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
    minHeight: 40,
    color: Colors.encre,
  },
  miniSourceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  miniSource: {
    flex: 1,
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.cacao,
  },
});
