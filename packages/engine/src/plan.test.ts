import { describe, expect, it } from "vitest";
import type { PlanRequest } from "@muepordee/schema";
import { generatePlan, planSlots, validateRequest } from "./plan.ts";
import { buildShoppingList } from "./shopping.ts";
import { loadRecipes, samplePriceBook } from "./test-fixtures.ts";

const recipes = loadRecipes();
const prices = samplePriceBook(recipes); // SAMPLE prices, tests only
const byId = new Map(recipes.map((r) => [r.id, r]));
const req = (over: Partial<PlanRequest> = {}): PlanRequest => ({
  budget_thb: 2000,
  people: 2,
  days: 3,
  meals_per_day: 2,
  seed: 1,
  ...over,
});

describe("planSlots", () => {
  it("makes days x meals slots with breakfast first when 3 meals", () => {
    const s = planSlots(2, 3);
    expect(s).toHaveLength(6);
    expect(s.slice(0, 3).map((x) => x.meal_type)).toEqual(["breakfast", "main", "main"]);
    expect(planSlots(4, 1).every((x) => x.meal_type === "main")).toBe(true);
  });
});

describe("validateRequest", () => {
  it("rejects bad inputs", () => {
    expect(validateRequest(req({ budget_thb: 0 }))).toMatch(/budget/);
    expect(validateRequest(req({ budget_thb: Number.NaN }))).toMatch(/budget/);
    expect(validateRequest(req({ people: 0 }))).toMatch(/people/);
    expect(validateRequest(req({ people: 1.5 }))).toMatch(/people/);
    expect(validateRequest(req({ days: 15 }))).toMatch(/days/);
    for (const n of [0, 6, 2.5]) expect(validateRequest(req({ meals_per_day: n as 3 }))).toMatch(/meals_per_day/);
    for (const n of [1, 2, 3, 4, 5] as const) expect(validateRequest(req({ meals_per_day: n }))).toBeNull();
    expect(validateRequest(req())).toBeNull();
  });
  it("generatePlan returns invalid_request instead of throwing", () => {
    expect(generatePlan(recipes, prices, req({ days: 0 })).status).toBe("invalid_request");
  });
});

describe("generatePlan with a generous budget", () => {
  const r = req({ days: 7, meals_per_day: 3, budget_thb: 5000 });
  const result = generatePlan(recipes, prices, r);

  it("returns ok with one meal per slot and the right meal types", () => {
    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.meals).toHaveLength(21);
    result.meals.forEach((m, i) => {
      expect(byId.get(m.recipe_id)?.meal_type).toBe(m.meal_type);
      expect(m.day).toBe(Math.floor(i / 3));
    });
  });

  it("total is the pack-rounded shopping total and is within budget", () => {
    if (result.status !== "ok") throw new Error("expected ok");
    const again = buildShoppingList(result.meals, byId, r.people, prices);
    expect(result.total_thb).toBe(again.total_thb);
    expect(result.total_thb).toBe(result.shopping.lines.reduce((s, l) => s + l.cost_thb, 0));
    expect(result.total_thb).toBeLessThanOrEqual(r.budget_thb);
    expect(result.budget_left_thb).toBeCloseTo(r.budget_thb - result.total_thb, 2);
  });
});

describe("determinism", () => {
  it("same seed and inputs give the same plan", () => {
    expect(generatePlan(recipes, prices, req({ seed: 42 }))).toEqual(generatePlan(recipes, prices, req({ seed: 42 })));
  });
  it("different seeds explore different plans", () => {
    const plans = [1, 2, 3, 4, 5].map((seed) => {
      const res = generatePlan(recipes, prices, req({ seed, days: 4, budget_thb: 5000 }));
      if (res.status !== "ok") throw new Error("expected ok");
      return JSON.stringify(res.meals);
    });
    expect(new Set(plans).size).toBeGreaterThan(1);
  });
});

