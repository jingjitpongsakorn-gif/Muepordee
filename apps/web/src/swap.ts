import { generatePlan, type PlanResult } from "@muepordee/engine";
import type { PlanRequest, PriceBook, Recipe } from "@muepordee/schema";

type Planned = Extract<PlanResult, { status: "ok" | "insufficient_budget" }>;

/**
 * Swap one meal. Every other meal stays, and the old recipe is not chosen again.
 * Returns null when no other recipe fits the limits and the budget.
 */
export function swapMeal(
  recipes: readonly Recipe[],
  prices: PriceBook,
  base: PlanRequest,
  current: Planned,
  day: number,
  slot: number,
): { plan: Planned; request: PlanRequest } | null {
  const target = current.meals.find((m) => m.day === day && m.slot === slot);
  if (!target) return null;
  const request: PlanRequest = {
    ...base,
    seed: base.seed + 1,
    locked: current.meals
      .filter((m) => m !== target)
      .map((m) => ({ day: m.day, slot: m.slot, recipe_id: m.recipe_id })),
    exclude_recipe_ids: [target.recipe_id],
  };
  const plan = generatePlan(recipes, prices, request);
  if (plan.status !== "ok" && plan.status !== "insufficient_budget") return null;
  const next = plan.meals.find((m) => m.day === day && m.slot === slot);
  if (!next || next.recipe_id === target.recipe_id) return null;
  return { plan, request: { ...base, seed: request.seed } };
}
