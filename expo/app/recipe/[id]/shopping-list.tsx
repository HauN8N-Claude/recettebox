import React, { useCallback, useMemo } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArrowLeft,
  Check,
  Minus,
  Plus,
  Share2,
  ShoppingBasket,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";

import { track } from "@/lib/analytics";
import { Colors, Radius, Spacing } from "@/constants/theme";
import { Reveal } from "@/components/Reveal";
import { PressableScale } from "@/components/PressableScale";
import { SourceIcon } from "@/components/SourceIcon";
import { useRecipe } from "@/lib/api/recipes";
import {
  CATEGORY_ORDER,
  categorize,
  scaleQuantity,
  type IngredientCategory,
} from "@/lib/shopping";
import { useServingsStore } from "@/stores/servingsStore";
import { useCheckedIngredientsStore } from "@/stores/checkedIngredientsStore";
import { useShoppingListStore } from "@/stores/shoppingListStore";

const GROUP_COLORS = [Colors.saugePale, Colors.mielPale, Colors.rosePale];

// Le bloc vert dépasse au-dessus de l'écran : pas de bande crème quand on tire la liste vers le bas.
const OVERSCROLL = 400;

// --- Ligne d'ingrédient (isolée) ---
//
// Chaque ligne s'abonne UNIQUEMENT à son propre état coché (sélecteur étroit →
// un booléen). Cocher un ingrédient ne re-render donc QUE sa ligne : l'écran
// parent (et ses blocs <Reveal> + le ScrollView) ne se re-render pas, donc la
// position de scroll est conservée et il n'y a plus de « rechargement » visuel.
const IngredientRow = React.memo(function IngredientRow({
  recipeId,
  idx,
  name,
  quantity,
  onToggle,
}: {
  recipeId: string;
  idx: number;
  name: string;
  quantity: string;
  onToggle: (idx: number) => void;
}) {
  const isChecked = useCheckedIngredientsStore(
    (s) => !!s.checkedByRecipe[recipeId]?.[idx],
  );
  return (
    <Pressable onPress={() => onToggle(idx)} style={styles.ingredientRow}>
      <View style={[styles.checkbox, isChecked && styles.checkboxOn]}>
        {isChecked && <Check size={13} color={Colors.creme} strokeWidth={3} />}
      </View>
      <Text
        style={[styles.ingredientName, isChecked && styles.ingredientNameDone]}
      >
        {name}
      </Text>
      <Text
        style={[styles.ingredientQty, isChecked && styles.ingredientQtyDone]}
      >
        {quantity}
      </Text>
    </Pressable>
  );
});

// --- Main component ---

