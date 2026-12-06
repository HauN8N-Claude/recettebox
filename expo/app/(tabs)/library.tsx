import React, { useMemo, useState, useCallback } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BookOpen, Heart, Plus, Search, X } from "lucide-react-native";
import * as Haptics from "expo-haptics";

import { Colors, Radius, Spacing } from "@/constants/theme";
import { type Recipe } from "@/constants/mockData";
import { useRecipes } from "@/lib/api/recipes";
import { useRouter } from "expo-router";

import { Reveal } from "@/components/Reveal";
import { PressableScale } from "@/components/PressableScale";
import { SourceIcon } from "@/components/SourceIcon";
import { useSeenRecipesStore, isRecipeNew } from "@/stores/seenRecipesStore";

type FilterKey = "all" | "antigaspi" | "recent" | "favorites";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "Toutes" },
  { key: "antigaspi", label: "Anti-gaspi" },
  { key: "recent", label: "Récentes" },
  { key: "favorites", label: "Favoris" },
];

type ModeKey = "j1" | "j12";

export default function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [mode, setMode] = useState<ModeKey>("j12");
  const [query, setQuery] = useState<string>("");
  const [filter, setFilter] = useState<FilterKey>("all");

  // Fetch des recettes depuis Supabase (cache React Query partagé avec home).
  const recipesQuery = useRecipes();

  // Mode "j1" du DevToggle : force la biblio à vide (test empty state sans
  // devoir supprimer ses recettes en BD). N'impacte que l'UI, pas la BD.
  const recipes = mode === "j1" ? [] : recipesQuery.data ?? [];
  const isLoading = mode === "j1" ? false : recipesQuery.isLoading;
  const isError = mode === "j1" ? false : recipesQuery.isError;

  const toggleMode = useCallback(() => {
    if (Platform.OS !== "web") {
      Haptics.selectionAsync().catch(() => {});
    }
    setMode((m) => (m === "j1" ? "j12" : "j1"));
    setQuery("");
    setFilter("all");
  }, []);

  const filtered = useMemo<Recipe[]>(() => {
    let list = recipes;
    if (filter === "antigaspi") {
      list = list.filter((r) => r.tags.includes("anti-gaspi"));
    } else if (filter === "favorites") {
      list = list.filter((r) => r.isFavorite);
    } else if (filter === "recent") {
      list = [...list].sort((a, b) =>
        b.importedAt.localeCompare(a.importedAt),
      );
    }
    const q = query.trim().toLowerCase();
    if (q.length > 0) {
      list = list.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.tags.some((t) => t.toLowerCase().includes(q)) ||
          (r.sourceAuthor ?? "").toLowerCase().includes(q),
      );
    }
    return list;
  }, [filter, query, recipes]);

  // Empty quand : mode "j1" (override DevToggle), OU data réellement vide,
  // OU on a fini de charger et la liste est vide.
  const isEmpty = recipes.length === 0 && !isLoading && !isError;

  return (
    <View style={styles.container}>
      <View
        style={[styles.headerWrap, { paddingTop: insets.top + 12 }]}
      >
        <Reveal delay={0}>
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Ton carnet</Text>
              <Text style={styles.subtitle}>
                {isLoading
                  ? "Chargement…"
                  : isError
                  ? "Connexion impossible."
                  : isEmpty
                  ? "Tout commence ici."
                  : `${recipes.length} recettes sauvées`}
              </Text>
            </View>
            {__DEV__ ? <DevToggle mode={mode} onToggle={toggleMode} /> : null}
            <PressableScale
              onPress={() => router.push("/import")}
              style={styles.addBtn}
              scaleTo={0.92}
              haptic
              accessibilityLabel="Coller un lien de recette"
            >
              <Plus size={20} color={Colors.creme} strokeWidth={2.4} />
            </PressableScale>
          </View>
        </Reveal>

        {!isEmpty && !isLoading && !isError && (
          <Reveal delay={120}>
            <View style={styles.searchWrap}>
              <Search size={16} color={Colors.cacao} strokeWidth={2} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Chercher dans ton carnet"
                placeholderTextColor={Colors.cacao + "99"}
                style={styles.searchInput}
                autoCorrect={false}
                returnKeyType="search"
              />
              {query.length > 0 && (
                <Pressable
                  onPress={() => setQuery("")}
                  hitSlop={8}
                  style={styles.searchClear}
                >
                  <X size={14} color={Colors.cacao} strokeWidth={2} />
                </Pressable>
              )}
            </View>
          </Reveal>
        )}

        {!isEmpty && !isLoading && !isError && (
          <Reveal delay={220}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {FILTERS.map((f) => {
                const active = filter === f.key;
                return (
                  <PressableScale
                    key={f.key}
                    onPress={() => setFilter(f.key)}
                    style={[
                      styles.filterPill,
                      active && styles.filterPillActive,
                    ]}
                    scaleTo={0.95}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        active && styles.filterTextActive,
                      ]}
                    >
                      {f.label}
                    </Text>
                  </PressableScale>
                );
              })}
            </ScrollView>
          </Reveal>
        )}
      </View>

      {isError ? (
        <ErrorState onRetry={() => recipesQuery.refetch()} />
      ) : isLoading ? (
        <LoadingState />
      ) : isEmpty ? (
        <EmptyState
          insetsBottom={insets.bottom}
          onPasteLink={() => router.push("/import")}
        />
      ) : (
        <PopulatedGrid
          list={filtered}
          insetsBottom={insets.bottom}
          query={query}
          onOpen={(id) => router.push(`/recipe/${id}`)}
        />
      )}
    </View>
  );
}

