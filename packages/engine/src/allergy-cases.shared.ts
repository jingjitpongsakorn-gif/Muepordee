import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Allergen, Recipe } from "@muepordee/schema";
import { recipeAllergens } from "./allergens.ts";
import { generatePlan, type PlanResult } from "./plan.ts";
import { loadRecipes, samplePriceBook } from "./test-fixtures.ts";

interface AllergyCase {
  id: string;
  say: string;
  allergies: string[];
  absent?: Allergen[];
  unresolved?: true;
}

const file = new URL("../test-data/allergy-cases.json", import.meta.url);
const { cases } = JSON.parse(readFileSync(file, "utf8")) as { cases: AllergyCase[] };
const recipes = loadRecipes();
const prices = samplePriceBook(recipes); // SAMPLE prices, tests only
const byId = new Map(recipes.map((r) => [r.id, r]));

const plannedRecipes = (r: PlanResult): Recipe[] => {
  if (r.status !== "ok" && r.status !== "insufficient_budget") throw new Error(`no plan: ${r.status}`);
  return r.meals.map((m) => byId.get(m.recipe_id) as Recipe);
};

/** Every case with these seeds. Split over a few test files, because files run side by side and one file does not. */
export const allergyCases = (first: number, last: number): void => describe(`allergy cases (data-driven), seeds ${first} to ${last}`, () => {
  it("there are at least 10 safe-plan cases and the file is well formed", () => {
    expect(cases.filter((c) => c.absent).length).toBeGreaterThanOrEqual(10);
    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
  });

  for (const c of cases) {
    it(`${c.id}: ${c.say}`, () => {
      if (c.unresolved) {
        const r = generatePlan(recipes, prices, {
          budget_thb: 5000,
          people: 1,
          days: 3,
          meals_per_day: 3,
          seed: 7,
          constraints: { allergies: c.allergies },
        });
        expect(r.status).toBe("unresolved_allergen");
        return;
      }
      for (let seed = first; seed <= last; seed++) {
        const r = generatePlan(recipes, prices, {
          budget_thb: 5000,
          people: 2,
          days: 7,
          meals_per_day: 3,
          seed,
          constraints: { allergies: c.allergies },
        });
        for (const rec of plannedRecipes(r)) {
          for (const a of c.absent ?? []) {
            expect(recipeAllergens(rec), `${c.id} seed ${seed}: ${rec.id} contains ${a}`).not.toContain(a);
          }
        }
      }
    }, 60_000);
  }
});