export default function ShoppingListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // Recette complète (ingredients + steps) chargée depuis Supabase.
  // Partage le cache React Query ["recipe", id] avec la fiche recette
  // → si l'user vient de la fiche, le data est déjà chaud.
  const recipeQuery = useRecipe(id);
  const recipe = recipeQuery.data ?? undefined;
  const isLoading = recipeQuery.isLoading;
  const isError = recipeQuery.isError;

  const recipeId = recipe?.id ?? "";
  const defaultServings = recipe?.servings ?? 4;
  const servings = useServingsStore(
    (s) => s.servingsByRecipe[recipeId] ?? defaultServings,
  );
  const setServingsInStore = useServingsStore((s) => s.setServings);

  const toggleCheckInStore = useCheckedIngredientsStore((s) => s.toggleCheck);
  const setManyChecked = useCheckedIngredientsStore((s) => s.setManyChecked);

  // Liste de courses globale (onglet Courses) : cette recette y est-elle déjà ?
  const isInShoppingList = useShoppingListStore((s) =>
    s.recipeIds.includes(recipeId),
  );
  const addRecipeToShoppingList = useShoppingListStore((s) => s.addRecipe);
  const removeRecipeFromShoppingList = useShoppingListStore(
    (s) => s.removeRecipe,
  );

  const handleHaptic = useCallback((style: Haptics.ImpactFeedbackStyle) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(style).catch(() => {});
    }
  }, []);

  const adjustServings = useCallback(
    (delta: number) => {
      const next = Math.min(12, Math.max(1, servings + delta));
      if (next !== servings) {
        handleHaptic(Haptics.ImpactFeedbackStyle.Light);
        setServingsInStore(recipeId, next);
      }
    },
    [handleHaptic, servings, recipeId, setServingsInStore],
  );

  const toggleCheck = useCallback(
    (idx: number) => {
      handleHaptic(Haptics.ImpactFeedbackStyle.Light);
      toggleCheckInStore(recipeId, idx);
    },
    [handleHaptic, recipeId, toggleCheckInStore],
  );

  const allIndices = useMemo(
    () => (recipe ? recipe.ingredients.map((_, i) => i) : []),
    [recipe],
  );
  // Sélecteur étroit → booléen : l'écran ne se re-render que quand « tout coché »
  // bascule (cocher le dernier / décocher un), jamais à chaque case cochée.
  const allChecked = useCheckedIngredientsStore((s) => {
    if (allIndices.length === 0) return false;
    const map = s.checkedByRecipe[recipeId];
    if (!map) return false;
    return allIndices.every((i) => map[i]);
  });

  const toggleAll = useCallback(() => {
    handleHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setManyChecked(recipeId, allIndices, !allChecked);
  }, [allChecked, allIndices, handleHaptic, recipeId, setManyChecked]);

  // Ajout à la liste de courses globale (onglet Courses). Action NON destructive :
  // appuyer à nouveau n'enlève RIEN (cf. onViewShoppingList / onRemoveFromList).
  const onAddToShoppingList = useCallback(() => {
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});
    }
    addRecipeToShoppingList(recipeId);
  }, [recipeId, addRecipeToShoppingList]);

  // Une fois la recette ajoutée, le CTA principal mène à l'onglet Courses
  // (ce que l'utilisateur attend) au lieu de la retirer par mégarde.
  const onViewShoppingList = useCallback(() => {
    handleHaptic(Haptics.ImpactFeedbackStyle.Light);
    router.navigate("/(tabs)/shopping");
  }, [handleHaptic, router]);

  // Retrait explicite via un lien discret et séparé (plus de suppression
  // silencieuse en retapant le bouton principal).
  const onRemoveFromShoppingList = useCallback(() => {
    handleHaptic(Haptics.ImpactFeedbackStyle.Light);
    removeRecipeFromShoppingList(recipeId);
  }, [recipeId, handleHaptic, removeRecipeFromShoppingList]);

  // ⚠️ `grouped` doit être déclaré AVANT buildShoppingListText : ce dernier le
  // référence dans son tableau de dépendances (sinon ReferenceError / crash).
  const grouped = useMemo(() => {
    if (!recipe)
      return [] as {
        cat: IngredientCategory;
        items: { idx: number; name: string; quantity: string }[];
      }[];
    const ratio = servings / recipe.servings;
    const buckets = new Map<
      IngredientCategory,
      { idx: number; name: string; quantity: string }[]
    >();
    recipe.ingredients.forEach((ing, idx) => {
      const cat = categorize(ing.name);
      const list = buckets.get(cat) ?? [];
      list.push({
        idx,
        name: ing.name,
        quantity: scaleQuantity(ing.quantity, ratio),
      });
      buckets.set(cat, list);
    });
    return CATEGORY_ORDER.filter((c) => buckets.has(c)).map((c) => ({
      cat: c,
      items: buckets.get(c) ?? [],
    }));
  }, [recipe, servings]);

  const buildShoppingListText = useCallback((): string => {
    if (!recipe) return "";
    const header = `Liste de courses — ${recipe.title} (${servings} ${
      servings > 1 ? "personnes" : "personne"
    })`;
    const sections = grouped.map((g) => {
      const items = g.items
        .map((i) => `  • ${i.name}${i.quantity ? `  —  ${i.quantity}` : ""}`)
        .join("\n");
      return `\n${g.cat}\n${items}`;
    });
    return header + sections.join("\n");
  }, [recipe, servings, grouped]);

  const onShare = useCallback(async () => {
    if (!recipe) return;
    handleHaptic(Haptics.ImpactFeedbackStyle.Light);
    try {
      const result = await Share.share({
        message: buildShoppingListText(),
        title: `Liste de courses — ${recipe.title}`,
      });
      if (result.action !== Share.dismissedAction) {
        track("shopping_list_shared");
      }
    } catch {
      // share annulé ou indisponible, on ignore silencieusement
    }
  }, [recipe, handleHaptic, buildShoppingListText]);

  if (isLoading) {
    return (
      <View style={styles.notFoundWrap}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color={Colors.terracotta} />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.notFoundWrap}>
        <Stack.Screen options={{ headerShown: false }} />
        <Text style={styles.notFoundTitle}>
          On n&apos;a pas pu charger cette liste.
        </Text>
        <PressableScale
          onPress={() => recipeQuery.refetch()}
          style={styles.backCta}
        >
          <Text style={styles.backCtaText}>Réessayer</Text>
        </PressableScale>
      </View>
    );
  }

  if (!recipe) {
    return (
      <View style={styles.notFoundWrap}>
        <Stack.Screen options={{ headerShown: false }} />
        <Text style={styles.notFoundTitle}>Recette introuvable.</Text>
        <PressableScale onPress={() => router.back()} style={styles.backCta}>
          <Text style={styles.backCtaText}>Retour</Text>
        </PressableScale>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Top bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <PressableScale
          onPress={() => router.back()}
          style={styles.iconButton}
          scaleTo={0.92}
        >
          <ArrowLeft size={20} color={Colors.encre} strokeWidth={2} />
        </PressableScale>
        {/* En-tête épurée : plus de titre système « Liste de courses » (la carte
            recette juste en dessous fait office d'en-tête). On garde seulement
            retour + partage. */}
        <View style={styles.topSpacer} />
        <PressableScale
          onPress={onShare}
          style={styles.iconButton}
          scaleTo={0.92}
          accessibilityLabel="Partager la liste de courses"
        >
          <Share2 size={18} color={Colors.encre} strokeWidth={2} />
        </PressableScale>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}
      >
        {/* Recipe summary card */}
        <View style={styles.hero}>
          <Reveal delay={80}>
            <View style={styles.summaryCard}>
              <Image
                source={{ uri: recipe.imageUrl }}
                style={styles.summaryImage}
              />
              <View style={styles.summaryText}>
                <Text style={styles.summaryTitle} numberOfLines={2}>
                  {recipe.title}
                </Text>
                <View style={styles.summaryMetaRow}>
                  <SourceIcon source={recipe.source} size={11} />
                  <Text style={styles.summaryMeta} numberOfLines={1}>
                    {recipe.sourceAuthor ?? "Carnet perso"}
                  </Text>
                </View>
              </View>
            </View>
          </Reveal>
        </View>

        {/* Servings selector */}
        <Reveal delay={180}>
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Pour combien de personnes</Text>
            <View style={styles.servingsRow}>
              <PressableScale
                onPress={() => adjustServings(-1)}
                style={[
                  styles.servingsButton,
                  servings <= 1 && styles.servingsButtonDisabled,
                ]}
                scaleTo={0.9}
                haptic={false}
                disabled={servings <= 1}
              >
                <Minus size={18} color={Colors.encre} strokeWidth={2.2} />
              </PressableScale>
              <View style={styles.servingsValueWrap}>
                <Text style={styles.servingsValue}>{servings}</Text>
                <Text style={styles.servingsUnit}>
                  {servings > 1 ? "personnes" : "personne"}
                </Text>
              </View>
              <PressableScale
                onPress={() => adjustServings(1)}
                style={[
                  styles.servingsButton,
                  servings >= 12 && styles.servingsButtonDisabled,
                ]}
                scaleTo={0.9}
                haptic={false}
                disabled={servings >= 12}
              >
                <Plus size={18} color={Colors.encre} strokeWidth={2.2} />
              </PressableScale>
            </View>
            {servings !== recipe.servings && (
              <Text style={styles.servingsHint}>
                Quantités ajustées depuis {recipe.servings} pers.
              </Text>
            )}
          </View>
        </Reveal>

        {/* Ingredients to buy */}
        <Reveal delay={300}>
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionLabel}>À acheter</Text>
              <Pressable
                onPress={toggleAll}
                hitSlop={8}
                style={styles.toggleAllLink}
                accessibilityRole="button"
                accessibilityLabel={
                  allChecked ? "Tout décocher" : "Tout cocher"
                }
              >
                <Text style={styles.toggleAllText}>
                  {allChecked ? "Tout décocher" : "Tout cocher"}
                </Text>
              </Pressable>
            </View>
            <View style={{ gap: 12 }}>
              {grouped.map((group, groupIdx) => (
                <View
                  key={group.cat}
                  style={[
                    styles.groupBlock,
                    {
                      backgroundColor:
                        GROUP_COLORS[groupIdx % GROUP_COLORS.length],
                    },
                  ]}
                >
                  <Text style={styles.groupTitle}>{group.cat}</Text>
                  <View style={styles.groupList}>
                    {group.items.map((ing) => (
                      <IngredientRow
                        key={ing.idx}
                        recipeId={recipeId}
                        idx={ing.idx}
                        name={ing.name}
                        quantity={ing.quantity}
                        onToggle={toggleCheck}
                      />
                    ))}
                  </View>
                </View>
              ))}
            </View>
          </View>
        </Reveal>
      </ScrollView>

      {/* Barre d'action fixe : valider ces courses dans l'onglet Courses.
          Une fois ajoutée, le bouton principal MÈNE aux courses (action
          positive) et le retrait passe par un lien discret séparé → plus de
          suppression accidentelle en retapant le même bouton. */}
      <View style={[styles.ctaBar, { paddingBottom: insets.bottom + 12 }]}>
        {isInShoppingList ? (
          <>
            <PressableScale
              onPress={onViewShoppingList}
              style={[styles.addCta, styles.addCtaDone]}
              scaleTo={0.98}
              haptic={false}
              accessibilityLabel="Voir mes courses"
            >
              <Check size={18} color={Colors.encre} strokeWidth={2.6} />
              <Text style={[styles.addCtaText, styles.addCtaTextDone]}>
                Ajouté — voir mes courses 🧺
              </Text>
            </PressableScale>
            <Pressable
              onPress={onRemoveFromShoppingList}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Retirer de mes courses"
              style={styles.removeLink}
            >
              <Text style={styles.removeLinkText}>Retirer de mes courses</Text>
            </Pressable>
          </>
        ) : (
          <PressableScale
            onPress={onAddToShoppingList}
            style={styles.addCta}
            scaleTo={0.98}
            haptic={false}
            accessibilityLabel="Ajouter à mes courses"
          >
            <ShoppingBasket size={18} color={Colors.creme} strokeWidth={2.2} />
            <Text style={styles.addCtaText}>Ajouter à mes courses</Text>
          </PressableScale>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.creme,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.screen,
    paddingBottom: 10,
    backgroundColor: Colors.sauge,
    zIndex: 1,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.blanc,
    alignItems: "center",
    justifyContent: "center",
  },
  topSpacer: {
    flex: 1,
  },
  summaryCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 12,
    backgroundColor: Colors.blanc,
    borderRadius: Radius.block,
  },
  summaryImage: {
    width: 76,
    height: 76,
    borderRadius: 18,
    backgroundColor: Colors.rule,
  },
  summaryText: {
    flex: 1,
    justifyContent: "center",
    gap: 6,
  },
  summaryTitle: {
    fontFamily: "Fraunces_700Bold",
    fontSize: 18,
    lineHeight: 23,
    color: Colors.encre,
  },
  summaryMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  summaryMeta: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.cacao,
    flex: 1,
  },
  section: {
    paddingHorizontal: Spacing.screen,
    marginTop: 28,
  },
  sectionLabel: {
    fontFamily: "Fraunces_700Bold",
    fontSize: 21,
    lineHeight: 26,
    color: Colors.encre,
    marginBottom: 14,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  toggleAllLink: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    marginBottom: 16,
  },
  toggleAllText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.terracottaFonce,
  },
  servingsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 8,
    borderRadius: Radius.pill,
    backgroundColor: Colors.rosePale,
  },
  servingsButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.blanc,
    alignItems: "center",
    justifyContent: "center",
  },
  servingsButtonDisabled: {
    opacity: 0.4,
  },
  servingsValueWrap: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    gap: 6,
    minWidth: 120,
  },
  servingsValue: {
    fontFamily: "Fraunces_900Black",
    fontSize: 28,
    lineHeight: 34,
    color: Colors.encre,
  },
  servingsUnit: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.encre,
  },
  servingsHint: {
    marginTop: 12,
    textAlign: "center",
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.cacao,
  },
  groupTitle: {
    fontFamily: "Fraunces_700Bold",
    fontSize: 17,
    color: Colors.encre,
    marginBottom: 6,
  },
  groupList: {
    gap: 2,
  },
  ingredientRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 11,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: Colors.cacao,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.blanc,
  },
  checkboxOn: {
    backgroundColor: Colors.terracotta,
    borderColor: Colors.terracotta,
  },
  ingredientName: {
    flex: 1,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: Colors.encre,
  },
  ingredientNameDone: {
    textDecorationLine: "line-through",
    opacity: 0.5,
  },
  ingredientQty: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.encre,
  },
  ingredientQtyDone: {
    opacity: 0.5,
  },
  ctaBar: {
    paddingHorizontal: Spacing.screen,
    paddingTop: 14,
    backgroundColor: Colors.blanc,
  },
  addCta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    height: 56,
    borderRadius: Radius.pill,
    backgroundColor: Colors.terracotta,
  },
  addCtaDone: {
    backgroundColor: Colors.saugePale,
  },
  addCtaText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.creme,
    letterSpacing: 0.2,
  },
  addCtaTextDone: {
    color: Colors.encre,
  },
  removeLink: {
    alignSelf: "center",
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 4,
  },
  removeLinkText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.cacao,
    textAlign: "center",
    textDecorationLine: "underline",
    opacity: 0.8,
  },
  notFoundWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.creme,
    padding: 24,
  },
  notFoundTitle: {
    fontFamily: "Fraunces_400Regular_Italic",
    fontSize: 22,
    color: Colors.encre,
    marginBottom: 18,
  },
  backCta: {
    height: 48,
    paddingHorizontal: 24,
    borderRadius: Radius.cta,
    backgroundColor: Colors.terracotta,
    alignItems: "center",
    justifyContent: "center",
  },
  backCtaText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.creme,
  },
  hero: {
    backgroundColor: Colors.sauge,
    borderBottomLeftRadius: Radius.hero,
    borderBottomRightRadius: Radius.hero,
    marginTop: -OVERSCROLL,
    paddingTop: OVERSCROLL + 6,
    paddingHorizontal: Spacing.screen,
    paddingBottom: 24,
  },
  groupBlock: {
    borderRadius: Radius.block,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 8,
  },
});
