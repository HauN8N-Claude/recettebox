// =============================================================================
// Module nutrition — estimation kcal / macros par portion
// =============================================================================
// Fiabilité : l'IA ne fait PAS les calculs. Elle sert seulement à
//   1) convertir chaque quantité en grammes + proposer un nom d'aliment générique,
//   2) choisir l'aliment correspondant parmi des candidats de la table Ciqual.
// Le code fait ensuite l'addition à partir des valeurs officielles (Anses).
// Non bloquant : en cas d'échec, on renvoie null et l'import continue.
// =============================================================================

import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { anthropic } from "../lib/anthropic.js";
import { config } from "../config.js";
import { logger as globalLogger } from "../lib/logger.js";
import type { Logger } from "../lib/logger.js";
import { logAnthropicCost } from "../lib/ai-cost.js";
import type { Recipe } from "../schemas/recipe.js";
import ciqualRaw from "../data/ciqual-2020.json" with { type: "json" };

// [code, nom, kcal, protéines, glucides, lipides, sucres, fibres, sel] pour 100 g
type CiqualRow = [number, string, number, number, number, number, number | null, number | null, number | null];

interface Food {
  code: number;
  name: string;
  tokens: string[];
  values: CiqualRow;
}

export interface NutritionValues {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  sugars: number;
  fiber: number;
  salt: number;
}

export interface RecipeNutrition {
  version: 1;
  source: "ciqual-2020";
  perServing: NutritionValues;
  servings: number;
  matchedCount: number;
  totalCount: number;
  reliable: boolean;
  items: { name: string; grams: number | null; code: number | null }[];
}

const STOPWORDS = new Set([
  "de", "du", "des", "la", "le", "les", "l", "d", "a", "au", "aux", "en", "et", "ou",
  "pour", "avec", "sans", "un", "une", "type", "fait", "maison",
]);

function normalize(s: string): string[] {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/œ/g, "oe")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((t) => t.length > 1 && !STOPWORDS.has(t))
    .map((t) => (t.length > 3 && /[sx]$/.test(t) ? t.slice(0, -1) : t));
}

let foods: Food[] | null = null;
let foodsByCode: Map<number, Food> | null = null;

function getFoods(): Food[] {
  if (!foods) {
    foods = (ciqualRaw as unknown as CiqualRow[]).map((row) => ({
      code: row[0],
      name: row[1],
      tokens: normalize(row[1]),
      values: row,
    }));
    foodsByCode = new Map(foods.map((f) => [f.code, f]));
  }
  return foods;
}

function tokenMatches(q: string, f: string): boolean {
  if (q === f) return true;
  if (q.length >= 4 && f.length >= 4) return f.startsWith(q) || q.startsWith(f);
  return false;
}

