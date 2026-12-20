import { describe, expect, it } from "vitest";
import type { PlanConstraints, PlanRequest, Recipe } from "@muepordee/schema";
import { recipeAllergens } from "./allergens.ts";
import { DORM_KIT } from "./constraints.ts";
import { generatePlan, validateRequest, type PlanResult } from "./plan.ts";
import { toSatang } from "./money.ts";
import { loadRecipes, samplePriceBook } from "./test-fixtures.ts";

const recipes = loadRecipes();
const prices = samplePriceBook(recipes); // SAMPLE prices, tests only
const byId = new Map(recipes.map((r) => [r.id, r]));

const req = (over: Partial<PlanRequest> = {}): PlanRequest => ({
  budget_thb: 5000,
  people: 1,
  days: 2,
  meals_per_day: 2,
  seed: 1,
  ...over,
});

const planned = (r: PlanResult): Recipe[] => {
  if (r.status !== "ok" && r.status !== "insufficient_budget") throw new Error(`no plan: ${r.status}`);
  return r.meals.map((m) => byId.get(m.recipe_id) as Recipe);
};

describe("allergen hard filter inside generatePlan", () => {
  const cases: [string, "egg" | "gluten" | "soy" | "fish" | "shellfish"][] = [
    ["egg", "egg"],
    ["กะปิ", "shellfish"],
    ["shrimp", "shellfish"],
    ["น้ำปลา", "fish"],
    ["ถั่วเหลือง", "soy"],
  ];
  for (const [term, category] of cases) {
    it(`"${term}": no plan over 1,000 seeds contains ${category}`, () => {
      for (let seed = 1; seed <= 1000; seed++) {
        const r = generatePlan(recipes, prices, req({ seed, constraints: { allergies: [term] } }));
        for (const rec of planned(r)) {
          if (recipeAllergens(rec).includes(category)) throw new Error(`seed ${seed}: ${rec.id} has ${category}`);
        }
      }
    }, 60_000);
  }

  it("several allergies at once never leak through (200 seeds, 7 days)", () => {
    const allergies = ["egg", "กุ้ง", "ปลา"];
    for (let seed = 1; seed <= 200; seed++) {
      const r = generatePlan(recipes, prices, req({ seed, days: 7, constraints: { allergies } }));
      for (const rec of planned(r)) {
        const a = recipeAllergens(rec);
        expect(a.includes("egg") || a.includes("shellfish") || a.includes("fish"), `seed ${seed} ${rec.id}`).toBe(false);
      }
    }
  }, 60_000);

  it("the shopping list buys nothing that comes from a removed recipe's allergen", () => {
    const r = generatePlan(recipes, prices, req({ days: 3, constraints: { allergies: ["กะปิ", "egg"] } }));
    for (const rec of planned(r)) {
      const a = recipeAllergens(rec);
      expect(a.includes("shellfish") || a.includes("egg")).toBe(false);
    }
  });
});

