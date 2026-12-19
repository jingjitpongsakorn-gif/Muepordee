import { describe, expect, it } from "vitest";
import type { PlannedMeal, PriceBook, Recipe } from "@muepordee/schema";
import { buildShoppingList, isPriced } from "./shopping.ts";

const recipe = (id: string, ings: [string, number][], side: [string, number][] = []): Recipe =>
  ({
    id,
    name_th: id,
    name_en: id,
    meal_type: "main",
    protein_source: "x",
    servings: 1,
    ingredients: ings.map(([item_id, grams]) => ({ item_id, name_th: item_id, grams })),
    serve_with: side.map(([item_id, grams]) => ({ item_id, name_th: item_id, grams })),
    steps_th: ["x"],
    time_minutes: { prep: 1, cook: 1, total: 2 },
    tags: [],
    appliances: ["stove"],
    vegetarian: false,
    allergens_conservative: [],
    tested_in_kitchen: false,
  }) as Recipe;

const prices: PriceBook = {
  egg: { pack_grams: 500, price_thb: 60 },
  rice: { pack_grams: 1000, price_thb: 40 },
  salt: { pack_grams: 100, price_thb: 0.1 },
};
const meal = (recipe_id: string, day: number): PlannedMeal => ({ day, slot: 0, meal_type: "main", recipe_id });

describe("buildShoppingList", () => {
  const a = recipe("a", [["egg", 100]], [["rice", 90]]);
  const b = recipe("b", [["egg", 150]], [["rice", 90]]);
  const byId = new Map([a, b].map((r) => [r.id, r]));

  it("aggregates across meals, scales by people and rounds up to whole packs", () => {
    const list = buildShoppingList([meal("a", 0), meal("b", 1)], byId, 2, prices);
    const egg = list.lines.find((l) => l.item_id === "egg");
    const rice = list.lines.find((l) => l.item_id === "rice");
    expect(egg).toMatchObject({ grams_needed: 500, packs: 1, cost_thb: 60, leftover_grams: 0 });
    expect(rice).toMatchObject({ grams_needed: 360, packs: 1, cost_thb: 40, leftover_grams: 640 });
    expect(list.total_thb).toBe(100);
  });

  it("buys a second pack as soon as one gram is over", () => {
    const list = buildShoppingList([meal("a", 0), meal("b", 1), meal("a", 2)], byId, 2, prices);
    const egg = list.lines.find((l) => l.item_id === "egg");
    expect(egg).toMatchObject({ grams_needed: 700, packs: 2, cost_thb: 120, leftover_grams: 300 });
  });

  it("total equals the sum of the lines, with no float drift", () => {
    const r = recipe("c", [["salt", 0.1]]);
    const list = buildShoppingList([meal("c", 0), meal("c", 1), meal("c", 2)], new Map([["c", r]]), 1, prices);
    expect(list.lines[0]?.packs).toBe(1);
    expect(list.total_thb).toBe(0.1);
  });

  it("throws on a missing price or unknown recipe instead of guessing", () => {
    expect(() => buildShoppingList([meal("a", 0)], byId, 1, { egg: prices.egg! })).toThrow(/No price/);
    expect(() => buildShoppingList([meal("zzz", 0)], byId, 1, prices)).toThrow(/Unknown recipe/);
  });
});

describe("isPriced", () => {
  it("is false when any ingredient or side item has no price", () => {
    expect(isPriced(recipe("a", [["egg", 1]], [["rice", 1]]), prices)).toBe(true);
    expect(isPriced(recipe("a", [["egg", 1]], [["noodle", 1]]), prices)).toBe(false);
  });
});