export function searchFoods(query: string, limit = 10): Food[] {
  const q = normalize(query);
  if (q.length === 0) return [];
  const scored: { food: Food; score: number }[] = [];
  for (const food of getFoods()) {
    let hits = 0;
    for (const qt of q) if (food.tokens.some((ft) => tokenMatches(qt, ft))) hits++;
    if (hits === 0) continue;
    let score = hits / q.length;
    if (food.tokens[0] && tokenMatches(q[0], food.tokens[0])) score += 0.5;
    score -= food.tokens.length * 0.02;
    scored.push({ food, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.food);
}

// -----------------------------------------------------------------------------
// Appel 1 : grammes + nom générique
// -----------------------------------------------------------------------------
const gramsSchema = z.object({
  items: z.array(
    z.object({
      index: z.number().int().min(0),
      grams: z.number().min(0).max(10000).nullable(),
      query: z.string().max(120),
    }),
  ),
});

const GRAMS_SYSTEM = `Tu es diététicien. Pour chaque ingrédient d'une recette, tu donnes :
- "grams" : le poids en grammes de la quantité indiquée pour la recette ENTIÈRE (pas par portion).
  Conversions usuelles : 1 cs = 15 g (huile 13 g, farine/sucre 10-12 g), 1 cc = 5 g, 1 verre = 200 ml, ml ≈ g pour les liquides aqueux, 1 œuf = 50 g sans coquille, 1 oignon moyen = 100 g, 1 échalote = 30 g, 1 gousse d'ail = 5 g, 1 pincée = 0,5 g, 1 noix de beurre = 10 g, 1 blanc/filet de poulet = 130 g, 1 avocat = 150 g de pulpe, 1 citron = 40 g de jus (ou 100 g s'il est utilisé entier), 1 tomate = 120 g, 1 pomme de terre = 150 g, 1 carotte = 80 g, 1 botte d'herbes = 30 g, 1 boîte de conserve standard = 240 g égouttés.
  Si aucune quantité n'est donnée, estime une quantité réaliste pour le nombre de portions (sel ou poivre "à votre goût" : 0,5 g par portion).
  Sel de l'eau de cuisson des pâtes/riz : 0 (non absorbé).
  Mets null seulement si c'est impossible à estimer. Pour l'eau, mets 0.
- "query" : le nom générique de l'aliment tel qu'il apparaîtrait dans une table de composition française, à l'état où il est pesé (ex : "Oignon cru", "Pâtes sèches crues", "Huile d'olive", "Crème fraîche épaisse", "Poulet filet cru", "Fromage parmesan").
Tu DOIS appeler l'outil estimate_grams avec un item par ingrédient.`;

async function estimateGrams(recipe: Recipe, log: Logger | typeof globalLogger) {
  const lines = recipe.ingredients.map(
    (ing, i) => `${i}. ${ing.name} — ${ing.quantity?.trim() || "(quantité non précisée)"}`,
  );
  const tools: Anthropic.Tool[] = [
    {
      name: "estimate_grams",
      description: "Renvoie le poids en grammes et le nom générique de chaque ingrédient.",
      input_schema: {
        type: "object",
        properties: {
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                index: { type: "integer" },
                grams: { type: ["number", "null"] },
                query: { type: "string" },
              },
              required: ["index", "grams", "query"],
            },
          },
        },
        required: ["items"],
      },
    },
  ];

  const res = await anthropic.messages.create({
    model: config.ANTHROPIC_MODEL_NUTRITION,
    max_tokens: 3000,
    temperature: 0,
    system: GRAMS_SYSTEM,
    tools,
    tool_choice: { type: "any" },
    messages: [
      {
        role: "user",
        content: `Recette : ${recipe.title}\nPortions : ${recipe.servings}\n\nIngrédients :\n${lines.join("\n")}`,
      },
    ],
  });
  logAnthropicCost({
    module: "nutrition",
    model: config.ANTHROPIC_MODEL_NUTRITION,
    inputTokens: res.usage.input_tokens,
    outputTokens: res.usage.output_tokens,
    log,
  });

  const toolUse = res.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
  const parsed = gramsSchema.safeParse(toolUse?.input);
  if (!parsed.success) return null;
  return parsed.data.items;
}

// -----------------------------------------------------------------------------
// Appel 2 : choisir l'aliment Ciqual parmi les candidats
// -----------------------------------------------------------------------------
const matchSchema = z.object({
  items: z.array(
    z.object({
      index: z.number().int().min(0),
      code: z.number().int().nullable(),
    }),
  ),
});

const MATCH_SYSTEM = `Pour chaque ingrédient, choisis dans la liste de candidats l'aliment de la table Ciqual qui correspond le mieux (même aliment, même état : cru/cuit/sec, même famille de produit).
Si aucun candidat ne convient vraiment, mets code = null. Ne choisis jamais un code absent de la liste de l'ingrédient.
Tu DOIS appeler l'outil match_foods avec un item par ingrédient listé.`;

async function matchFoods(
  entries: { index: number; name: string; query: string; candidates: Food[] }[],
  log: Logger | typeof globalLogger,
) {
  const blocks = entries.map((e) => {
    const cands = e.candidates.map((c) => `   - ${c.code} : ${c.name}`).join("\n");
    return `${e.index}. ${e.name} (recherché : ${e.query})\n${cands}`;
  });
  const tools: Anthropic.Tool[] = [
    {
      name: "match_foods",
      description: "Renvoie le code Ciqual choisi (ou null) pour chaque ingrédient.",
      input_schema: {
        type: "object",
        properties: {
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                index: { type: "integer" },
                code: { type: ["integer", "null"] },
              },
              required: ["index", "code"],
            },
          },
        },
        required: ["items"],
      },
    },
  ];

  const res = await anthropic.messages.create({
    model: config.ANTHROPIC_MODEL_NUTRITION,
    max_tokens: 2000,
    temperature: 0,
    system: MATCH_SYSTEM,
    tools,
    tool_choice: { type: "any" },
    messages: [{ role: "user", content: blocks.join("\n\n") }],
  });
  logAnthropicCost({
    module: "nutrition",
    model: config.ANTHROPIC_MODEL_NUTRITION,
    inputTokens: res.usage.input_tokens,
    outputTokens: res.usage.output_tokens,
    log,
  });

  const toolUse = res.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
  const parsed = matchSchema.safeParse(toolUse?.input);
  if (!parsed.success) return null;
  return parsed.data.items;
}

