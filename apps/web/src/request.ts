import { DORM_KIT, portionsFor, resolveAllergies } from "@muepordee/engine";
import type { DietStyle, PlanConstraints, PlanRequest, Recipe } from "@muepordee/schema";

export interface FormValues {
  budget: string;
  adults: string;
  children: string;
  days: string;
  meals: string;
  allergies: string;
  dislikes: string;
  kit: "dorm" | "full";
  diet: DietStyle;
}

export type FormErrors = Partial<Record<"budget" | "people" | "days", true>>;

export const DEFAULT_FORM: FormValues = {
  budget: "700",
  adults: "1",
  children: "0",
  days: "7",
  meals: "2",
  allergies: "",
  dislikes: "",
  kit: "dorm",
  diet: "any",
};

export const MAX_PEOPLE = 20;
export const MAX_DAYS = 14;

export const splitTerms = (s: string): string[] =>
  s.split(/[,،、\n]/).map((x) => x.trim()).filter((x) => x !== "");

function int(s: string): number {
  return /^\s*\d+\s*$/.test(s) ? Number(s) : NaN;
}

/** Turns what the user picked into a plan request, or says which fields are wrong. */
export function buildRequest(
  v: FormValues,
  seed = 1,
): { ok: true; request: PlanRequest } | { ok: false; errors: FormErrors } {
  const errors: FormErrors = {};
  const budget = Number(v.budget.trim());
  const adults = int(v.adults);
  const children = int(v.children);
  const days = int(v.days);
  if (v.budget.trim() === "" || !Number.isFinite(budget) || budget <= 0) errors.budget = true;
  if (!(adults >= 1 && children >= 0 && adults + children <= MAX_PEOPLE)) errors.people = true;
  if (!(days >= 1 && days <= MAX_DAYS)) errors.days = true;
  if (errors.budget || errors.people || errors.days) return { ok: false, errors };
  const meals = Number(v.meals);
  const constraints: PlanConstraints = {
    allergies: splitTerms(v.allergies),
    dislikes: splitTerms(v.dislikes),
    diet: v.diet === "vegetarian" || v.diet === "no_pork" ? v.diet : "any",
    ...(v.kit === "full" ? {} : { appliances: [...DORM_KIT] }),
  };
  return {
    ok: true,
    request: {
      budget_thb: budget,
      people: adults + children,
      ...(children > 0 ? { children } : {}),
      days,
      meals_per_day: meals === 1 || meals === 3 ? meals : 2,
      seed,
      constraints,
    },
  };
}

/** Starting budget: 100 baht per adult portion per day. A starting point to edit, not a price claim. */
export function suggestBudget(v: Pick<FormValues, "adults" | "children" | "days">, perDay = 100): number {
  const adults = int(v.adults);
  const children = int(v.children);
  const days = int(v.days);
  if (!(adults >= 1) || !(children >= 0) || !(days >= 1)) return 700;
  return Math.max(50, Math.round((portionsFor({ people: adults + children, children }) * days * perDay) / 50) * 50);
}

/** Changes the form. The budget follows people and days until the user sets their own number. */
export function updateForm(form: FormValues, patch: Partial<FormValues>): FormValues {
  const next = { ...form, ...patch };
  const untouched = form.budget === String(suggestBudget(form));
  return patch.budget === undefined && untouched ? { ...next, budget: String(suggestBudget(next)) } : next;
}

/** Allergy words the engine cannot check. The user is told on the allergy page, before any plan is made. */
export function unknownAllergies(text: string, recipes: readonly Recipe[]): string[] {
  const r = resolveAllergies(splitTerms(text), recipes);
  return r.ok ? [] : r.unresolved.map((u) => u.term);
}

/** Splits saved words into the ones we have a button for and the ones the user typed. */
export function splitPicks(text: string, known: readonly string[]): { picked: string[]; typed: string } {
  const terms = splitTerms(text);
  return { picked: known.filter((k) => terms.includes(k)), typed: terms.filter((x) => !known.includes(x)).join(", ") };
}

export const joinPicks = (picked: readonly string[], typed: string): string => [...new Set([...picked, ...splitTerms(typed)])].join(", ");
