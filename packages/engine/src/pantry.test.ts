import { describe, expect, it } from "vitest";
import type { PantryItem, PlanRequest } from "@muepordee/schema";
import { generatePlan } from "./plan.ts";
import { shoppingListText } from "./shopping-text.ts";
import { loadRecipes, samplePriceBook } from "./test-fixtures.ts";

const RECIPES = loadRecipes();
const PRICES = samplePriceBook(RECIPES);
const BY_ID = new Map(RECIPES.map((r) => [r.id, r]));
const BASE: PlanRequest = { budget_thb: 900, people: 1, days: 5, meals_per_day: 2, seed: 1, constraints: { tools: ["rice_cooker", "microwave"] } };

function plan(pantry?: PantryItem[], over: Partial<PlanRequest> = {}) {
  const r = generatePlan(RECIPES, PRICES, { ...BASE, ...over, ...(pantry ? { pantry } : {}) });
  if (r.status !== "ok" && r.status !== "insufficient_budget") throw new Error(r.status);
  const need = new Map<string, number>();
  for (const m of r.meals) {
    const x = BY_ID.get(m.recipe_id)!;
    for (const i of [...x.ingredients, ...x.serve_with]) need.set(i.item_id, (need.get(i.item_id) ?? 0) + i.grams);
  }
  return { ...r, need };
}

describe("food at home", () => {
  it("changes nothing when the user has nothing", () => {
    expect(plan([])).toEqual(plan());
    expect(plan().shopping).not.toHaveProperty("from_home");
  });
  it("takes staples off the list and out of the cost", () => {
    const { shopping, need } = plan([{ item_id: "rice", grams: null }, { item_id: "soy", grams: null }]);
    expect(shopping.lines.some((l) => l.item_id === "rice" || l.item_id === "soy")).toBe(false);
    expect(shopping.from_home?.find((x) => x.item_id === "rice")?.grams_needed).toBeCloseTo(need.get("rice") ?? -1, 3);
  });
  it("buys only what is missing, and every gram is accounted for", () => {
    for (let seed = 0; seed < 8; seed++) {
      const pantry = [{ item_id: "egg", grams: 60 }, { item_id: "cabbage", grams: 300 }, { item_id: "chickbreast", grams: 50 }];
      const { shopping, need, total_thb } = { total_thb: -1, ...plan(pantry, { seed }) };
      const home = new Map(pantry.map((p) => [p.item_id, p.grams]));
      for (const l of shopping.lines) {
        const buy = (need.get(l.item_id) ?? 0) - Math.min(need.get(l.item_id) ?? 0, home.get(l.item_id) ?? 0);
        expect(l.packs, l.item_id).toBe(Math.ceil(Math.round(buy * 1000) / 1000 / l.pack_grams));
      }
      for (const x of shopping.from_home ?? []) expect(home.get(x.item_id) ?? 0).toBeGreaterThanOrEqual(x.grams_needed);
      expect([...shopping.lines, ...(shopping.from_home ?? [])].map((x) => x.item_id).sort()).toEqual([...need.keys()].sort());
      expect(total_thb).toBe(Math.round(shopping.lines.reduce((s, l) => s + l.cost_thb, 0) * 100) / 100);
    }
  });
  it("tries to use up fresh food", () => {
    const used = (pantry?: PantryItem[]) => {
      let grams = 0;
      for (let seed = 0; seed < 8; seed++) grams += Math.min(200, plan(pantry, { seed }).need.get("pumpkin") ?? 0);
      return grams;
    };
    expect(used([{ item_id: "pumpkin", grams: 200 }])).toBeGreaterThan(used() * 1.5);
  });
  it("never beats an allergy", () => {
    for (let seed = 0; seed < 5; seed++) {
      const { need } = plan([{ item_id: "egg", grams: 500 }], { seed, constraints: { ...BASE.constraints, allergies: ["egg"] } });
      expect(need.has("egg")).toBe(false);
    }
  });
  it("says what is at home in the copied list", () => {
    expect(shoppingListText(plan([{ item_id: "rice", grams: null }]).shopping)).toContain("มีที่บ้านแล้ว: ข้าว");
  });
  it.each([
    [[{ item_id: "egg", grams: 0 }]],
    [[{ item_id: "egg", grams: Number.NaN }]],
    [[{ item_id: "egg", grams: 9_999 }]],
    [[{ item_id: "egg", grams: 50 }, { item_id: "egg", grams: null }]],
    ["egg"],
  ])("refuses a broken list %#", (pantry) => {
    expect(generatePlan(RECIPES, PRICES, { ...BASE, pantry: pantry as PantryItem[] }).status).toBe("invalid_request");
  });
});
