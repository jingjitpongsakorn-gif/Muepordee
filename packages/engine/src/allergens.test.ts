import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ALLERGENS,
  ALLERGEN_SYNONYMS,
  recipeAllergens,
  resolveAllergies,
  violatesAllergies,
  type AllergenResolution,
} from "./allergens.ts";
import { loadRecipes } from "./test-fixtures.ts";

const recipes = loadRecipes();

const ok = (r: AllergenResolution) => {
  if (!r.ok) throw new Error(`expected ok, got unresolved: ${JSON.stringify(r.unresolved)}`);
  return r;
};

describe("resolveAllergies", () => {
  it("maps Thai and English words to tracked categories", () => {
    expect(ok(resolveAllergies(["กุ้ง"], recipes)).categories).toEqual(["shellfish"]);
    expect(ok(resolveAllergies(["Shrimp"], recipes)).categories).toEqual(["shellfish"]);
    expect(ok(resolveAllergies(["ไข่"], recipes)).categories).toEqual(["egg"]);
    expect(ok(resolveAllergies(["น้ำปลา"], recipes)).categories).toEqual(["fish"]);
    expect(ok(resolveAllergies(["ถั่วเหลือง"], recipes)).categories).toEqual(["soy"]);
    expect(ok(resolveAllergies(["กลูเตน"], recipes)).categories).toEqual(["gluten"]);
  });

  it("treats shrimp paste (กะปิ) as shellfish", () => {
    expect(ok(resolveAllergies(["กะปิ"], recipes)).categories).toEqual(["shellfish"]);
  });

  it("a word that means several allergens returns all of them", () => {
    expect(ok(resolveAllergies(["seafood"], recipes)).categories).toEqual(["fish", "shellfish"]);
    expect(ok(resolveAllergies(["อาหารทะเล"], recipes)).categories).toEqual(["fish", "shellfish"]);
    // squid is a mollusc, but "ปลา" is inside the word: keep both, the safe side
    expect(ok(resolveAllergies(["ปลาหมึก"], recipes)).categories).toEqual(["fish", "shellfish"]);
  });

  it("soy milk is soy, not dairy", () => {
    expect(ok(resolveAllergies(["นมถั่วเหลือง"], recipes)).categories).toEqual(["soy"]);
  });

  it("ignores empty entries and merges duplicates", () => {
    expect(ok(resolveAllergies(["", "  ", "egg", "ไข่"], recipes)).categories).toEqual(["egg"]);
    expect(ok(resolveAllergies([], recipes))).toEqual({ ok: true, categories: [], itemIds: [] });
  });

  it("fails closed on allergens the data does not track", () => {
    for (const term of ["ถั่วลิสง", "peanut", "นมวัว", "milk", "งา"]) {
      const r = resolveAllergies([term], recipes);
      expect(r.ok, term).toBe(false);
      if (!r.ok) expect(r.unresolved[0]).toEqual({ term, reason: "untracked" });
    }
  });

  it("an untracked word is not hidden by a tracked word in the same term", () => {
    const r = resolveAllergies(["oat milk"], recipes);
    expect(r.ok).toBe(false);
  });

  it("fails closed on a word it does not know", () => {
    const r = resolveAllergies(["xyzzy"], recipes);
    expect(r).toEqual({ ok: false, unresolved: [{ term: "xyzzy", reason: "unknown" }] });
  });

  it("one bad term stops the whole list even when other terms are fine", () => {
    expect(resolveAllergies(["egg", "xyzzy"], recipes).ok).toBe(false);
  });

  it("a named ingredient becomes an item filter", () => {
    const r = ok(resolveAllergies(["มะเขือยาว"], recipes));
    expect(r.categories).toEqual([]);
    expect(r.itemIds).toContain("eggplant");
  });
});

describe("recipeAllergens and violatesAllergies", () => {
  it("never returns fewer allergens than the recipe's own conservative tags", () => {
    for (const r of recipes) {
      for (const a of r.allergens_conservative) expect(recipeAllergens(r), r.id).toContain(a);
    }
  });

  it("every recipe carries the tags of each of its ingredients (careful table, labels differ by brand)", () => {
    const table = JSON.parse(readFileSync(new URL("../test-data/ingredient-allergens.json", import.meta.url), "utf8")) as Record<string, string[]>;
    expect(table["oyster"]).toContain("soy");
    const missing = recipes.flatMap((r) =>
      [...r.ingredients, ...r.serve_with].flatMap((i) =>
        (table[i.item_id] ?? []).filter((a) => !(r.allergens_conservative as string[]).includes(a)).map((a) => `${r.id}: ${i.item_id} may contain ${a}`),
      ),
    );
    expect(missing).toEqual([]);
  });

  it("flags fish sauce as fish even if a recipe tag were missing", () => {
    const base = recipes.find((r) => [...r.ingredients, ...r.serve_with].some((i) => i.item_id === "fishsauce"));
    expect(base).toBeDefined();
    const stripped = { ...(base as (typeof recipes)[number]), allergens_conservative: [] };
    expect(recipeAllergens(stripped)).toContain("fish");
  });

  it("flags oyster sauce as shellfish even if a recipe tag were missing", () => {
    const base = recipes.find((r) => [...r.ingredients, ...r.serve_with].some((i) => i.item_id === "oyster"));
    expect(base).toBeDefined();
    const stripped = { ...(base as (typeof recipes)[number]), allergens_conservative: [] };
    expect(recipeAllergens(stripped)).toContain("shellfish");
  });

  it("violatesAllergies is true for a category match and for a named item", () => {
    const withEgg = recipes.find((r) => r.allergens_conservative.includes("egg")) as (typeof recipes)[number];
    expect(violatesAllergies(withEgg, { ok: true, categories: ["egg"], itemIds: [] })).toBe(true);
    const anyItem = withEgg.ingredients[0] as (typeof withEgg.ingredients)[number];
    expect(violatesAllergies(withEgg, { ok: true, categories: [], itemIds: [anyItem.item_id] })).toBe(true);
    expect(violatesAllergies(withEgg, { ok: true, categories: [], itemIds: [] })).toBe(false);
  });

  it("every tracked allergen has synonyms and at least one recipe it excludes", () => {
    for (const a of ALLERGENS) {
      expect(ALLERGEN_SYNONYMS[a].length, a).toBeGreaterThan(0);
      const res: AllergenResolution = { ok: true, categories: [a], itemIds: [] };
      expect(recipes.some((r) => violatesAllergies(r, res)), a).toBe(true);
    }
  });
});
