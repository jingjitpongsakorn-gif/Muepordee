import { PANTRY_MAX_GRAMS, type CookStyle, type MealsPerDay, type MealType, type PlanRequest, type PlannedMeal, type PriceBook, type Recipe, type ShoppingList } from "@muepordee/schema";
import type { UnresolvedAllergen } from "./allergens.ts";
import { applyConstraints, isVegetableOnly, type FilterReport } from "./constraints.ts";
import { batchRounds, COOK_STYLES, KITCHEN_TOOLS, matchesStyle } from "./kitchen.ts";
import { toSatang, toThb } from "./money.ts";
import { portionsFor } from "./portions.ts";
import { createRng, randInt } from "./rng.ts";
import { buildShoppingList, isPriced, pantryGrams } from "./shopping.ts";

export type PlanResult =
  | {
      status: "ok";
      meals: PlannedMeal[];
      shopping: ShoppingList;
      total_thb: number;
      budget_left_thb: number;
      /** How many recipes each personal limit removed (for "why so few choices"). */
      filter: FilterReport;
      style?: StyleReport;
    }
  | {
      /** Budget too low. Never shown as a pass: this is the cheapest plan the search found. */
      status: "insufficient_budget";
      cheapest_found_thb: number;
      shortfall_thb: number;
      meals: PlannedMeal[];
      shopping: ShoppingList;
      filter: FilterReport;
      style?: StyleReport;
    }
  | { status: "invalid_request"; reason: string }
  /** An allergy the engine cannot resolve. No plan is made: it never guesses about allergies. */
  | { status: "unresolved_allergen"; unresolved: UnresolvedAllergen[] }
  | { status: "no_recipes"; meal_type: MealType };

/** Only when the user asked for a cooking style: how many of the meals follow it. */
export interface StyleReport {
  id: CookStyle;
  matched: number;
}

/** In the order they are eaten. The fourth meal is an afternoon snack, the fifth a morning one. */
const SLOT_TYPES: Record<MealsPerDay, MealType[]> = {
  1: ["main"],
  2: ["main", "main"],
  3: ["breakfast", "main", "main"],
  4: ["breakfast", "main", "snack", "main"],
  5: ["breakfast", "snack", "main", "snack", "main"],
};

export function validateRequest(req: PlanRequest): string | null {
  if (!Number.isFinite(req.budget_thb) || req.budget_thb <= 0) return "budget_thb must be a positive number";
  if (!Number.isInteger(req.people) || req.people < 1 || req.people > 20) return "people must be an integer from 1 to 20";
  if (req.children !== undefined && (!Number.isInteger(req.children) || req.children < 0 || req.children >= req.people)) {
    return "children must be a whole number smaller than people (at least one adult)";
  }
  if (!Number.isInteger(req.days) || req.days < 1 || req.days > 14) return "days must be an integer from 1 to 14";
  if (![1, 2, 3, 4, 5].includes(req.meals_per_day)) return "meals_per_day must be a whole number from 1 to 5";
  if (!Number.isInteger(req.seed)) return "seed must be an integer";
  if (req.locked !== undefined) {
    if (!Array.isArray(req.locked) || req.locked.length > 200) return "locked must be a short list";
    const seen = new Set<string>();
    for (const l of req.locked) {
      if (!Number.isInteger(l.day) || !Number.isInteger(l.slot) || typeof l.recipe_id !== "string") {
        return "locked meals need a day, a slot and a recipe id";
      }
      const key = `${l.day}/${l.slot}`;
      if (seen.has(key)) return "the same meal is locked twice";
      seen.add(key);
    }
  }
  if (req.exclude_recipe_ids !== undefined) {
    if (!Array.isArray(req.exclude_recipe_ids) || req.exclude_recipe_ids.some((x) => typeof x !== "string")) {
      return "exclude_recipe_ids must be a list of recipe ids";
    }
  }
  return validatePantry(req.pantry) ?? validateConstraints(req.constraints);
}

