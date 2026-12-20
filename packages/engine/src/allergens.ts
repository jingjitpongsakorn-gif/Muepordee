import type { Allergen, Recipe } from "@muepordee/schema";

/**
 * Allergen hard filter. It fails closed: when in doubt a recipe is dropped, and a term the engine
 * cannot resolve stops the plan instead of being ignored. The data is "may contain" (conservative),
 * and labels must still be read in the shop. This is not medical advice.
 */

export const ALLERGENS: readonly Allergen[] = ["egg", "gluten", "soy", "fish", "shellfish"];

/** Words (Thai and English, lower case) that mean each tracked allergen. */
export const ALLERGEN_SYNONYMS: Record<Allergen, readonly string[]> = {
  egg: ["egg", "ไข่", "mayonnaise", "มายองเนส"],
  gluten: [
    "gluten",
    "กลูเตน",
    "wheat",
    "สาลี",
    "ขนมปัง",
    "บะหมี่",
    "pasta",
    "พาสต้า",
    "สปาเก็ตตี",
    "ซีอิ๊ว",
    "ซอสปรุงรส",
    "ซอสหอยนางรม",
    "barley",
    "บาร์เลย์",
    "rye",
    "ไรย์",
    "oat",
    "โอ๊ต",
  ],
  soy: [
    "soy",
    "ถั่วเหลือง",
    "เต้าหู้",
    "เต้าเจี้ยว",
    "ซีอิ๊ว",
    "ซอสปรุงรส",
    "มิโสะ",
    "มิโซะ",
    "miso",
    "tofu",
    "เทมเป้",
    "tempeh",
    "edamame",
    "ถั่วแระ",
  ],
  fish: [
    "fish",
    "ปลา",
    "tuna",
    "ทูน่า",
    "sardine",
    "ซาร์ดีน",
    "anchovy",
    "แอนโชวี่",
    "salmon",
    "แซลมอน",
    "mackerel",
  ],
  shellfish: [
    "shellfish",
    "กุ้ง",
    "shrimp",
    "prawn",
    "ปู",
    "crab",
    "หอย",
    "oyster",
    "scallop",
    "กะปิ",
    "หมึก",
    "squid",
    "lobster",
    "กั้ง",
    "crustacean",
    "mollusc",
    "mollusk",
  ],
};

/** Words that mean more than one tracked allergen. */
const GROUP_ALIASES: Record<string, readonly Allergen[]> = {
  seafood: ["fish", "shellfish"],
  อาหารทะเล: ["fish", "shellfish"],
};

/**
 * Real allergens the recipe data does NOT track (no per-recipe flag), so the engine cannot promise
 * safety for them. A plan request that names one is refused, never silently accepted.
 */
export const UNTRACKED_ALLERGEN_WORDS: readonly string[] = [
  "peanut",
  "ถั่วลิสง",
  "nut",
  "almond",
  "อัลมอนด์",
  "cashew",
  "เม็ดมะม่วง",
  "walnut",
  "วอลนัท",
  "pistachio",
  "milk",
  "dairy",
  "lactose",
  "นม",
  "เนย",
  "ชีส",
  "cheese",
  "sesame",
  "งา",
  "mustard",
  "celery",
  "lupin",
  "sulphite",
  "sulfite",
];

/** Compounds that contain an untracked word but are not it (soy milk is soy, coconut is not a nut here). */
const NOT_DAIRY_OR_NUT = /นมถั่วเหลือง|soy ?milk|coconut|มะพร้าว/g;

/** Lower case, NFC, trimmed. Thai has no case, so this mostly normalises English and Unicode. */
export const normalizeTerm = (s: string): string => s.normalize("NFC").trim().toLowerCase();

export interface UnresolvedAllergen {
  term: string;
  /** "untracked": a real allergen the data has no flag for. "unknown": we do not recognise the word. */
  reason: "untracked" | "unknown";
}

export type AllergenResolution =
  | { ok: true; categories: Allergen[]; /** Specific item ids to avoid (a named ingredient). */ itemIds: string[] }
  | { ok: false; unresolved: UnresolvedAllergen[] };

/** Tracked allergen categories a (normalised) term points to. A term can point to several. */
function categoriesFor(term: string): Allergen[] {
  const found = new Set<Allergen>();
  for (const a of ALLERGENS) {
    if (term === a || ALLERGEN_SYNONYMS[a].some((syn) => term.includes(syn))) found.add(a);
  }
  for (const [word, cats] of Object.entries(GROUP_ALIASES)) {
    if (term.includes(word)) cats.forEach((c) => found.add(c));
  }
  return ALLERGENS.filter((a) => found.has(a));
}

const recipeItems = (r: Recipe) => [...r.ingredients, ...r.serve_with];

/**
 * Turn what the user entered into categories and item ids.
 * Order: tracked allergen words, then untracked allergens (refused), then a named ingredient
 * found in the recipe data. Anything else is unresolved, which stops the plan.
 */
export function resolveAllergies(terms: readonly string[], recipes: readonly Recipe[]): AllergenResolution {
  const categories = new Set<Allergen>();
  const itemIds = new Set<string>();
  const unresolved: UnresolvedAllergen[] = [];

  for (const raw of terms) {
    const term = normalizeTerm(raw);
    if (term === "") continue; // an empty box is not an allergy
    // Untracked words win even when a tracked word is also present ("oat milk" names milk too).
    if (UNTRACKED_ALLERGEN_WORDS.some((w) => term.replace(NOT_DAIRY_OR_NUT, "").includes(w))) {
      unresolved.push({ term: raw, reason: "untracked" });
      continue;
    }
    const cats = categoriesFor(term);
    if (cats.length > 0) {
      cats.forEach((c) => categories.add(c));
      continue;
    }
    let matched = false;
    for (const r of recipes) {
      for (const i of recipeItems(r)) {
        if (i.item_id === term || normalizeTerm(i.name_th).includes(term)) {
          itemIds.add(i.item_id);
          matched = true;
        }
      }
    }
    if (!matched) unresolved.push({ term: raw, reason: "unknown" });
  }

  if (unresolved.length > 0) return { ok: false, unresolved };
  return { ok: true, categories: ALLERGENS.filter((a) => categories.has(a)), itemIds: [...itemIds].sort() };
}

/**
 * Allergens a recipe may contain: its own conservative tags PLUS anything its ingredient names point to.
 * The union makes a missing tag in the data fail closed.
 */
export function recipeAllergens(recipe: Recipe): Allergen[] {
  const found = new Set<Allergen>(recipe.allergens_conservative);
  for (const i of recipeItems(recipe)) {
    const name = normalizeTerm(i.name_th);
    for (const a of ALLERGENS) {
      if (ALLERGEN_SYNONYMS[a].some((syn) => name.includes(syn))) found.add(a);
    }
  }
  return ALLERGENS.filter((a) => found.has(a));
}

/** True when the recipe must be dropped for this resolved allergy list. */
export function violatesAllergies(recipe: Recipe, resolution: Extract<AllergenResolution, { ok: true }>): boolean {
  const mine = recipeAllergens(recipe);
  if (resolution.categories.some((c) => mine.includes(c))) return true;
  if (resolution.itemIds.length === 0) return false;
  const ids = new Set(resolution.itemIds);
  return recipeItems(recipe).some((i) => ids.has(i.item_id));
}
