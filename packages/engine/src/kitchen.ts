import type { CookStyle, KitchenTool, Recipe } from "@muepordee/schema";

/**
 * What a recipe really needs in the kitchen, read from its steps (23 Dec 2026).
 * The recipe data only says "stove", so a pan and a pot are told apart here.
 * The first five are what the recipes are written for. The rest (25 Dec 2026) can do the same job for some dishes.
 */
export const KITCHEN_TOOLS: readonly KitchenTool[] = [
  ...(["pan", "pot", "rice_cooker", "microwave", "kettle"] as const),
  ...(["electric_pan", "electric_pot", "multi_cooker", "slow_cooker", "steamer", "air_fryer", "oven", "grill"] as const),
];

/** Every group must be met; any one tool of a group is enough. No groups = no heat needed. */
export type ToolNeeds = readonly (readonly KitchenTool[])[];

/** Machines that replace a tool in every recipe. A multi cooker is an electric pressure cooker that also browns and cooks rice. */
const STANDS_IN: Partial<Record<KitchenTool, readonly KitchenTool[]>> = {
  pan: ["electric_pan"],
  pot: ["electric_pot", "electric_pan", "multi_cooker"],
  rice_cooker: ["multi_cooker"],
};

const RICE: readonly KitchenTool[] = ["rice_cooker", "pot", "electric_pot", "multi_cooker"];
const STICKY_RICE: readonly KitchenTool[] = [...RICE, "steamer"];
const HOT_WATER: readonly KitchenTool[] = ["kettle", "pot"];

/** Recipe ids from a numbered series: series("m_v", [1, 3]) is m_v_001, m_v_002 and m_v_003. */
const series = (prefix: string, ...ranges: readonly (readonly [first: number, last: number])[]): string[] =>
  ranges.flatMap(([first, last]) => Array.from({ length: last - first + 1 }, (_, i) => `${prefix}_${String(first + i).padStart(3, "0")}`));

/** The steps brown something first, but the whole dish is made in one pot. */
const BROWNED_IN_POT = new Set(["m_chicksoy", "m_potatochick", "m_paloe", "m_greencurry", "m_greencurryveg", "m_redcurrypork"]);

/** Whole pieces that also cook through in dry heat. Stir-fries and anything with a sauce in the pan are not here. */
const ROAST = new Set(["m_wing", "m_chickgarlic", "m_porkneck", "m_chicklemongrass", "m_tilapia", "m_mackerelnamprik"]);
/** Floured chicken and tofu would stick to a grill, so only hot air. */
const HOT_AIR = new Set(["m_chickfried", "m_tofufry"]);
/** Steamed on a rack or warmed in a cup: any steamer does it. */
const STEAMED = new Set([
  ...["m_tilapialime", "m_dk_steamedtilapia", "m_dk_steamedchickginger", "m_steamegg", "m_mw_tofuegg", "m_mw_tofuginger"],
  ...["m_dk_mwporkmushroom", "b_tofueggs", "m_tofupork", "s_pumpkin", "s_tofu"],
  ...series("m_v", [183, 192], [258, 285]),
]);
/** Stews that can take hours. Dishes that need eggs boiled first are left out: a slow cooker is not hot enough for that. */
const LONG_STEW = new Set(["m_chicksoy", "m_potatochick", "m_porkrib", "m_dk_chickpotato", "m_pumpkinsoup", "m_dk_veggiepot"]);

/** Dishes whose steps need something else than their appliance tags say. */
const NEEDS: Record<string, ToolNeeds> = {
  b_friedrice: [["pan"], RICE],
  m_friedriceall: [["pan"], RICE],
  m_tunafried: [["pan"], RICE],
  b_tofueggs: [["pot", "microwave"], RICE],
  b_sticky: [["pan"], STICKY_RICE],
  b_stickypork: [["pan"], STICKY_RICE],
  b_dk_stickycoconut: [["rice_cooker", "steamer"], ["microwave", "pot"]],
  m_mama: [["pan"]], // the noodles are boiled, then fried: hot water alone is not enough
  m_tofupork: [["pan"], ["pot", "microwave"], RICE], // the pork is fried, the tofu is steamed
  m_kt_glassyum: [HOT_WATER],
  m_kt_rnoodle: [HOT_WATER],
  m_kt_mamaegg: [[...HOT_WATER, "microwave"]],
  b_kt_oateggs: [[...HOT_WATER, "microwave"]],
};

