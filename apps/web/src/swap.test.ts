import { describe, expect, it } from "vitest";
import { generatePlan } from "@muepordee/engine";
import { demoPriceBook, RECIPES } from "./demo-data.ts";
import { swapMeal } from "./swap.ts";
import { buildRequest, DEFAULT_FORM } from "./request.ts";

const prices = demoPriceBook(RECIPES);
const built = buildRequest({ ...DEFAULT_FORM, budget: "1500" });
if (!built.ok) throw new Error("form should be valid");
const plan = generatePlan(RECIPES, prices, built.request);
if (plan.status !== "ok") throw new Error("plan should be ok");

describe("swapMeal", () => {
  it("changes only the chosen meal", () => {
    const out = swapMeal(RECIPES, prices, built.request, plan, 2, 1);
    expect(out).not.toBeNull();
    if (!out) return;
    for (const m of plan.meals) {
      const after = out.plan.meals.find((x) => x.day === m.day && x.slot === m.slot);
      if (m.day === 2 && m.slot === 1) expect(after?.recipe_id).not.toBe(m.recipe_id);
      else expect(after?.recipe_id).toBe(m.recipe_id);
    }
  });
  it("keeps the allergy limit when swapping", () => {
    const req = buildRequest({ ...DEFAULT_FORM, budget: "1500", allergies: "ไข่" });
    if (!req.ok) throw new Error("form should be valid");
    const p = generatePlan(RECIPES, prices, req.request);
    if (p.status !== "ok") throw new Error("plan should be ok");
    for (let day = 0; day < 7; day++) {
      const out = swapMeal(RECIPES, prices, req.request, p, day, 0);
      const swapped = out?.plan.meals.find((m) => m.day === day && m.slot === 0);
      const recipe = RECIPES.find((r) => r.id === swapped?.recipe_id);
      expect(recipe?.ingredients.some((i) => i.item_id === "egg") ?? false).toBe(false);
    }
  });
  it("returns null for a meal that does not exist", () => {
    expect(swapMeal(RECIPES, prices, built.request, plan, 99, 0)).toBeNull();
  });
});
