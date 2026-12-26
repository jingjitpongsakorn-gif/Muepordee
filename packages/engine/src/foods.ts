import { PANTRY_ITEMS, type Recipe } from "@muepordee/schema";
import { normalizeTerm } from "./allergens.ts";

/**
 * Words for food that people type when they do NOT WANT something. Taste only: allergies have their own, stricter
 * list in allergens.ts, and nothing here is used for them. So "fish" here means pieces of fish and leaves fish sauce in.
 */
interface FoodGroup {
  words: readonly string[];
  ids: readonly string[];
  /** The recipe's main protein, when the whole dish counts. */
  protein?: string;
  /** Frozen meals have one line with the dish name, so they are found by a part of that name. */
  inName?: readonly string[];
  /** Also every dish marked as spicy. */
  spicy?: true;
}

const FISH = ["tilapia", "mackerel", "tuna", "sardine"];
const CHILI = ["birdchili", "spurchili", "redcurry", "greencurry", "chilipaste", "sriracha"];

const GROUPS: readonly FoodGroup[] = [
  { words: ["หมู", "เนื้อหมู", "pork"], ids: ["porkmince", "porkbelly", "porkneck", "porkrib", "meatball"], protein: "pork", inName: ["หมู"] },
  { words: ["ไก่", "เนื้อไก่", "chicken"], ids: ["chickbreast", "chickthigh", "chickwing", "chickliver"], protein: "chicken", inName: ["ไก่"] },
  { words: ["ปลา", "เนื้อปลา", "fish"], ids: FISH, protein: "fish", inName: ["ปลา"] },
  { words: ["อาหารทะเล", "ซีฟู้ด", "seafood"], ids: [...FISH, "shrimp"], protein: "seafood", inName: ["ปลา", "กุ้ง", "หอย", "ปู", "หมึก", "ทะเล"] },
  { words: ["กุ้ง", "shrimp", "prawn"], ids: ["shrimp"], protein: "shrimp", inName: ["กุ้ง"] },
  { words: ["ไข่", "egg"], ids: ["egg", "duckegg", "saltedegg", "tofuegg"], protein: "egg", inName: ["ไข่"] },
  { words: ["เต้าหู้", "tofu"], ids: ["tofufirm", "tofuegg"], protein: "tofu", inName: ["เต้าหู้"] },
  { words: ["เครื่องใน", "ตับ", "offal", "liver"], ids: ["chickliver"], inName: ["ตับ", "เครื่องใน"] },
  { words: ["นม", "milk"], ids: ["soymilk"] },
  { words: ["เห็ด", "mushroom"], ids: ["mushroom"], inName: ["เห็ด"] },
  { words: ["หอม", "หัวหอม"], ids: ["onion", "shallot", "scallion"] },
  { words: ["หอมใหญ่", "หัวหอมใหญ่", "หอมหัวใหญ่", "onion"], ids: ["onion"] },
  { words: ["ผักชี", "coriander", "cilantro"], ids: ["coriander", "scallion"] },
  { words: ["กล้วย", "banana"], ids: ["banana"] },
  { words: ["ข้าว", "rice"], ids: ["rice", "sticky"], inName: ["ข้าว"] },
  { words: ["บรอกโคลี", "บรอคโคลี", "บล็อคโคลี่", "broccoli"], ids: ["broccoli"] },
  { words: ["พริก", "chili", "chilli"], ids: CHILI, inName: ["พริก"], spicy: true },
  { words: ["เผ็ด", "ของเผ็ด", "อาหารเผ็ด", "รสเผ็ด", "spicy", "spicy food"], ids: [], spicy: true },
  {
    words: ["ผัก", "vegetable", "veggie"],
    ids: PANTRY_ITEMS.filter((i) => i.group === "veg" && !["banana", "potato", "corn"].includes(i.id)).map((i) => i.id),
  },
];

/** "tomatoes" also as "tomato", "eggs" also as "egg". Harmless for Thai, which has no such ending. */
const forms = (word: string): string[] => [word, word.replace(/s$/, ""), word.replace(/es$/, "")];

const BY_WORD = new Map<string, FoodGroup>();
for (const i of PANTRY_ITEMS) {
  for (const w of [i.id, i.th, i.en].flatMap((x) => forms(normalizeTerm(x)))) BY_WORD.set(w, { words: [w], ids: [i.id], inName: [i.th] });
}
// A group wins over a single food, also in the plural.
for (const g of GROUPS) for (const w of g.words.flatMap((x) => (/^[a-z]/.test(x) ? [x, `${x}s`, `${x}es`] : [x]))) BY_WORD.set(w, g);

/** English food names of two words or more, longest first, so "pork belly" is not read as "pork". */
export const FOOD_PHRASES: readonly string[] = [...BY_WORD.keys()].filter((w) => /^[a-z' ]+ [a-z]+$/.test(w)).sort((a, b) => b.length - a.length);

const findFood = (term: string): FoodGroup | undefined => forms(term).map((f) => BY_WORD.get(f)).find((g) => g !== undefined);

/** True when the recipe contains something the user does not want. A word we do not know is looked for inside the names. */
export function matchesDislike(recipe: Recipe, rawTerm: string): boolean {
  const term = normalizeTerm(rawTerm).replace(/\s+/g, " ");
  if (term === "") return false;
  const items = [...recipe.ingredients, ...recipe.serve_with];
  const name = normalizeTerm(recipe.name_th);
  if (items.some((i) => normalizeTerm(i.name_th) === term)) return true;
  const food = findFood(term);
  if (!food) return name.includes(term) || items.some((i) => normalizeTerm(i.name_th).includes(term));
  return (
    items.some((i) => food.ids.includes(i.item_id)) ||
    (food.protein !== undefined && recipe.protein_source === food.protein) ||
    (food.spicy === true && recipe.tags.includes("spicy")) ||
    (recipe.ready_made === true && (food.inName ?? []).some((f) => name.includes(f)))
  );
}

/** The unwanted foods that no recipe has. They change nothing, and the app should say so. */
export const unusedDislikes = (terms: readonly string[], recipes: readonly Recipe[]): string[] =>
  terms.filter((t) => t.trim() !== "" && !recipes.some((r) => matchesDislike(r, t)));