const FRYING = /ผัด|ทอด|เจียว|กระทะ/;

/** What the recipe is written for, before other machines are added. */
function writtenNeeds(recipe: Recipe): ToolNeeds {
  const known = NEEDS[recipe.id];
  if (known) return known;
  const rice = recipe.serve_with.some((i) => i.item_id === "rice") ? [RICE] : [];
  if (recipe.appliances.includes("no_cook")) return rice;
  const cook: KitchenTool[] = [];
  for (const a of recipe.appliances) {
    if (a === "stove") cook.push(FRYING.test(recipe.steps_th.join(" ")) && !BROWNED_IN_POT.has(recipe.id) ? "pan" : "pot");
    else if (a === "rice_cooker" || a === "microwave" || a === "kettle") cook.push(a);
  }
  // A pot or rice cooker that cooks the dish can also cook the rice, one after the other.
  return [cook, ...rice];
}

/** Adds every machine that can do the job of this group, in the order of KITCHEN_TOOLS. */
function withMachines(id: string, group: readonly KitchenTool[]): readonly KitchenTool[] {
  const all = new Set([...group, ...group.flatMap((tool) => STANDS_IN[tool] ?? [])]);
  if (group.includes("pan") && (ROAST.has(id) || HOT_AIR.has(id))) all.add("air_fryer").add("oven");
  if (group.includes("pan") && ROAST.has(id)) all.add("grill");
  if (!group.includes("pan") && STEAMED.has(id)) all.add("steamer");
  if (LONG_STEW.has(id)) all.add("slow_cooker");
  return KITCHEN_TOOLS.filter((tool) => all.has(tool));
}

/** The same needs in two parts: what makes the dish, and what cooks the rice next to it (null = no rice). */
export function kitchenNeeds(recipe: Recipe): { dish: ToolNeeds; rice: readonly KitchenTool[] | null } {
  const groups = writtenNeeds(recipe);
  const isRice = (g: readonly KitchenTool[]) => g === RICE || g === STICKY_RICE;
  return {
    dish: groups.filter((g) => !isRice(g)).map((g) => withMachines(recipe.id, g)),
    rice: groups.find(isRice) ?? null,
  };
}

export function toolNeeds(recipe: Recipe): ToolNeeds {
  const { dish, rice } = kitchenNeeds(recipe);
  return rice ? [...dish, rice] : dish;
}

/** True when everything the recipe needs is in the user's kitchen. */
export function fitsTools(recipe: Recipe, available: readonly KitchenTool[]): boolean {
  return toolNeeds(recipe).every((group) => group.some((tool) => available.includes(tool)));
}

/** Dishes with a broth: clear soups, curries, noodle soups and rice porridge. */
const SOUP = new Set([
  ...["m_tofusoup", "m_pumpkinsoup", "m_glasssoup", "m_greencurry", "m_greencurryveg", "m_redcurrypork", "m_tomyum", "m_meatballsoup"],
  ...["m_porkrib", "m_veggiesoup", "m_tomyumshrimp", "m_porkballnoodle", "m_rc_cabbageporridge", "m_dk_pumpkinsoup", "m_dk_veggiepot"],
  ...["m_kt_mamaegg", "m_kt_rnoodle"],
  ...["b_riceegg", "b_jok", "b_tunajok", "b_saltegg", "b_chickjok", "b_tilapiarice", "b_kt_oateggs"],
  ...["b_dk_pumpkinporkjok", "b_dk_chickgingerjok", "b_dk_cornjok", "b_dk_porkmushroomjok", "b_dk_pumpkinchickjok"],
  ...series("m_v", [99, 168], [313, 338]),
  ...series("b_v", [1, 26]),
]);

