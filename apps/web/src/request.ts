import { DORM_KIT } from "@muepordee/engine";
import type { DietStyle, PlanConstraints, PlanRequest } from "@muepordee/schema";

export interface FormValues {
  budget: string;
  people: string;
  days: string;
  meals: string;
  allergies: string;
  dislikes: string;
  kit: "dorm" | "full";
  diet: DietStyle;
}

export type FormErrors = Partial<Record<"budget" | "people" | "days", true>>;

export const DEFAULT_FORM: FormValues = { budget: "700", people: "1", days: "7", meals: "2", allergies: "", dislikes: "", kit: "dorm", diet: "any" };

const split = (s: string): string[] =>
  s.split(/[,،、\n]/).map((x) => x.trim()).filter((x) => x !== "");

function int(s: string): number {
  return /^\s*\d+\s*$/.test(s) ? Number(s) : NaN;
}

/** Turns what the user typed into a plan request, or says which fields are wrong. */
export function buildRequest(
  v: FormValues,
  seed = 1,
): { ok: true; request: PlanRequest } | { ok: false; errors: FormErrors } {
  const errors: FormErrors = {};
  const budget = Number(v.budget.trim());
  const people = int(v.people);
  const days = int(v.days);
  if (v.budget.trim() === "" || !Number.isFinite(budget) || budget <= 0) errors.budget = true;
  if (!(people >= 1 && people <= 20)) errors.people = true;
  if (!(days >= 1 && days <= 14)) errors.days = true;
  if (errors.budget || errors.people || errors.days) return { ok: false, errors };
  const meals = Number(v.meals);
  const constraints: PlanConstraints = {
    allergies: split(v.allergies),
    dislikes: split(v.dislikes),
    diet: v.diet === "vegetarian" || v.diet === "no_pork" ? v.diet : "any",
    ...(v.kit === "full" ? {} : { appliances: [...DORM_KIT] }),
  };
  return {
    ok: true,
    request: {
      budget_thb: budget,
      people,
      days,
      meals_per_day: meals === 1 || meals === 3 ? meals : 2,
      seed,
      constraints,
    },
  };
}
