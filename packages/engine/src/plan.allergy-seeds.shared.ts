import { describe, it } from "vitest";
import type { Recipe } from "@muepordee/schema";
import { recipeAllergens } from "./allergens.ts";
import { generatePlan } from "./plan.ts";
import { loadRecipes, samplePriceBook } from "./test-fixtures.ts";

type Category = "egg" | "gluten" | "soy" | "fish" | "shellfish";

/** For each allergy word: 1,000 plans, and none may contain the allergen. */
export function allergySeeds(cases: readonly (readonly [term: string, category: Category])[]): void {
  const recipes = loadRecipes();
  const prices = samplePriceBook(recipes); // SAMPLE prices, tests only
  const byId = new Map(recipes.map((r) => [r.id, r]));

  describe("allergen hard filter inside generatePlan", () => {
    for (const [term, category] of cases) {
      it(`"${term}": no plan over 1,000 seeds contains ${category}`, () => {
        for (let seed = 1; seed <= 1000; seed++) {
          const r = generatePlan(recipes, prices, { budget_thb: 5000, people: 1, days: 2, meals_per_day: 2, seed, constraints: { allergies: [term] } });
          if (r.status !== "ok" && r.status !== "insufficient_budget") throw new Error(`no plan: ${r.status}`);
          for (const m of r.meals) {
            if (recipeAllergens(byId.get(m.recipe_id) as Recipe).includes(category)) throw new Error(`seed ${seed}: ${m.recipe_id} has ${category}`);
          }
        }
      }, 60_000);
    }
  });
}
