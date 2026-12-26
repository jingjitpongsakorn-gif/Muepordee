import type { ChatPatch, LockedMeal, PlanRequest, Recipe } from "@muepordee/schema";
import { normalizeTerm } from "./allergens.ts";
import { applyConstraints } from "./constraints.ts";

export interface PatchedRequest {
  request: PlanRequest;
  /** Locked meals that no longer fit the new limits. They were released so the plan can still be made. */
  released: LockedMeal[];
}

const MAX_DISLIKES = 30;

/**
 * Turn a chat change into a new plan request. Pure: the input request is not modified.
 *
 * Guarantees (all tested):
 * - Allergies are copied through untouched. A chat patch cannot add, remove or loosen one.
 * - Dislikes only grow (and never past the engine's list limit).
 * - The budget never drops below 1 THB; if that is too little the plan honestly says "insufficient_budget".
 * - A locked meal that breaks the new limits is released instead of failing the whole plan.
 *   Locks are only released when the limits could be resolved, so an unresolved allergy still stops the plan.
 */
export function applyChatPatch(request: PlanRequest, patch: ChatPatch, recipes: readonly Recipe[]): PatchedRequest {
  const old = request.constraints ?? {};
  const constraints = { ...old };

  if (patch.add_dislikes && patch.add_dislikes.length > 0) {
    const have = new Set((old.dislikes ?? []).map(normalizeTerm));
    const next = [...(old.dislikes ?? [])];
    for (const term of patch.add_dislikes) {
      const key = normalizeTerm(term);
      if (key !== "" && !have.has(key) && next.length < MAX_DISLIKES) {
        have.add(key);
        next.push(term);
      }
    }
    constraints.dislikes = next;
  }
  if (patch.diet !== undefined) constraints.diet = patch.diet;
  if (patch.prefer_protein !== undefined) constraints.prefer_protein = patch.prefer_protein;

  const budget =
    patch.budget_set_thb ??
    (patch.budget_delta_thb === undefined ? request.budget_thb : Math.max(1, request.budget_thb + patch.budget_delta_thb));

  const next: PlanRequest = { ...request, budget_thb: budget, constraints };

  let released: LockedMeal[] = [];
  if (request.locked && request.locked.length > 0) {
    const filtered = applyConstraints(recipes, constraints);
    if (filtered.ok) {
      const allowed = new Set(filtered.recipes.map((r) => r.id));
      released = request.locked.filter((l) => !allowed.has(l.recipe_id));
      next.locked = request.locked.filter((l) => allowed.has(l.recipe_id));
    }
  }
  return { request: next, released };
}
