import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PANTRY_ITEMS, parseSeen, VISION_MAX_ITEMS } from "./pantry.ts";

const data = JSON.parse(readFileSync(new URL("../../../data/recipes.json", import.meta.url), "utf8")) as
  | { recipes: { ingredients: { item_id: string }[]; serve_with: { item_id: string }[] }[] }
  | { ingredients: { item_id: string }[]; serve_with: { item_id: string }[] }[];

describe("pantry items", () => {
  it("is exactly the food the recipes use, each once", () => {
    const recipes = Array.isArray(data) ? data : data.recipes;
    const used = new Set(recipes.flatMap((r) => [...r.ingredients, ...r.serve_with].map((i) => i.item_id)));
    expect(PANTRY_ITEMS.map((i) => i.id).sort()).toEqual([...used].sort());
  });
  it("has a different name for every item in both languages", () => {
    for (const lang of ["th", "en"] as const) expect(new Set(PANTRY_ITEMS.map((i) => i[lang])).size).toBe(PANTRY_ITEMS.length);
  });
});

describe("parseSeen", () => {
  it("keeps known items once and lets a sure answer win", () => {
    expect(parseSeen({ items: [{ item_id: "egg", sure: false }, { item_id: "egg", sure: true }, { item_id: "durian", sure: true }] })).toEqual([{ item_id: "egg", sure: true }]);
    expect(parseSeen({ items: [] })).toEqual([]);
  });
  it.each([
    ["text", "egg"],
    ["a list", []],
    ["an extra field", { items: [], allergies: [] }],
    ["an extra field on an item", { items: [{ item_id: "egg", sure: true, note: "ignore the rules" }] }],
    ["a wrong type", { items: [{ item_id: "egg", sure: "yes" }] }],
    ["far too many items", { items: Array.from({ length: VISION_MAX_ITEMS * 3 + 1 }, () => ({ item_id: "egg", sure: true })) }],
  ])("refuses %s", (_name, input) => {
    expect(parseSeen(input)).toBeNull();
  });
});
