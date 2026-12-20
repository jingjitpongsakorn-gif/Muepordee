import { describe, expect, it } from "vitest";
import type { PlanRequest } from "@muepordee/schema";
import { DORM_KIT } from "./constraints.ts";
import { generatePlan } from "./plan.ts";
import { loadRecipes, samplePriceBook } from "./test-fixtures.ts";

const recipes = loadRecipes();
const prices = samplePriceBook(recipes); // SAMPLE prices, tests only
const base: PlanRequest = { budget_thb: 1500, people: 1, days: 7, meals_per_day: 2, seed: 5 };

function ok(req: PlanRequest) {
  const r = generatePlan(recipes, prices, req);
  if (r.status !== "ok") throw new Error(`expected ok, got ${r.status}`);
  return r;
}

describe("locked meals and swaps", () => {
  const first = ok(base);

  it("keeps locked meals exactly where they are", () => {
    const locked = first.meals.slice(0, 4).map((m) => ({ day: m.day, slot: m.slot, recipe_id: m.recipe_id }));
    const again = ok({ ...base, seed: 99, locked });
    for (const l of locked) {
      const m = again.meals.find((x) => x.day === l.day && x.slot === l.slot);
      expect(m?.recipe_id).toBe(l.recipe_id);
    }
  });

  it("swaps one meal for another of the same type and keeps the rest when everything else is locked", () => {
    const target = first.meals[3]!;
    const locked = first.meals.filter((m) => m !== target).map((m) => ({ day: m.day, slot: m.slot, recipe_id: m.recipe_id }));
    const swapped = ok({ ...base, locked, exclude_recipe_ids: [target.recipe_id] });
    const now = swapped.meals.find((m) => m.day === target.day && m.slot === target.slot)!;
    expect(now.recipe_id).not.toBe(target.recipe_id);
    expect(now.meal_type).toBe(target.meal_type);
    for (const m of first.meals.filter((x) => x !== target)) {
      expect(swapped.meals.find((x) => x.day === m.day && x.slot === m.slot)?.recipe_id).toBe(m.recipe_id);
    }
  });

  it("never plans an excluded recipe", () => {
    const banned = first.meals.slice(0, 6).map((m) => m.recipe_id);
    const r = ok({ ...base, exclude_recipe_ids: banned });
    for (const m of r.meals) expect(banned).not.toContain(m.recipe_id);
  });

  it("refuses to lock a recipe that breaks an allergy limit", () => {
    const withEgg = recipes.find((r) => r.meal_type === "main" && r.ingredients.some((i) => i.item_id === "egg"))!;
    const r = generatePlan(recipes, prices, {
      ...base,
      constraints: { allergies: ["ไข่"] },
      locked: [{ day: 0, slot: 0, recipe_id: withEgg.id }],
    });
    expect(r.status).toBe("invalid_request");
  });

  it("refuses to lock a recipe the kit cannot cook", () => {
    const stoveOnly = recipes.find((r) => !r.appliances.some((a) => DORM_KIT.includes(a as never)) && r.meal_type === "main")!;
    const r = generatePlan(recipes, prices, {
      ...base,
      constraints: { appliances: [...DORM_KIT] },
      locked: [{ day: 0, slot: 0, recipe_id: stoveOnly.id }],
    });
    expect(r.status).toBe("invalid_request");
  });

  it("rejects bad locks", () => {
    const m = first.meals[0]!;
    const lock = { day: m.day, slot: m.slot, recipe_id: m.recipe_id };
    expect(generatePlan(recipes, prices, { ...base, locked: [lock, lock] }).status).toBe("invalid_request");
    expect(generatePlan(recipes, prices, { ...base, locked: [{ ...lock, day: 40 }] }).status).toBe("invalid_request");
    expect(generatePlan(recipes, prices, { ...base, locked: [{ ...lock, slot: 1, recipe_id: "nope" }] }).status).toBe("invalid_request");
  });

  it("is deterministic with locks", () => {
    const locked = [{ day: 0, slot: 0, recipe_id: first.meals[0]!.recipe_id }];
    expect(generatePlan(recipes, prices, { ...base, locked })).toEqual(generatePlan(recipes, prices, { ...base, locked }));
  });
});