function LoadingState() {
  return (
    <View style={styles.statusWrap}>
      <ActivityIndicator size="large" color={Colors.terracotta} />
    </View>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={styles.statusWrap}>
      <Reveal delay={120}>
        <Text style={styles.errorTitle}>On n&apos;a pas pu charger ton carnet.</Text>
        <Text style={styles.errorBody}>
          Vérifie ta connexion internet, puis réessaie.
        </Text>
      </Reveal>
      <Reveal delay={260}>
        <PressableScale style={styles.retryCta} onPress={onRetry}>
          <Text style={styles.retryCtaText}>Réessayer</Text>
        </PressableScale>
      </Reveal>
    </View>
  );
}

function DevToggle({
  mode,
  onToggle,
}: {
  mode: ModeKey;
  onToggle: () => void;
}) {
  return (
    <Pressable onPress={onToggle} hitSlop={6} style={styles.devToggle}>
      <View
        style={[
          styles.devDot,
          { backgroundColor: mode === "j1" ? Colors.encre : Colors.cacao },
        ]}
      />
      <Text style={styles.devText}>
        {mode === "j1" ? "J1" : "J12"}
      </Text>
    </Pressable>
  );
}

function EmptyState({
  insetsBottom,
  onPasteLink,
}: {
  insetsBottom: number;
  onPasteLink: () => void;
}) {
  return (
    <ScrollView
      contentContainerStyle={[
        styles.emptyScroll,
        { paddingBottom: insetsBottom + 120 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <Reveal delay={300}>
        <View style={styles.emptyHero}>
          <View style={styles.emptyIconRing}>
            <BookOpen size={28} color={Colors.terracotta} strokeWidth={1.6} />
          </View>
          <Text style={styles.emptyTitle}>
            Ton carnet est encore vierge.
          </Text>
          <Text style={styles.emptyBody}>
            Pour ajouter ta première recette :
          </Text>
        </View>
      </Reveal>

      <Reveal delay={500}>
        <View style={styles.stepsList}>
          <Step number={1} text="Ouvre Instagram ou TikTok" />
          <Step number={2} text={"Tape « Partager » sur un post de recette"} />
          <Step
            number={3}
            text={"Choisis « RecetteBox » dans la liste"}
            highlight
          />
        </View>
      </Reveal>

      <Reveal delay={700}>
        <PressableScale
          onPress={onPasteLink}
          style={styles.pasteLink}
          scaleTo={0.97}
        >
          <Text style={styles.pasteLinkText}>
            Pas d&apos;Insta sous la main ? Coller un lien
          </Text>
        </PressableScale>
      </Reveal>

      <Reveal delay={900}>
        <View style={styles.whisperWrap}>
          <View style={styles.whisperRule} />
          <Text style={styles.whisperText}>
            Remettre de l&apos;ordre dans ton chaos, une recette à la fois.
          </Text>
        </View>
      </Reveal>
    </ScrollView>
  );
}

function Step({
  number,
  text,
  highlight,
}: {
  number: number;
  text: string;
  highlight?: boolean;
}) {
  return (
    <View style={styles.stepRow}>
      <View
        style={[
          styles.stepBadge,
          highlight && styles.stepBadgeHighlight,
        ]}
      >
        <Text
          style={[
            styles.stepBadgeText,
            highlight && styles.stepBadgeTextHighlight,
          ]}
        >
          {number}
        </Text>
      </View>
      <Text style={styles.stepText}>{text}</Text>
    </View>
  );
}

function PopulatedGrid({
  list,
  insetsBottom,
  query,
  onOpen,
}: {
  list: Recipe[];
  insetsBottom: number;
  query: string;
  onOpen: (id: string) => void;
}) {
  if (list.length === 0) {
    return (
      <View style={styles.noMatch}>
        <Reveal delay={120}>
          <Text style={styles.noMatchTitle}>Rien ne correspond.</Text>
          <Text style={styles.noMatchBody}>
            Essaie un autre mot que « {query} ».
          </Text>
        </Reveal>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[
        styles.gridScroll,
        { paddingBottom: insetsBottom + 120 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.grid}>
        {list.map((r, i) => (
          <Reveal
            key={r.id}
            delay={300 + Math.min(i, 8) * 60}
            style={styles.gridItem}
          >
            <RecipeGridCard recipe={r} onPress={() => onOpen(r.id)} />
          </Reveal>
        ))}
      </View>
    </ScrollView>
  );
}

function RecipeGridCard({
  recipe,
  onPress,
}: {
  recipe: Recipe;
  onPress: () => void;
}) {
  const seenIds = useSeenRecipesStore((s) => s.seenIds);
  const isNew = isRecipeNew(recipe, seenIds);

  return (
    <PressableScale style={styles.card} scaleTo={0.97} onPress={onPress}>
      <View style={styles.cardImageWrap}>
        <Image source={{ uri: recipe.imageUrl }} style={styles.cardImage} />
        {isNew && (
          <View style={styles.newBadge}>
            <Text style={styles.newBadgeText}>Nouvelle</Text>
          </View>
        )}
        {recipe.isFavorite && (
          <View style={styles.favBadge}>
            <Heart
              size={12}
              color={Colors.terracotta}
              fill={Colors.terracotta}
              strokeWidth={0}
            />
          </View>
        )}
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle} numberOfLines={2}>
          {recipe.title}
        </Text>
        <View style={styles.cardSourceRow}>
          <SourceIcon source={recipe.source} size={11} />
          <Text style={styles.cardSource} numberOfLines={1}>
            {recipe.sourceAuthor ?? "Carnet perso"}
          </Text>
        </View>
        <Text style={styles.cardMeta}>
          {recipe.prepTimeMinutes + recipe.cookTimeMinutes} min ·{" "}
          {recipe.servings} pers.
        </Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.creme,
  },
  headerWrap: {
    paddingHorizontal: Spacing.screen,
    paddingBottom: 12,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  title: {
    fontFamily: "Fraunces_400Regular_Italic",
    fontSize: 28,
    color: Colors.encre,
    lineHeight: 34,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.cacao,
    marginTop: 4,
  },
  addBtn: {
    width: 40,
    height: 40,
    marginLeft: 10,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.terracotta,
  },
  devToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.encre,
  },
  devDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.miel,
  },
  devText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    color: Colors.creme,
    letterSpacing: 0.6,
  },

  searchWrap: {
    marginTop: 22,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    height: 44,
    backgroundColor: Colors.cremeDeep,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.rule,
  },
  searchInput: {
    flex: 1,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.encre,
    padding: 0,
  },
  searchClear: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.rule,
  },

  filterRow: {
    gap: 8,
    paddingTop: 16,
    paddingRight: Spacing.screen,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.rule,
    backgroundColor: Colors.creme,
  },
  filterPillActive: {
    backgroundColor: Colors.terracotta,
    borderColor: Colors.terracotta,
  },
  filterText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.cacao,
  },
  filterTextActive: {
    color: Colors.creme,
    fontFamily: "Inter_600SemiBold",
  },

  gridScroll: {
    paddingHorizontal: Spacing.screen,
    paddingTop: 18,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 16,
  },
  gridItem: {
    width: "48%",
  },
  card: {
    backgroundColor: Colors.cremeDeep,
    borderRadius: Radius.cta,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.rule,
  },
  cardImageWrap: {
    position: "relative",
  },
  cardImage: {
    width: "100%",
    aspectRatio: 4 / 3,
    backgroundColor: Colors.rule,
  },
  favBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.creme,
    alignItems: "center",
    justifyContent: "center",
  },
  newBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: Colors.sauge,
  },
  newBadgeText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 9,
    color: Colors.creme,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  cardBody: {
    padding: 12,
    gap: 6,
  },
  cardTitle: {
    fontFamily: "Fraunces_500Medium",
    fontSize: 16,
    color: Colors.encre,
    lineHeight: 20,
    minHeight: 40,
  },
  cardSourceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  cardSource: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.cacao,
    flex: 1,
  },
  cardMeta: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.cacao,
    letterSpacing: 0.2,
  },

  noMatch: {
    flex: 1,
    alignItems: "center",
    paddingTop: 80,
    paddingHorizontal: Spacing.screen,
  },
  noMatchTitle: {
    fontFamily: "Fraunces_400Regular_Italic",
    fontSize: 22,
    color: Colors.encre,
    textAlign: "center",
  },
  noMatchBody: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.cacao,
    marginTop: 8,
    textAlign: "center",
  },

  emptyScroll: {
    paddingHorizontal: Spacing.screen,
    paddingTop: 40,
    alignItems: "stretch",
  },
  emptyHero: {
    alignItems: "center",
    paddingHorizontal: 12,
  },
  emptyIconRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.cremeDeep,
    borderWidth: 1,
    borderColor: Colors.rule,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 22,
  },
  emptyTitle: {
    fontFamily: "Fraunces_400Regular_Italic",
    fontSize: 26,
    color: Colors.encre,
    textAlign: "center",
    lineHeight: 32,
  },
  emptyBody: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: Colors.cacao,
    textAlign: "center",
    marginTop: 12,
    lineHeight: 22,
    maxWidth: 320,
  },
  stepsList: {
    marginTop: 32,
    gap: 18,
    paddingHorizontal: 8,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  stepBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.cremeDeep,
    borderWidth: 1,
    borderColor: Colors.rule,
    alignItems: "center",
    justifyContent: "center",
  },
  stepBadgeHighlight: {
    backgroundColor: Colors.terracotta,
    borderColor: Colors.terracotta,
  },
  stepBadgeText: {
    fontFamily: "Fraunces_500Medium",
    fontSize: 15,
    color: Colors.cacao,
  },
  stepBadgeTextHighlight: {
    color: Colors.creme,
  },
  stepText: {
    flex: 1,
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    color: Colors.encre,
    lineHeight: 22,
  },
  pasteLink: {
    marginTop: 26,
    alignSelf: "center",
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.rule,
    backgroundColor: Colors.cremeDeep,
  },
  pasteLinkText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.terracotta,
  },
  whisperWrap: {
    marginTop: 40,
    alignItems: "center",
  },
  whisperRule: {
    width: 28,
    height: 1,
    backgroundColor: Colors.rule,
    marginBottom: 14,
  },
  whisperText: {
    fontFamily: "Fraunces_400Regular_Italic",
    fontSize: 13,
    color: Colors.cacao,
    textAlign: "center",
  },

  statusWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.screen,
    paddingBottom: 80,
    gap: 16,
  },
  errorTitle: {
    fontFamily: "Fraunces_400Regular_Italic",
    fontSize: 22,
    color: Colors.encre,
    textAlign: "center",
  },
  errorBody: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.cacao,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },
  retryCta: {
    marginTop: 12,
    paddingHorizontal: 24,
    height: 48,
    borderRadius: Radius.cta,
    backgroundColor: Colors.terracotta,
    alignItems: "center",
    justifyContent: "center",
  },
  retryCtaText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.creme,
  },
});