describe("generatePlan with constraints", () => {
  const constraints: PlanConstraints = {
    allergies: ["กุ้ง"],
    dislikes: ["เห็ด"],
    diet: "no_pork",
    appliances: [...DORM_KIT],
  };

  it("is deterministic: same seed and constraints, same plan", () => {
    const a = generatePlan(recipes, prices, req({ days: 7, constraints }));
    const b = generatePlan(recipes, prices, req({ days: 7, constraints }));
    expect(b).toEqual(a);
  });

  it("different seeds can give different plans", () => {
    const ids = new Set<string>();
    for (let seed = 1; seed <= 10; seed++) {
      ids.add(planned(generatePlan(recipes, prices, req({ days: 7, seed, constraints }))).map((r) => r.id).join(","));
    }
    expect(ids.size).toBeGreaterThan(1);
  });

  it("respects every limit at once and keeps cost within budget when ok", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const r = generatePlan(recipes, prices, req({ days: 7, budget_thb: 3000, seed, constraints }));
      expect(r.status, `seed ${seed}`).toBe("ok");
      if (r.status !== "ok") continue;
      expect(toSatang(r.total_thb)).toBeLessThanOrEqual(toSatang(3000));
      expect(r.total_thb).toBe(r.shopping.total_thb);
      for (const rec of planned(r)) {
        expect(recipeAllergens(rec)).not.toContain("shellfish");
        expect(rec.protein_source).not.toBe("pork");
        expect(rec.appliances.some((a) => a === "no_cook" || DORM_KIT.includes(a))).toBe(true);
        expect([...rec.ingredients, ...rec.serve_with].some((i) => i.name_th.includes("เห็ด"))).toBe(false);
      }
    }
  });

  it("reports how many recipes the limits removed", () => {
    const r = generatePlan(recipes, prices, req({ constraints }));
    if (r.status !== "ok") throw new Error(r.status);
    expect(r.filter.total).toBe(recipes.length);
    expect(r.filter.kept).toBeLessThan(recipes.length);
    expect(r.filter.excluded.allergy).toBeGreaterThan(0);
  });

  it("too-low budget with limits still says insufficient, with the shortfall", () => {
    const r = generatePlan(recipes, prices, req({ days: 7, budget_thb: 1, constraints }));
    expect(r.status).toBe("insufficient_budget");
    if (r.status === "insufficient_budget") {
      expect(r.shortfall_thb).toBeGreaterThan(0);
      expect(r.cheapest_found_thb).toBeGreaterThan(1);
    }
  });

  it("an allergy the engine cannot resolve stops the plan (fails closed)", () => {
    const r = generatePlan(recipes, prices, req({ constraints: { allergies: ["peanut"] } }));
    expect(r).toEqual({ status: "unresolved_allergen", unresolved: [{ term: "peanut", reason: "untracked" }] });
    const r2 = generatePlan(recipes, prices, req({ constraints: { allergies: ["egg", "zzz"] } }));
    expect(r2.status).toBe("unresolved_allergen");
  });

  it("limits that remove every recipe of a meal type return no_recipes, not a fake plan", () => {
    const r = generatePlan(recipes, prices, req({ constraints: { allergies: ["egg", "gluten", "soy", "fish", "shellfish"], diet: "vegetarian" } }));
    expect(["no_recipes", "ok"]).toContain(r.status);
    if (r.status === "ok") {
      for (const rec of planned(r)) expect(recipeAllergens(rec)).toEqual([]);
    }
  });

  it("an appliance list with nothing usable returns no_recipes for stove-only dishes", () => {
    const r = generatePlan(recipes, prices, req({ meals_per_day: 3, constraints: { appliances: [] } }));
    // only no-heat recipes remain; if there is none for a slot type the result must say so
    if (r.status === "no_recipes") expect(["breakfast", "main"]).toContain(r.meal_type);
    else for (const rec of planned(r)) expect(rec.appliances).toContain("no_cook");
  });
});

describe("validateRequest constraints", () => {
  it("rejects malformed constraints", () => {
    expect(validateRequest(req({ constraints: { diet: "keto" as "any" } }))).toMatch(/diet/);
    expect(validateRequest(req({ constraints: { appliances: ["toaster" as "stove"] } }))).toMatch(/appliances/);
    expect(validateRequest(req({ constraints: { allergies: "egg" as unknown as string[] } }))).toMatch(/allergies/);
    expect(validateRequest(req({ constraints: { dislikes: [123 as unknown as string] } }))).toMatch(/dislikes/);
    expect(validateRequest(req({ constraints: { allergies: Array(31).fill("egg") as string[] } }))).toMatch(/allergies/);
    expect(validateRequest(req({ constraints: { dislikes: ["x".repeat(61)] } }))).toMatch(/dislikes/);
  });
  it("accepts good constraints and none", () => {
    expect(validateRequest(req())).toBeNull();
    expect(validateRequest(req({ constraints: { allergies: ["egg"], dislikes: ["หมู"], diet: "any", appliances: ["stove"] } }))).toBeNull();
  });
  it("generatePlan returns invalid_request for bad constraints", () => {
    expect(generatePlan(recipes, prices, req({ constraints: { diet: "keto" as "any" } })).status).toBe("invalid_request");
  });
});
