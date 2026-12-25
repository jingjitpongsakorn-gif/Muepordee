import { COOK_STYLES, KITCHEN_TOOLS, portionsFor, resolveAllergies } from "@muepordee/engine";
import type { CookStyle, DietStyle, KitchenTool, MealsPerDay, PlanConstraints, PlanRequest, Recipe } from "@muepordee/schema";
import { readPantry } from "./pantry.ts";

export interface FormValues {
  budget: string;
  adults: string;
  children: string;
  days: string;
  meals: string;
  allergies: string;
  dislikes: string;
  /** Kitchen tools the user has, comma separated. Empty means nothing that heats. */
  kit: string;
  style: CookStyle | "any";
  diet: DietStyle;
  /** "yes" = also plan frozen ready meals. */
  ready: string;
  /** The store noted on the shopping list ("" = none). It never changes the plan. */
  store: string;
  /** Food already at home, as "egg:200,salt:*" (see pantry.ts). */
  pantry: string;
}

export type FormErrors = Partial<Record<"budget" | "people" | "days", true>>;

/** Quick answers on the kitchen page. */
export const KIT_PRESETS = {
  dorm: "rice_cooker,microwave",
  /** One electric pan on top of the usual small machines opens up nearly every dish. */
  noStove: "rice_cooker,microwave,kettle,electric_pan",
  full: "pan,pot,rice_cooker,microwave,kettle",
} as const;

/** How the tools are grouped on the kitchen page. The names of the groups are in the copy, in this order. */
export const KIT_GROUPS: readonly (readonly KitchenTool[])[] = [
  ["pan", "pot"],
  ["rice_cooker", "electric_pan", "electric_pot", "multi_cooker", "slow_cooker", "kettle"],
  ["microwave", "steamer", "air_fryer", "oven", "grill"],
];

export const kitTools = (kit: string): KitchenTool[] => KITCHEN_TOOLS.filter((x) => kit.split(",").includes(x));

/** Adds or removes one tool. The order is always the same, so two equal kitchens are equal text. */
export function toggleTool(kit: string, tool: KitchenTool): string {
  const has = kitTools(kit);
  return KITCHEN_TOOLS.filter((x) => (x === tool ? !has.includes(x) : has.includes(x))).join(",");
}

/** The cooking style that counts. A big pot for several days means nothing in a plan for one day. */
export function styleOf(v: Pick<FormValues, "style" | "days">): CookStyle | "any" {
  const style = COOK_STYLES.find((s) => s === v.style) ?? "any";
  return style === "batch" && Number(v.days) < 2 ? "any" : style;
}

export const MEAL_COUNTS: readonly MealsPerDay[] = [1, 2, 3, 4, 5];

export const mealsOf = (v: Pick<FormValues, "meals">): MealsPerDay => MEAL_COUNTS.find((n) => String(n) === v.meals) ?? 2;

export const DEFAULT_FORM: FormValues = {
  budget: "700",
  adults: "1",
  children: "0",
  days: "7",
  meals: "2",
  allergies: "",
  dislikes: "",
  kit: KIT_PRESETS.dorm,
  style: "any",
  diet: "any",
  ready: "no",
  store: "",
  pantry: "",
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
  const style = styleOf(v);
  const pantry = readPantry(v.pantry);
  const constraints: PlanConstraints = {
    allergies: splitTerms(v.allergies),
    dislikes: splitTerms(v.dislikes),
    diet: v.diet === "vegetarian" || v.diet === "no_pork" ? v.diet : "any",
    tools: kitTools(v.kit),
    ...(style === "any" ? {} : { cook_style: style }),
    ...(v.ready === "yes" ? { ready_made: true } : {}),
  };
  return {
    ok: true,
    request: {
      budget_thb: budget,
      people: adults + children,
      ...(children > 0 ? { children } : {}),
      days,
      meals_per_day: mealsOf(v),
      seed,
      constraints,
      ...(pantry.length > 0 ? { pantry } : {}),
    },
  };
}

/**
 * Starting budget: 100 baht per adult portion per day, and a tenth more for each daily snack
 * (the fourth and fifth meal). A starting point to edit, not a price claim.
 */
export function suggestBudget(v: Pick<FormValues, "adults" | "children" | "days" | "meals">, perDay = 100): number {
  const adults = int(v.adults);
  const children = int(v.children);
  const days = int(v.days);
  if (!(adults >= 1) || !(children >= 0) || !(days >= 1)) return 700;
  return Math.max(50, Math.round((portionsFor({ people: adults + children, children }) * days * perDay * (1 + Math.max(0, mealsOf(v) - 3) / 10)) / 50) * 50);
}

/** Changes the form. The budget follows people, days and meals until the user sets their own number. */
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
