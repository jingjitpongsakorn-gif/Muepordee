import { describe, expect, it } from "vitest";
import type { PlanRequest } from "@muepordee/schema";
import { generatePlan, validateRequest } from "./plan.ts";
import { portionsFor } from "./portions.ts";
import { gramsNeeded } from "./shopping.ts";
import { loadRecipes, samplePriceBook } from "./test-fixtures.ts";

const recipes = loadRecipes();
const prices = samplePriceBook(recipes);
const base: PlanRequest = { budget_thb: 5000, people: 4, days: 3, meals_per_day: 2, seed: 2 };

describe("portionsFor", () => {
  it("counts a child as half an adult portion", () => {
    expect(portionsFor({ people: 2 })).toBe(2);
    expect(portionsFor({ people: 4, children: 2 })).toBe(3);
    expect(portionsFor({ people: 2, children: 1 })).toBe(1.5);
  });
});

describe("plans with children", () => {
  it("needs at least one adult and a whole number of children", () => {
    expect(validateRequest({ ...base, children: 0 })).toBeNull();
    expect(validateRequest({ ...base, children: 3 })).toBeNull();
    for (const children of [-1, 1.5, 4, 5, NaN]) expect(validateRequest({ ...base, children }), String(children)).toMatch(/children/);
  });
  it("buys food for the portions, not for the head count", () => {
    const r = generatePlan(recipes, prices, { ...base, children: 2 });
    if (r.status !== "ok") throw new Error("plan should be ok");
    const byId = new Map(recipes.map((x) => [x.id, x]));
    const needed = gramsNeeded(r.meals.map((m) => byId.get(m.recipe_id)!), 3);
    for (const l of r.shopping.lines) expect(l.grams_needed).toBeCloseTo(needed.get(l.item_id)!.grams, 2);
  });
  it("gives the same plan as before when there are no children", () => {
    expect(generatePlan(recipes, prices, { ...base, children: 0 })).toEqual(generatePlan(recipes, prices, base));
  });
});
