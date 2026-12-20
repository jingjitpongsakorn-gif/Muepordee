import type { MealType, PlanRequest, PlannedMeal, PriceBook, Recipe, ShoppingList } from "@muepordee/schema";
import type { UnresolvedAllergen } from "./allergens.ts";
import { applyConstraints, type FilterReport } from "./constraints.ts";
import { toSatang, toThb } from "./money.ts";
import { createRng, randInt } from "./rng.ts";
import { buildShoppingList, gramsNeeded, isPriced, packedCostSatang } from "./shopping.ts";

export type PlanResult =
  | {
      status: "ok";
      meals: PlannedMeal[];
      shopping: ShoppingList;
      total_thb: number;
      budget_left_thb: number;
      /** How many recipes each personal limit removed (for "why so few choices"). */
      filter: FilterReport;
    }
  | {
      /** Budget too low. Never shown as a pass: this is the cheapest plan the search found. */
      status: "insufficient_budget";
      cheapest_found_thb: number;
      shortfall_thb: number;
      meals: PlannedMeal[];
      shopping: ShoppingList;
      filter: FilterReport;
    }
  | { status: "invalid_request"; reason: string }
  /** An allergy the engine cannot resolve. No plan is made: it never guesses about allergies. */
  | { status: "unresolved_allergen"; unresolved: UnresolvedAllergen[] }
  | { status: "no_recipes"; meal_type: MealType };

const SLOT_TYPES: Record<1 | 2 | 3, MealType[]> = {
  1: ["main"],
  2: ["main", "main"],
  3: ["breakfast", "main", "main"],
};

export function validateRequest(req: PlanRequest): string | null {
  if (!Number.isFinite(req.budget_thb) || req.budget_thb <= 0) return "budget_thb must be a positive number";
  if (!Number.isInteger(req.people) || req.people < 1 || req.people > 20) return "people must be an integer from 1 to 20";
  if (!Number.isInteger(req.days) || req.days < 1 || req.days > 14) return "days must be an integer from 1 to 14";
  if (![1, 2, 3].includes(req.meals_per_day)) return "meals_per_day must be 1, 2 or 3";
  if (!Number.isInteger(req.seed)) return "seed must be an integer";
  return validateConstraints(req.constraints);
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
  if (c.diet !== undefined && !DIETS.includes(c.diet)) return "diet must be any, vegetarian or no_pork";
  if (c.appliances !== undefined) {
    if (!Array.isArray(c.appliances) || c.appliances.some((a) => !APPLIANCES.includes(a))) {
      return "appliances must be a list of known appliances";
    }
  }
  return null;
}

/** Meal slots for the whole plan, in day order. */
export function planSlots(days: number, mealsPerDay: 1 | 2 | 3): { day: number; slot: number; meal_type: MealType }[] {
  const types = SLOT_TYPES[mealsPerDay];
  const out: { day: number; slot: number; meal_type: MealType }[] = [];
  for (let day = 0; day < days; day++) types.forEach((meal_type, slot) => out.push({ day, slot, meal_type }));
  return out;
}

const OVER_BUDGET_WEIGHT = 100; // per baht over budget
const REPEAT_WEIGHT = 5; // per repeated recipe in the plan
const ADJACENT_REPEAT_WEIGHT = 15; // same recipe in consecutive slots of the same type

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
  const pools = new Map<MealType, Recipe[]>();
  for (const type of new Set(slots.map((s) => s.meal_type))) {
    const pool = priced.filter((r) => r.meal_type === type);
    if (pool.length === 0) return { status: "no_recipes", meal_type: type };
    pools.set(type, pool);
  }

  const budget = toSatang(req.budget_thb);
  const rng = createRng(req.seed);
  const poolOf = (i: number): Recipe[] => pools.get((slots[i] as { meal_type: MealType }).meal_type) as Recipe[];

  const costOf = (state: Recipe[]): number => packedCostSatang(gramsNeeded(state, req.people), prices);
  const energyOf = (state: Recipe[], cost: number): number => {
    const over = Math.max(0, cost - budget) / 100;
    const counts = new Map<string, number>();
    let repeats = 0;
    for (const r of state) {
      const n = counts.get(r.id) ?? 0;
      if (n > 0) repeats++;
      counts.set(r.id, n + 1);
    }
    let adjacent = 0;
    for (let i = 1; i < state.length; i++) {
      if ((state[i] as Recipe).id === (state[i - 1] as Recipe).id) adjacent++;
    }
    return over * OVER_BUDGET_WEIGHT + repeats * REPEAT_WEIGHT + adjacent * ADJACENT_REPEAT_WEIGHT;
  };

  const RESTARTS = 4;
  const ITERATIONS = 2500 + 250 * slots.length;
  let best: { state: Recipe[]; cost: number; energy: number } | null = null;

  for (let restart = 0; restart < RESTARTS; restart++) {
    let state = slots.map((_, i) => {
      const pool = poolOf(i);
      return pool[randInt(rng, pool.length)] as Recipe;
    });
    let cost = costOf(state);
    let energy = energyOf(state, cost);
    if (!best || energy < best.energy) best = { state, cost, energy };

    for (let it = 0; it < ITERATIONS; it++) {
      const temp = 20 * (1 - it / ITERATIONS) + 0.05;
      const i = randInt(rng, slots.length);
      const pool = poolOf(i);
      const candidate = pool[randInt(rng, pool.length)] as Recipe;
      if (candidate.id === (state[i] as Recipe).id) continue;
      const next = state.slice();
      next[i] = candidate;
      const nextCost = costOf(next);
      const nextEnergy = energyOf(next, nextCost);
      const dE = nextEnergy - energy;
      if (dE <= 0 || rng() < Math.exp(-dE / temp)) {
        state = next;
        cost = nextCost;
        energy = nextEnergy;
        if (energy < best.energy) best = { state, cost, energy };
      }
    }
  }

  const chosen = best as { state: Recipe[]; cost: number; energy: number };
  const meals: PlannedMeal[] = slots.map((s, i) => ({ ...s, recipe_id: (chosen.state[i] as Recipe).id }));
  const byId = new Map(chosen.state.map((r) => [r.id, r]));
  const shopping = buildShoppingList(meals, byId, req.people, prices);

  if (toSatang(shopping.total_thb) > budget) {
    return {
      status: "insufficient_budget",
      cheapest_found_thb: shopping.total_thb,
      shortfall_thb: toThb(toSatang(shopping.total_thb) - budget),
      meals,
      shopping,
      filter: filtered.report,
    };
  }
  return {
    status: "ok",
    meals,
    shopping,
    total_thb: shopping.total_thb,
    budget_left_thb: toThb(budget - toSatang(shopping.total_thb)),
    filter: filtered.report,
  };
}
