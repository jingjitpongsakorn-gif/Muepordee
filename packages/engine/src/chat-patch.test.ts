import { describe, expect, it } from "vitest";
import type { ChatPatch, PlanRequest, Recipe } from "@muepordee/schema";
import { recipeAllergens } from "./allergens.ts";
import { applyChatPatch } from "./chat-patch.ts";
import { fitsDiet, isVegetableOnly } from "./constraints.ts";
import { generatePlan, validateRequest, type PlanResult } from "./plan.ts";
import { loadRecipes, samplePriceBook } from "./test-fixtures.ts";

const recipes = loadRecipes();
const prices = samplePriceBook(recipes); // SAMPLE prices, tests only
const byId = new Map(recipes.map((r) => [r.id, r]));

const base = (over: Partial<PlanRequest> = {}): PlanRequest => ({
  budget_thb: 3000,
  people: 1,
  days: 7,
  meals_per_day: 3,
  seed: 3,
  ...over,
});

const meals = (r: PlanResult): Recipe[] => {
  if (r.status !== "ok" && r.status !== "insufficient_budget") throw new Error(`no plan: ${r.status}`);
  return r.meals.map((m) => byId.get(m.recipe_id) as Recipe);
};

describe("applyChatPatch: what changes", () => {
  it("lowers and raises the budget", () => {
    expect(applyChatPatch(base({ budget_thb: 700 }), { budget_delta_thb: -100 }, recipes).request.budget_thb).toBe(600);
    expect(applyChatPatch(base({ budget_thb: 700 }), { budget_delta_thb: 250 }, recipes).request.budget_thb).toBe(950);
  });

  it("never lets the budget go below 1 THB", () => {
    expect(applyChatPatch(base({ budget_thb: 50 }), { budget_delta_thb: -5000 }, recipes).request.budget_thb).toBe(1);
  });

  it("sets the diet and the protein preference", () => {
    const { request } = applyChatPatch(base(), { diet: "no_pork", prefer_protein: true }, recipes);
    expect(request.constraints).toMatchObject({ diet: "no_pork", prefer_protein: true });
  });

  it("adds dislikes without duplicates (any spelling case)", () => {
    const start = base({ constraints: { dislikes: ["Shrimp"] } });
    const { request } = applyChatPatch(start, { add_dislikes: ["shrimp", "เห็ด", "เห็ด"] }, recipes);
    expect(request.constraints?.dislikes).toEqual(["Shrimp", "เห็ด"]);
  });

  it("keeps the dislike list inside the engine limit", () => {
    const many = Array.from({ length: 30 }, (_, i) => `w${i}`);
    const { request } = applyChatPatch(base({ constraints: { dislikes: many } }), { add_dislikes: ["extra"] }, recipes);
    expect(request.constraints?.dislikes).toHaveLength(30);
    expect(validateRequest(request)).toBeNull();
  });

  it("does not modify the request it was given", () => {
    const start = base({ constraints: { dislikes: ["a"] }, budget_thb: 500 });
    const copy = structuredClone(start);
    applyChatPatch(start, { add_dislikes: ["b"], budget_delta_thb: -50, diet: "vegetarian" }, recipes);
    expect(start).toEqual(copy);
  });

  it("an empty patch changes nothing", () => {
    const start = base({ constraints: { allergies: ["egg"], diet: "no_pork" } });
    expect(applyChatPatch(start, {}, recipes).request).toEqual(start);
  });
});

describe("applyChatPatch: allergies are protected", () => {
  const patches: ChatPatch[] = [
    { diet: "any" },
    { diet: "vegetarian", add_dislikes: ["egg"] },
    { prefer_protein: true, budget_delta_thb: -300 },
    { add_dislikes: ["กุ้ง", "ปลา"] },
  ];
  for (const patch of patches) {
    it(`keeps every allergy for ${JSON.stringify(patch)}`, () => {
      const start = base({ constraints: { allergies: ["egg", "กุ้ง", "ถั่วเหลือง"], diet: "no_pork" } });
      const { request } = applyChatPatch(start, patch, recipes);
      expect(request.constraints?.allergies).toEqual(["egg", "กุ้ง", "ถั่วเหลือง"]);
      for (let seed = 1; seed <= 30; seed++) {
        const result = generatePlan(recipes, prices, { ...request, seed });
        for (const r of meals(result)) {
          const found = recipeAllergens(r);
          expect(found, `${r.id} seed ${seed}`).not.toContain("egg");
          expect(found, `${r.id} seed ${seed}`).not.toContain("shellfish");
          expect(found, `${r.id} seed ${seed}`).not.toContain("soy");
        }
      }
    });
  }
});

