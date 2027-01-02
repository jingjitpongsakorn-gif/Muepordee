import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseRecipe, parseRecipes, RecipeDataError } from "./recipes.ts";

const real = JSON.parse(readFileSync(new URL("../../../data/recipes.json", import.meta.url), "utf8")) as unknown;

describe("parseRecipes on the real data file", () => {
  const recipes = parseRecipes(real);
  it("loads all 640 recipes with unique ids", () => {
    expect(recipes).toHaveLength(640);
    expect(new Set(recipes.map((r) => r.id)).size).toBe(640);
  });
  it("has no two recipes with the same name", () => {
    for (const name of [recipes.map((r) => r.name_th.replaceAll(" ", "")), recipes.map((r) => r.name_en.toLowerCase())]) {
      expect(name.filter((n, i) => name.indexOf(n) !== i)).toEqual([]);
    }
  });
  it("never says that an AI-drafted recipe was cooked", () => {
    const drafted = recipes.filter((r) => /^[bms]_v_/.test(r.id));
    expect(drafted).toHaveLength(500);
    expect(drafted.filter((r) => r.tested_in_kitchen)).toEqual([]);
  });
  it("every recipe is per person with positive gram amounts", () => {
    for (const r of recipes) {
      expect(r.servings).toBe(1);
      for (const i of [...r.ingredients, ...r.serve_with]) expect(i.grams).toBeGreaterThan(0);
    }
  });
});

describe("parseRecipe errors", () => {
  const good = (parseRecipes(real)[0] as unknown) as Record<string, unknown>;
  const bad = (patch: Record<string, unknown>) => parseRecipe({ ...good, ...patch });

  it("accepts a valid recipe", () => {
    expect(parseRecipe(good).id).toBe(good["id"]);
  });
  it("rejects an unknown meal type with its path", () => {
    expect(() => bad({ meal_type: "brunch" })).toThrow(RecipeDataError);
    expect(() => bad({ meal_type: "brunch" })).toThrow(/recipe\.meal_type/);
  });
  it("rejects non-positive grams", () => {
    expect(() => bad({ ingredients: [{ item_id: "rice", name_th: "x", grams: 0 }] })).toThrow(/grams/);
  });
  it("rejects servings other than 1", () => {
    expect(() => bad({ servings: 2 })).toThrow(/servings/);
  });
  it("rejects duplicate ids and non-object input", () => {
    expect(() => parseRecipes({ recipes: [good, good] })).toThrow(/duplicate/);
    expect(() => parseRecipes(null)).toThrow(RecipeDataError);
  });
});

describe("null cook time", () => {
  it("is read as 0 minutes (no-cook recipes)", () => {
    const r = parseRecipes(real).find((x) => x.id === "s_tunacuc");
    expect(r?.time_minutes.cook).toBe(0);
  });
});