describe("budget guarantee (property)", () => {
  it("never reports ok above budget, across many seeds and budgets", () => {
    for (let seed = 1; seed <= 12; seed++) {
      for (const budget_thb of [60, 150, 400, 1200]) {
        const r = req({ seed, budget_thb, days: 3, meals_per_day: 2 });
        const res = generatePlan(recipes, prices, r);
        if (res.status === "ok") {
          expect(res.total_thb).toBeLessThanOrEqual(budget_thb);
        } else {
          expect(res.status).toBe("insufficient_budget");
          if (res.status === "insufficient_budget") {
            expect(res.cheapest_found_thb).toBeGreaterThan(budget_thb);
            expect(res.shortfall_thb).toBeCloseTo(res.cheapest_found_thb - budget_thb, 2);
          }
        }
      }
    }
  }, 60_000);

  it("a budget of 1 baht is reported as insufficient, with the shortfall", () => {
    const res = generatePlan(recipes, prices, req({ budget_thb: 1 }));
    expect(res.status).toBe("insufficient_budget");
    if (res.status === "insufficient_budget") expect(res.shortfall_thb).toBeGreaterThan(0);
  });

  it("a plan found as cheapest-feasible still passes when the budget is set to its cost", () => {
    const low = generatePlan(recipes, prices, req({ budget_thb: 1 }));
    if (low.status !== "insufficient_budget") throw new Error("expected insufficient");
    const ok = generatePlan(recipes, prices, req({ budget_thb: low.cheapest_found_thb + 1 }));
    expect(ok.status).toBe("ok");
  });
});

describe("recipe pool rules", () => {
  it("never uses a recipe that has an unpriced ingredient", () => {
    const victim = recipes[0]!;
    const partial = { ...prices };
    delete partial[victim.ingredients[0]!.item_id];
    const res = generatePlan(recipes, partial, req({ days: 5, meals_per_day: 3, budget_thb: 9999 }));
    expect(res.status).toBe("ok");
    if (res.status === "ok") expect(res.meals.some((m) => m.recipe_id === victim.id)).toBe(false);
  });

  it("reports no_recipes when a slot type has nothing to pick from", () => {
    const mainsOnly = recipes.filter((r) => r.meal_type === "main");
    const res = generatePlan(mainsOnly, prices, req({ meals_per_day: 3 }));
    expect(res).toEqual({ status: "no_recipes", meal_type: "breakfast" });
  });

  it("avoids back-to-back repeats when there are plenty of recipes", () => {
    const res = generatePlan(recipes, prices, req({ days: 7, meals_per_day: 1, budget_thb: 9999 }));
    if (res.status !== "ok") throw new Error("expected ok");
    for (let i = 1; i < res.meals.length; i++) expect(res.meals[i]!.recipe_id).not.toBe(res.meals[i - 1]!.recipe_id);
  });
});

describe("four and five meals a day", () => {
  const typeOf = new Map(recipes.map((r) => [r.id, r.meal_type]));
  it("adds snacks between the main meals, in the order they are eaten", () => {
    const day = (n: 4 | 5) => {
      const res = generatePlan(recipes, prices, req({ days: 7, meals_per_day: n, budget_thb: 9999 }));
      if (res.status !== "ok") throw new Error(res.status);
      expect(res.meals).toHaveLength(7 * n);
      for (const m of res.meals) expect(typeOf.get(m.recipe_id)).toBe(m.meal_type);
      return res.meals.filter((m) => m.day === 3).sort((a, b) => a.slot - b.slot).map((m) => m.meal_type);
    };
    expect(day(4)).toEqual(["breakfast", "main", "snack", "main"]);
    expect(day(5)).toEqual(["breakfast", "snack", "main", "snack", "main"]);
  });
  it("does not serve the same dish at lunch and dinner, or the same snack twice in a row", () => {
    for (let seed = 0; seed < 15; seed++) {
      const res = generatePlan(recipes, prices, req({ seed, days: 7, meals_per_day: 5, budget_thb: 9999 }));
      if (res.status !== "ok") throw new Error(res.status);
      const snacks = res.meals.filter((m) => m.meal_type === "snack");
      const mains = res.meals.filter((m) => m.meal_type === "main");
      for (const list of [snacks, mains]) list.slice(1).forEach((m, i) => expect(m.recipe_id).not.toBe(list[i]?.recipe_id));
    }
  });
  it("counts the snacks in the budget", () => {
    for (let seed = 0; seed < 15; seed++) {
      const res = generatePlan(recipes, prices, req({ seed, days: 5, meals_per_day: 5, budget_thb: 900 }));
      if (res.status === "ok") expect(res.shopping.total_thb).toBeLessThanOrEqual(900);
      else if (res.status === "insufficient_budget") expect(res.shortfall_thb).toBeGreaterThan(0);
      else throw new Error(res.status);
    }
  });
  it("keeps allergens out of the snacks too", () => {
    const res = generatePlan(recipes, prices, req({ days: 14, meals_per_day: 5, budget_thb: 9999, constraints: { allergies: ["soy", "egg"] } }));
    if (res.status !== "ok") throw new Error(res.status);
    for (const m of res.meals.filter((x) => x.meal_type === "snack")) {
      expect(["s_egg", "s_soy", "s_tofu", "s_tunacuc", "s_oatsoy", "s_nc_bananabread"]).not.toContain(m.recipe_id);
    }
  });
});