describe("applyChatPatch: the engine recalculates", () => {
  it('"no pork" gives a plan without pork', () => {
    const { request } = applyChatPatch(base(), { diet: "no_pork" }, recipes);
    const result = generatePlan(recipes, prices, request);
    expect(result.status).toBe("ok");
    for (const r of meals(result)) expect(fitsDiet(r, "no_pork"), r.id).toBe(true);
  });

  it("a lower budget gives a cheaper plan or an honest shortfall", () => {
    const start = base({ budget_thb: 900 });
    const before = generatePlan(recipes, prices, start);
    const { request } = applyChatPatch(start, { budget_delta_thb: -400 }, recipes);
    expect(request.budget_thb).toBe(500);
    const after = generatePlan(recipes, prices, request);
    if (after.status === "ok") expect(after.total_thb).toBeLessThanOrEqual(500);
    else expect(after.status).toBe("insufficient_budget");
    if (before.status === "ok" && after.status === "ok") expect(after.total_thb).toBeLessThanOrEqual(before.total_thb + 1e-9);
  });

  it('"more protein" reduces vegetable-only meals', () => {
    let withPref = 0;
    let without = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const start = base({ seed, budget_thb: 5000 });
      const plain = generatePlan(recipes, prices, start);
      const { request } = applyChatPatch(start, { prefer_protein: true }, recipes);
      const pref = generatePlan(recipes, prices, request);
      without += meals(plain).filter(isVegetableOnly).length;
      withPref += meals(pref).filter(isVegetableOnly).length;
    }
    expect(withPref).toBeLessThan(without);
  });

  it("the same patch and seed give the same plan", () => {
    const { request } = applyChatPatch(base(), { prefer_protein: true, diet: "no_pork" }, recipes);
    expect(generatePlan(recipes, prices, request)).toEqual(generatePlan(recipes, prices, request));
  });
});

describe("applyChatPatch: locked meals", () => {
  it("releases a locked pork meal when the diet becomes no-pork, and still makes a plan", () => {
    const pork = recipes.find((r) => r.meal_type === "main" && !fitsDiet(r, "no_pork") && prices[r.ingredients[0]!.item_id]);
    const veg = recipes.find((r) => r.meal_type === "main" && fitsDiet(r, "no_pork"));
    expect(pork).toBeDefined();
    expect(veg).toBeDefined();
    const locked = [
      { day: 0, slot: 1, recipe_id: pork!.id },
      { day: 0, slot: 2, recipe_id: veg!.id },
    ];
    const start = base({ locked });
    expect(generatePlan(recipes, prices, start).status).not.toBe("invalid_request");
    const { request, released } = applyChatPatch(start, { diet: "no_pork" }, recipes);
    expect(released).toEqual([locked[0]]);
    expect(request.locked).toEqual([locked[1]]);
    const result = generatePlan(recipes, prices, request);
    expect(result.status).toBe("ok");
    for (const r of meals(result)) expect(fitsDiet(r, "no_pork"), r.id).toBe(true);
    // Without releasing, the engine would have refused the old lock:
    expect(generatePlan(recipes, prices, { ...start, constraints: { diet: "no_pork" } }).status).toBe("invalid_request");
  });

  it("keeps locked meals that still fit", () => {
    const start = base();
    const first = generatePlan(recipes, prices, start);
    const m = first.status === "ok" ? first.meals[0]! : (null as never);
    const lock = { day: m.day, slot: m.slot, recipe_id: m.recipe_id };
    const { request, released } = applyChatPatch({ ...start, locked: [lock] }, { budget_delta_thb: -1 }, recipes);
    expect(request.locked).toEqual([lock]);
    expect(released).toEqual([]);
  });

  it("does not release locks when an allergy cannot be resolved (the plan must still stop)", () => {
    const lock = { day: 0, slot: 0, recipe_id: "b_riceegg" };
    const start = base({ constraints: { allergies: ["ข้าวโพดหวานพิเศษ?"] }, locked: [lock] });
    const { request, released } = applyChatPatch(start, { diet: "vegetarian" }, recipes);
    expect(released).toEqual([]);
    expect(request.locked).toEqual([lock]);
    expect(generatePlan(recipes, prices, request).status).toBe("unresolved_allergen");
  });
});

describe("prefer_protein validation", () => {
  it("rejects a non-boolean value", () => {
    expect(validateRequest(base({ constraints: { prefer_protein: "yes" as unknown as boolean } }))).toMatch(/prefer_protein/);
  });
});
