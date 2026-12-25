import type { FromHome, PantryItem, PlannedMeal, PriceBook, Recipe, ShoppingLine, ShoppingList } from "@muepordee/schema";
import { toSatang, toThb } from "./money.ts";

/** Grams are rounded to 3 decimals so float noise never adds a phantom pack. */
const clean = (g: number): number => Math.round(g * 1000) / 1000;

/** Total grams per item for the given recipes, scaled by number of people. */
export function gramsNeeded(recipes: readonly Recipe[], people: number): Map<string, { grams: number; name_th: string }> {
  const out = new Map<string, { grams: number; name_th: string }>();
  for (const r of recipes) {
    for (const ing of [...r.ingredients, ...r.serve_with]) {
      const prev = out.get(ing.item_id);
      out.set(ing.item_id, { grams: (prev?.grams ?? 0) + ing.grams * people, name_th: prev?.name_th ?? ing.name_th });
    }
  }
  return out;
}

/** True when every item of the recipe has a price entry. */
export function isPriced(recipe: Recipe, prices: PriceBook): boolean {
  return [...recipe.ingredients, ...recipe.serve_with].every((i) => {
    const p = prices[i.item_id];
    return p !== undefined && p.pack_grams > 0 && p.price_thb >= 0;
  });
}

/** Cost in satang after rounding every item up to whole packs. Items without a price throw. */
export function packedCostSatang(needed: Map<string, { grams: number }>, prices: PriceBook): number {
  let total = 0;
  for (const [id, { grams }] of needed) {
    const p = prices[id];
    if (!p) throw new Error(`No price for item "${id}"`);
    total += Math.ceil(clean(grams) / p.pack_grams) * toSatang(p.price_thb);
  }
  return total;
}

/** Grams the user has per item. "Enough" is endless. */
export const pantryGrams = (pantry: readonly PantryItem[] = []): Map<string, number> => new Map(pantry.map((p) => [p.item_id, p.grams ?? Infinity]));

/** Shopping list for a plan: aggregated, minus what is at home, rounded up to packs, with the leftover per item. */
export function buildShoppingList(
  meals: readonly PlannedMeal[],
  recipesById: ReadonlyMap<string, Recipe>,
  people: number,
  prices: PriceBook,
  pantry?: readonly PantryItem[],
): ShoppingList {
  const recipes = meals.map((m) => {
    const r = recipesById.get(m.recipe_id);
    if (!r) throw new Error(`Unknown recipe "${m.recipe_id}"`);
    return r;
  });
  const needed = gramsNeeded(recipes, people);
  const home = pantryGrams(pantry);
  const lines: ShoppingLine[] = [];
  const fromHome: FromHome[] = [];
  let total = 0;
  for (const [id, { grams, name_th }] of needed) {
    const p = prices[id];
    if (!p) throw new Error(`No price for item "${id}"`);
    const g = clean(grams);
    const have = clean(Math.min(g, home.get(id) ?? 0));
    const buy = clean(g - have);
    if (have > 0 && buy <= 0) {
      fromHome.push({ item_id: id, name_th, grams_needed: g });
      continue;
    }
    const packs = Math.ceil(buy / p.pack_grams);
    const cost = packs * toSatang(p.price_thb);
    total += cost;
    lines.push({
      item_id: id,
      name_th,
      grams_needed: g,
      packs,
      pack_grams: p.pack_grams,
      cost_thb: toThb(cost),
      leftover_grams: clean(packs * p.pack_grams - buy),
      ...(have > 0 ? { have_grams: have } : {}),
    });
  }
  lines.sort((a, b) => a.item_id.localeCompare(b.item_id));
  fromHome.sort((a, b) => a.item_id.localeCompare(b.item_id));
  return { lines, ...(fromHome.length > 0 ? { from_home: fromHome } : {}), total_thb: toThb(total) };
}
