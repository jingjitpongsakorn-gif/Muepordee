import type { ConstraintsPatch, PlanConstraints } from "@muepordee/schema";

export interface AppliedPatch {
  constraints: PlanConstraints;
  budget_thb: number;
  /** Dislikes that were added (not already present). For the UI diff. */
  addedDislikes: string[];
}

/**
 * Apply a chat patch (from the Worker /api/chat) to the current limits. Pure
 * and deterministic. Health data (allergies) is never read or changed here:
 * the patch only carries dislikes, budget and hints.
 *
 * `patch.boost` is intentionally not weighted yet: protein/veg scoring lands
 * with the pantry-aware work (3 Jan). Until then it is ignored safely.
 */
export function applyPatch(
  constraints: PlanConstraints,
  budget_thb: number,
  patch: ConstraintsPatch,
): AppliedPatch {
  const dislikes = [...(constraints.dislikes ?? [])];
  const addedDislikes: string[] = [];
  for (const ing of patch.excludeIngredients ?? []) {
    if (!dislikes.includes(ing)) {
      dislikes.push(ing);
      addedDislikes.push(ing);
    }
  }

  const next: PlanConstraints = { ...constraints };
  if (dislikes.length > 0) next.dislikes = dislikes;

  const delta = patch.budgetDelta ?? 0;
  const budget = Math.max(0, Math.round(budget_thb + delta));

  return { constraints: next, budget_thb: budget, addedDislikes };
}
