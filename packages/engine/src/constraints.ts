import type { Appliance, DietStyle, PlanConstraints, Recipe } from "@muepordee/schema";
import { normalizeTerm, resolveAllergies, violatesAllergies, type UnresolvedAllergen } from "./allergens.ts";
import { fitsTools } from "./kitchen.ts";

/** Default dorm kit: microwave + rice cooker. Recipes that need no heat are always allowed. */
export const DORM_KIT: readonly Appliance[] = ["microwave", "rice_cooker"];

const items = (r: Recipe) => [...r.ingredients, ...r.serve_with];

/** English words people type for dislikes, mapped to the Thai fragments used in ingredient names. */
const DISLIKE_ALIASES: Record<string, readonly string[]> = {
  pork: ["หมู"],
  chicken: ["ไก่"],
  fish: ["ปลา"],
  seafood: ["ปลา", "กุ้ง", "หอย", "ปู", "หมึก"],
  shrimp: ["กุ้ง"],
  egg: ["ไข่"],
  tofu: ["เต้าหู้"],
  mushroom: ["เห็ด"],
  coriander: ["ผักชี"],
  cilantro: ["ผักชี"],
  onion: ["หอม"],
  garlic: ["กระเทียม"],
};

/** Words that mean "no spicy food". */
const SPICY_WORDS = ["spicy", "เผ็ด", "พริก"];

/** True when the recipe contains something the user dislikes. */
export function matchesDislike(recipe: Recipe, rawTerm: string): boolean {
  const term = normalizeTerm(rawTerm);
  if (term === "") return false;
  if (SPICY_WORDS.includes(term) && recipe.tags.includes("spicy")) return true;
  if (recipe.protein_source === term) return true;
  const fragments = DISLIKE_ALIASES[term] ?? [term];
  return fragments.some(
    (f) =>
      normalizeTerm(recipe.name_th).includes(f) ||
      items(recipe).some((i) => i.item_id === f || normalizeTerm(i.name_th).includes(f)),
  );
}

const PORK_WORDS = ["หมู", "แฮม", "เบคอน", "กุนเชียง", "ไส้กรอก", "แหนม", "pork", "bacon", "ham"];

/** True when the recipe fits the eating style. */
export function fitsDiet(recipe: Recipe, diet: DietStyle): boolean {
  if (diet === "vegetarian") return recipe.vegetarian;
  if (diet === "no_pork") {
    if (recipe.protein_source === "pork") return false;
    return !items(recipe).some((i) => PORK_WORDS.some((w) => normalizeTerm(i.name_th).includes(w)));
  }
  return true;
}

/** True when the recipe has no real protein source (only vegetables). Used for "more protein". */
export function isVegetableOnly(recipe: Recipe): boolean {
  return recipe.protein_source === "vegetable" || recipe.protein_source === "veg";
}

/** True when the recipe can be cooked with the gear the user has (any one of its appliances is enough). */
export function fitsAppliances(recipe: Recipe, available: readonly Appliance[]): boolean {
  if (recipe.appliances.includes("no_cook")) return true;
  return recipe.appliances.some((a) => available.includes(a));
}

export interface FilterReport {
  total: number;
  kept: number;
  /** Each dropped recipe is counted once, under the first reason that applies (allergy is checked first). */
  excluded: { allergy: number; diet: number; dislike: number; appliance: number };
}

export type FilterResult =
  | { ok: true; recipes: Recipe[]; report: FilterReport }
  | { ok: false; reason: "unresolved_allergen"; unresolved: UnresolvedAllergen[] };

/** Apply every personal limit. Allergies are checked first and fail closed. */
export function applyConstraints(recipes: readonly Recipe[], constraints?: PlanConstraints): FilterResult {
  const allergies = constraints?.allergies ?? [];
  // Frozen meals only take part when the user asked for them. Their names never explain an allergy word.
  const usable = recipes.filter((r) => !r.ready_made || constraints?.ready_made === true);
  const resolution = resolveAllergies(allergies, usable.filter((r) => !r.ready_made));
  if (!resolution.ok) return { ok: false, reason: "unresolved_allergen", unresolved: resolution.unresolved };

  const hasAllergy = allergies.some((a) => normalizeTerm(a) !== "");
  const dislikes = (constraints?.dislikes ?? []).filter((d) => normalizeTerm(d) !== "");
  const diet = constraints?.diet ?? "any";
  const appliances = constraints?.appliances;
  const tools = constraints?.tools;
  const excluded = { allergy: 0, diet: 0, dislike: 0, appliance: 0 };
  const kept: Recipe[] = [];

  for (const r of usable) {
    // The contents of a frozen meal differ by brand, so with any allergy none is allowed.
    if ((r.ready_made && hasAllergy) || violatesAllergies(r, resolution)) excluded.allergy++;
    else if (!fitsDiet(r, diet)) excluded.diet++;
    else if (dislikes.some((d) => matchesDislike(r, d))) excluded.dislike++;
    else if ((appliances && !fitsAppliances(r, appliances)) || (tools && !fitsTools(r, tools))) excluded.appliance++;
    else kept.push(r);
  }
  return { ok: true, recipes: kept, report: { total: usable.length, kept: kept.length, excluded } };
}