function validatePantry(pantry: PlanRequest["pantry"]): string | null {
  if (pantry === undefined) return null;
  if (!Array.isArray(pantry) || pantry.length > 100) return "pantry must be a short list";
  const ids = new Set<string>();
  for (const p of pantry) {
    if (typeof p !== "object" || p === null || typeof p.item_id !== "string") return "pantry items need an item id";
    if (p.grams !== null && !(Number.isFinite(p.grams) && p.grams > 0 && p.grams <= PANTRY_MAX_GRAMS)) {
      return `pantry grams must be above 0 and at most ${PANTRY_MAX_GRAMS}, or null for enough`;
    }
    if (ids.has(p.item_id)) return "the same pantry item is listed twice";
    ids.add(p.item_id);
  }
  return null;
}

const DIETS = ["any", "vegetarian", "no_pork"];
const APPLIANCES = ["stove", "rice_cooker", "microwave", "kettle", "no_cook", "oven", "air_fryer"];
const MAX_TERMS = 30;
const MAX_TERM_LENGTH = 60;

function validateConstraints(c: PlanRequest["constraints"]): string | null {
  if (c === undefined) return null;
  if (typeof c !== "object" || c === null) return "constraints must be an object";
  for (const key of ["allergies", "dislikes"] as const) {
    const list = c[key];
    if (list === undefined) continue;
    if (!Array.isArray(list) || list.length > MAX_TERMS) return `${key} must be a list of at most ${MAX_TERMS} words`;
    if (list.some((t) => typeof t !== "string" || t.length > MAX_TERM_LENGTH)) return `${key} must be short text`;
  }
  if (c.prefer_protein !== undefined && typeof c.prefer_protein !== "boolean") return "prefer_protein must be true or false";
  if (c.diet !== undefined && !DIETS.includes(c.diet)) return "diet must be any, vegetarian or no_pork";
  if (c.appliances !== undefined) {
    if (!Array.isArray(c.appliances) || c.appliances.some((a) => !APPLIANCES.includes(a))) {
      return "appliances must be a list of known appliances";
    }
  }
  if (c.tools !== undefined && (!Array.isArray(c.tools) || c.tools.some((x) => !KITCHEN_TOOLS.includes(x)))) {
    return "tools must be a list of known kitchen tools";
  }
  if (c.cook_style !== undefined && !COOK_STYLES.includes(c.cook_style)) return "cook_style must be easy, one_pot, soup or batch";
  if (c.ready_made !== undefined && typeof c.ready_made !== "boolean") return "ready_made must be true or false";
  return null;
}

/** Meal slots for the whole plan, in day order. */
export function planSlots(days: number, mealsPerDay: MealsPerDay): { day: number; slot: number; meal_type: MealType }[] {
  const types = SLOT_TYPES[mealsPerDay];
  const out: { day: number; slot: number; meal_type: MealType }[] = [];
  for (let day = 0; day < days; day++) types.forEach((meal_type, slot) => out.push({ day, slot, meal_type }));
  return out;
}

const OVER_BUDGET_WEIGHT = 100; // per baht over budget
const REPEAT_WEIGHT = 5; // per repeated recipe in the plan
const ADJACENT_REPEAT_WEIGHT = 15; // same recipe in consecutive slots of the same type
const VEGETABLE_ONLY_WEIGHT = 25; // per vegetable-only meal, only when the user asked for more protein
const STYLE_WEIGHT = 25; // per meal short of the wanted cooking style
/** Per counted item at home that the plan leaves unused. Half used counts half. Never worth going over budget. */
const PANTRY_WEIGHT = 20;
/** How much of the plan should follow a style. "Soup" means mostly soup, not only soup. */
const STYLE_SHARE = { easy: 1, one_pot: 1, soup: 0.7 } as const;
/** A few matching dishes must not fill a whole week: each one counts at most this often. */
const STYLE_REPEATS = 2;

/**
 * Plan search: seeded simulated annealing over one recipe per slot.
 * The budget is checked on the pack-rounded shopping list, never on a per-gram estimate.
 */