/** "ข้าวหม้ออบ": raw rice and everything else go into one rice cooker together. Porridge is not part of it. */
const EASY = new Set([
  "m_rc_mushroomrice",
  "m_rc_eggcarrot",
  "m_dk_chickgingerrice",
  "m_rc_chickgarlic",
  "m_rc_porksoy",
  "m_rc_tilapiaginger",
  "m_rc_tunacorn",
  "m_rc_sardinetom",
  "m_rc_shrimpcarrot",
  "m_rc_pumpkinchick",
  "m_rc_tofuveg",
  "m_rc_meatballchoy",
  "m_rc_porkmushroom",
  ...series("m_v", [244, 257]),
]);

/** The dish itself is made in a single pot or rice cooker (rice on the side is separate). */
const NOT_ONE_POT = new Set([
  ...["m_porkballnoodle", "m_kt_mamaegg", "m_kt_rnoodle", "b_kt_oateggs", "b_chickjok"],
  ...series("m_v", [313, 338]), // noodle soups
]);
const ONE_POT = new Set([
  ...[...SOUP].filter((id) => !NOT_ONE_POT.has(id)),
  ...EASY,
  ...["m_soyegg", "m_chicksoy", "m_potatochick", "m_paloe", "m_dk_chickpotato"],
  ...series("m_v", [387, 399]),
]);

/**
 * Stews, curries and soups that can be made in a big pot and boiled again.
 * Left out on purpose: rice and noodles cooked into the dish, seafood, salads and anything fried.
 */
const KEEPS = new Set([
  ...["m_soyegg", "m_chicksoy", "m_potatochick", "m_paloe", "m_dk_chickpotato", "m_porkrib", "m_pumpkinsoup", "m_veggiesoup"],
  ...["m_dk_pumpkinsoup", "m_dk_veggiepot", "m_meatballsoup", "m_tofusoup", "m_tomyum", "m_greencurry", "m_greencurryveg", "m_redcurrypork"],
  ...series("m_v", [99, 100], [102, 103], [105, 108], [110, 111], [113, 114], [116, 117], [119, 122], [124, 125]),
  ...series("m_v", [127, 127], [129, 130], [133, 133], [135, 135], [137, 138], [387, 391], [393, 399]),
]);

export const COOK_STYLES: readonly CookStyle[] = ["easy", "one_pot", "soup", "batch"];
const STYLE_DISHES: Record<CookStyle, ReadonlySet<string>> = { easy: EASY, one_pot: ONE_POT, soup: SOUP, batch: KEEPS };

export function matchesStyle(recipe: Pick<Recipe, "id">, style: CookStyle): boolean {
  return STYLE_DISHES[style].has(recipe.id);
}

/**
 * A big pot is eaten on 3 days at most: the day it is cooked and the next two.
 * USDA FSIS gives 3 to 4 days in the fridge for cooked leftovers, so this stays under it.
 */
export const MAX_BATCH_DAYS = 3;

/** Splits the plan into cooking rounds of 1 to 3 days, as even as possible. Returns the round of each day. */
export function batchRounds(days: number): number[] {
  const rounds = Math.ceil(days / MAX_BATCH_DAYS);
  return Array.from({ length: days }, (_, day) => Math.floor((day * rounds) / days));
}

/** The days one big pot covers for this meal, first to last. One day only means it is cooked fresh. */
export function batchDays(
  meals: readonly { day: number; slot: number; recipe_id: string }[],
  meal: { day: number; slot: number; recipe_id: string },
): { first: number; last: number } {
  if (!KEEPS.has(meal.recipe_id)) return { first: meal.day, last: meal.day };
  const round = batchRounds(Math.max(...meals.map((m) => m.day)) + 1);
  const same = (day: number) =>
    round[day] === round[meal.day] && meals.some((m) => m.day === day && m.slot === meal.slot && m.recipe_id === meal.recipe_id);
  let first = meal.day;
  let last = meal.day;
  while (same(first - 1)) first--;
  while (same(last + 1)) last++;
  return { first, last };
}