// -----------------------------------------------------------------------------
// Calcul
// -----------------------------------------------------------------------------
function round(n: number, digits: number): number {
  const p = 10 ** digits;
  return Math.round(n * p) / p;
}

export async function computeNutrition(
  recipe: Recipe,
  options?: { log?: Logger },
): Promise<RecipeNutrition | null> {
  const log = options?.log ?? globalLogger;
  try {
    const grams = await estimateGrams(recipe, log);
    if (!grams) {
      log.warn("Nutrition: grams estimation invalid");
      return null;
    }
    const gramsByIndex = new Map(grams.map((g) => [g.index, g]));

    const entries = recipe.ingredients.flatMap((ing, index) => {
      const g = gramsByIndex.get(index);
      if (!g || g.grams === null || g.grams === 0) return [];
      const seen = new Set<number>();
      const candidates = [...searchFoods(g.query, 8), ...searchFoods(ing.name, 4)].filter((f) => {
        if (seen.has(f.code)) return false;
        seen.add(f.code);
        return true;
      });
      return candidates.length > 0 ? [{ index, name: ing.name, query: g.query, candidates }] : [];
    });

    const matches = entries.length > 0 ? await matchFoods(entries, log) : [];
    if (!matches) {
      log.warn("Nutrition: food matching invalid");
      return null;
    }
    const allowed = new Map(entries.map((e) => [e.index, new Set(e.candidates.map((c) => c.code))]));
    const codeByIndex = new Map<number, number>();
    for (const m of matches) {
      if (m.code !== null && allowed.get(m.index)?.has(m.code)) codeByIndex.set(m.index, m.code);
    }

    getFoods();
    const total: NutritionValues = { kcal: 0, protein: 0, carbs: 0, fat: 0, sugars: 0, fiber: 0, salt: 0 };
    let matchedCount = 0;
    let totalCount = 0;
    let matchedGrams = 0;
    let knownGrams = 0;
    const items: RecipeNutrition["items"] = [];

    recipe.ingredients.forEach((ing, index) => {
      const g = gramsByIndex.get(index)?.grams ?? null;
      const code = codeByIndex.get(index) ?? null;
      items.push({ name: ing.name, grams: g, code });
      if (g === 0) return; // eau, etc. : n'apporte rien et ne pénalise pas
      totalCount++;
      if (g !== null) knownGrams += g;
      const food = code !== null ? foodsByCode!.get(code) : undefined;
      if (g === null || !food) return;
      matchedCount++;
      matchedGrams += g;
      const [, , kcal, p, c, f, s, fib, salt] = food.values;
      const k = g / 100;
      total.kcal += kcal * k;
      total.protein += p * k;
      total.carbs += c * k;
      total.fat += f * k;
      total.sugars += (s ?? 0) * k;
      total.fiber += (fib ?? 0) * k;
      total.salt += (salt ?? 0) * k;
    });

    const servings = Math.max(1, recipe.servings);
    const perServing: NutritionValues = {
      kcal: Math.round(total.kcal / servings),
      protein: round(total.protein / servings, 1),
      carbs: round(total.carbs / servings, 1),
      fat: round(total.fat / servings, 1),
      sugars: round(total.sugars / servings, 1),
      fiber: round(total.fiber / servings, 1),
      salt: round(total.salt / servings, 2),
    };

    const countShare = totalCount > 0 ? matchedCount / totalCount : 0;
    const weightShare = knownGrams > 0 ? matchedGrams / knownGrams : 0;
    const reliable = perServing.kcal > 0 && countShare >= 0.6 && weightShare >= 0.75;

    log.info("Nutrition computed", {
      kcal: perServing.kcal,
      matchedCount,
      totalCount,
      weightShare: round(weightShare, 2),
      reliable,
    });

    return {
      version: 1,
      source: "ciqual-2020",
      perServing,
      servings,
      matchedCount,
      totalCount,
      reliable,
      items,
    };
  } catch (err) {
    log.warn("Nutrition failed (non-blocking)", {
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}