export function generatePlan(recipes: readonly Recipe[], prices: PriceBook, req: PlanRequest): PlanResult {
  const invalid = validateRequest(req);
  if (invalid) return { status: "invalid_request", reason: invalid };

  const filtered = applyConstraints(recipes, req.constraints);
  if (!filtered.ok) return { status: "unresolved_allergen", unresolved: filtered.unresolved };

  const slots = planSlots(req.days, req.meals_per_day);
  const priced = filtered.recipes.filter((r) => isPriced(r, prices));

  // Locked meals must still pass every limit (a locked meal never overrides an allergy).
  const lockedAt = new Map<number, Recipe>();
  for (const lock of req.locked ?? []) {
    const index = slots.findIndex((s) => s.day === lock.day && s.slot === lock.slot);
    const recipe = priced.find((r) => r.id === lock.recipe_id);
    if (index < 0) return { status: "invalid_request", reason: "locked meal is outside the plan" };
    if (!recipe || recipe.meal_type !== (slots[index] as { meal_type: MealType }).meal_type) {
      return { status: "invalid_request", reason: "locked recipe is not allowed for that meal" };
    }
    lockedAt.set(index, recipe);
  }
  const excluded = new Set(req.exclude_recipe_ids ?? []);
  const pools = new Map<MealType, Recipe[]>();
  const readyPool = priced.filter((r) => r.ready_made && r.meal_type === "main" && !excluded.has(r.id));
  for (const type of new Set(slots.map((s) => s.meal_type))) {
    const cooked = priced.filter((r) => r.meal_type === type && !r.ready_made && !excluded.has(r.id));
    const pool = cooked.length === 0 && type === "main" ? readyPool : cooked;
    if (pool.length === 0) return { status: "no_recipes", meal_type: type };
    pools.set(type, pool);
  }

  const budget = toSatang(req.budget_thb);
  const portions = portionsFor(req);
  const preferProtein = req.constraints?.prefer_protein === true;
  const rng = createRng(req.seed);

  // One unit = one cooking. Normally that is one meal; a big pot covers the same meal on several days.
  const style = req.constraints?.cook_style;
  const units: { at: number[]; pool: Recipe[] }[] = [];
  const keeping = style === "batch" ? (pools.get("main") as Recipe[]).filter((r) => matchesStyle(r, "batch")) : [];
  const rounds = batchRounds(req.days);
  const roundUnit = new Map<string, { at: number[]; pool: Recipe[] }>();
  // Frozen meals get their own places: the last main meal of every round, so a big pot is never split.
  const readyAt = new Set<number>();
  if (readyPool.length > 0) {
    for (let day = 0; day < req.days; day++) {
      if (rounds[day] === rounds[day + 1]) continue;
      const last = slots.findLastIndex((s) => s.day === day && s.meal_type === "main");
      if (!lockedAt.has(last)) readyAt.add(last);
    }
  }
  slots.forEach((s, i) => {
    const locked = lockedAt.get(i);
    const batch = !locked && !readyAt.has(i) && keeping.length > 0 && s.meal_type === "main";
    const key = `${rounds[s.day]}/${s.slot}`;
    const open = batch ? roundUnit.get(key) : undefined;
    if (open) {
      open.at.push(i);
      return;
    }
    const unit = { at: [i], pool: locked ? [locked] : readyAt.has(i) ? readyPool : batch ? keeping : (pools.get(s.meal_type) as Recipe[]) };
    units.push(unit);
    if (batch) roundUnit.set(key, unit);
  });
  // A kept meal decides what the rest of its big pot is.
  for (const [i, recipe] of lockedAt) {
    const s = slots[i] as { day: number; slot: number };
    const unit = roundUnit.get(`${rounds[s.day]}/${s.slot}`);
    if (unit && keeping.includes(recipe)) unit.pool = [recipe];
  }
  // The neighbours of a unit, for "not the same dish twice in a row". A snack in between does not
  // separate lunch from dinner, and a snack is compared with the snack before it.
  const isSnack = (u: number): boolean => slots[(units[u] as { at: number[] }).at[0] as number]?.meal_type === "snack";
  const before = units.map((_, u) => {
    let p = u - 1;
    while (p >= 0 && isSnack(p) !== isSnack(u)) p--;
    return p;
  });
  const after = new Array<number>(units.length).fill(-1);
  before.forEach((p, u) => {
    if (p >= 0) after[p] = u;
  });
  const poolOf = (u: number): Recipe[] => (units[u] as { pool: Recipe[] }).pool;

  const follows = (r: Recipe): boolean => style !== undefined && matchesStyle(r, style);
  let styleTarget = 0;
  if (style !== undefined && style !== "batch") {
    for (const [type, pool] of pools) {
      const wanted = Math.ceil(slots.filter((s, i) => s.meal_type === type && !readyAt.has(i)).length * STYLE_SHARE[style]);
      styleTarget += Math.min(wanted, STYLE_REPEATS * pool.filter(follows).length);
    }
  }

  // Incremental cost model. Grams are integer milligrams, so adding and removing never drifts.
  // A swap touches only the items of two recipes, not the whole plan.
  const itemIndex = new Map<string, number>();
  const packMg: number[] = [];
  const priceSat: number[] = [];
  const home = pantryGrams(req.pantry);
  const homeMg: number[] = [];
  const compact = new Map<string, { k: number; mg: number }[]>();
  for (const pool of [...pools.values(), readyPool, [...lockedAt.values()]]) {
    for (const r of pool) {
      if (compact.has(r.id)) continue;
      compact.set(
        r.id,
        [...r.ingredients, ...r.serve_with].map((i) => {
          let k = itemIndex.get(i.item_id);
          if (k === undefined) {
            k = itemIndex.size;
            itemIndex.set(i.item_id, k);
            const p = prices[i.item_id] as { pack_grams: number; price_thb: number };
            packMg.push(Math.round(p.pack_grams * 1000));
            priceSat.push(toSatang(p.price_thb));
            homeMg.push(Math.round((home.get(i.item_id) ?? 0) * 1000));
          }
          return { k, mg: Math.round(i.grams * portions * 1000) };
        }),
      );
    }
  }
  const mgNeeded = new Array<number>(itemIndex.size).fill(0);
  const itemCost = new Array<number>(itemIndex.size).fill(0);
  let cost = 0;
  // Only counted food can go to waste. "Enough" (rice, fish sauce) is never something to use up.
  const counted = homeMg.flatMap((mg, k) => (mg > 0 && mg < Infinity ? [k] : []));
  const unused = (): number => {
    let sum = 0;
    for (const k of counted) sum += Math.max(0, 1 - (mgNeeded[k] as number) / (homeMg[k] as number));
    return sum;
  };
  const addRecipe = (r: Recipe, sign: number): void => {
    for (const { k, mg } of compact.get(r.id) as { k: number; mg: number }[]) {
      mgNeeded[k] = (mgNeeded[k] as number) + sign * mg;
      const next = Math.ceil(Math.max(0, (mgNeeded[k] as number) - (homeMg[k] as number)) / (packMg[k] as number)) * (priceSat[k] as number);
      cost += next - (itemCost[k] as number);
      itemCost[k] = next;
    }
  };

  const RESTARTS = 4;
  // Only when the normal search ends over budget: longer rounds that may buy a dearer dish first
  // to share a pack later. A big recipe list hides the cheap combinations from the normal search.
  const SAVING_RESTARTS = 2;
  const ITERATIONS = 2500 + 250 * units.length;
  let best: { state: Recipe[]; cost: number; energy: number } | null = null;

  for (let restart = 0; restart < RESTARTS + SAVING_RESTARTS; restart++) {
    const saving = restart >= RESTARTS;
    if (saving && best && best.cost <= budget) break;
    const iterations = saving ? 3 * ITERATIONS : ITERATIONS;
    mgNeeded.fill(0);
    itemCost.fill(0);
    cost = 0;
    const state = units.map((_, i) => {
      const pool = poolOf(i);
      return pool[randInt(rng, pool.length)] as Recipe;
    });
    // counts of each recipe and of equal neighbours, kept up to date on every swap
    const counts = new Map<string, number>();
    const times = (i: number): number => (units[i] as { at: number[] }).at.length;
    state.forEach((r, i) => {
      addRecipe(r, times(i));
      counts.set(r.id, (counts.get(r.id) ?? 0) + 1);
    });
    let styled = state.filter(follows).length;
    let vegOnly = state.filter(isVegetableOnly).length;
    let adjacent = 0;
    for (let i = 1; i < state.length; i++) if (state[before[i] as number]?.id === (state[i] as Recipe).id) adjacent++;

    const energy = (): number => {
      const repeats = state.length - counts.size;
      const over = Math.max(0, cost - budget) / 100;
      const proteinPenalty = preferProtein ? vegOnly * VEGETABLE_ONLY_WEIGHT : 0;
      return over * OVER_BUDGET_WEIGHT + repeats * REPEAT_WEIGHT + adjacent * ADJACENT_REPEAT_WEIGHT + proteinPenalty + Math.max(0, styleTarget - styled) * STYLE_WEIGHT + unused() * PANTRY_WEIGHT;
    };
    const neighbours = (i: number, id: string): number =>
      (state[before[i] as number]?.id === id ? 1 : 0) + (state[after[i] as number]?.id === id ? 1 : 0);
    const swap = (i: number, to: Recipe): void => {
      const from = state[i] as Recipe;
      adjacent += neighbours(i, to.id) - neighbours(i, from.id);
      vegOnly += (isVegetableOnly(to) ? 1 : 0) - (isVegetableOnly(from) ? 1 : 0);
      styled += (follows(to) ? 1 : 0) - (follows(from) ? 1 : 0);
      addRecipe(from, -times(i));
      addRecipe(to, times(i));
      const left = (counts.get(from.id) as number) - 1;
      if (left === 0) counts.delete(from.id);
      else counts.set(from.id, left);
      counts.set(to.id, (counts.get(to.id) ?? 0) + 1);
      state[i] = to;
    };

    let current = energy();
    if (!best || current < best.energy) best = { state: state.slice(), cost, energy: current };

    for (let it = 0; it < iterations; it++) {
      const left = 1 - it / iterations;
      const temp = (saving ? 15 * OVER_BUDGET_WEIGHT * left * left : 20 * left) + 0.05;
      const i = randInt(rng, units.length);
      const pool = poolOf(i);
      // Cooking a planned dish again is the surest way to finish a pack.
      const again = saving && rng() < 0.5 ? randInt(rng, units.length) : i;
      const candidate = (again !== i && poolOf(again) === pool ? state[again] : pool[randInt(rng, pool.length)]) as Recipe;
      const previous = state[i] as Recipe;
      if (candidate.id === previous.id) continue;
      swap(i, candidate);
      const next = energy();
      const dE = next - current;
      if (dE <= 0 || rng() < Math.exp(-dE / temp)) {
        current = next;
        if (current < best.energy) best = { state: state.slice(), cost, energy: current };
      } else {
        swap(i, previous); // rejected: undo
      }
    }
  }

  const chosen = best as { state: Recipe[]; cost: number; energy: number };
  const recipeAt: string[] = [];
  units.forEach((u, i) => u.at.forEach((slot) => (recipeAt[slot] = (chosen.state[i] as Recipe).id)));
  const meals: PlannedMeal[] = slots.map((s, i) => ({ ...s, recipe_id: recipeAt[i] as string }));
  const byId = new Map(chosen.state.map((r) => [r.id, r]));
  const shopping = buildShoppingList(meals, byId, portions, prices, req.pantry);

  const report: { style?: StyleReport } = style ? { style: { id: style, matched: meals.filter((m) => matchesStyle({ id: m.recipe_id }, style)).length } } : {};

  if (toSatang(shopping.total_thb) > budget) {
    return {
      status: "insufficient_budget",
      cheapest_found_thb: shopping.total_thb,
      shortfall_thb: toThb(toSatang(shopping.total_thb) - budget),
      meals,
      shopping,
      filter: filtered.report,
      ...report,
    };
  }
  return {
    status: "ok",
    meals,
    shopping,
    total_thb: shopping.total_thb,
    budget_left_thb: toThb(budget - toSatang(shopping.total_thb)),
    filter: filtered.report,
    ...report,
  };
}
