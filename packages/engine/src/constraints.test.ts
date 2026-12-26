import { describe, expect, it } from "vitest";
import type { Recipe } from "@muepordee/schema";
import { recipeAllergens } from "./allergens.ts";
import { DORM_KIT, applyConstraints, fitsAppliances, fitsDiet } from "./constraints.ts";
import { matchesDislike } from "./foods.ts";
import { loadRecipes } from "./test-fixtures.ts";

const recipes = loadRecipes();
const keptOf = (c: Parameters<typeof applyConstraints>[1]): Recipe[] => {
  const r = applyConstraints(recipes, c);
  if (!r.ok) throw new Error("unexpected unresolved allergen");
  return r.recipes;
};

describe("applyConstraints", () => {
  it("no constraints keeps every recipe", () => {
    expect(keptOf(undefined)).toHaveLength(recipes.length);
    expect(keptOf({})).toHaveLength(recipes.length);
  });

  it("allergy: no kept recipe may contain the allergen (every tracked category)", () => {
    for (const a of ["egg", "gluten", "soy", "fish", "shellfish"] as const) {
      const kept = keptOf({ allergies: [a] });
      expect(kept.length, a).toBeGreaterThan(0);
      for (const r of kept) expect(recipeAllergens(r), `${a} in ${r.id}`).not.toContain(a);
    }
  });

  it("allergy: shrimp paste (กะปิ) removes every recipe that may contain shellfish", () => {
    const kept = keptOf({ allergies: ["กะปิ"] });
    for (const r of kept) expect(recipeAllergens(r)).not.toContain("shellfish");
    expect(kept.length).toBeLessThan(recipes.length);
  });

  it("allergy: an unresolvable allergy returns the unresolved terms and no recipes", () => {
    const r = applyConstraints(recipes, { allergies: ["ถั่วลิสง"] });
    expect(r).toEqual({ ok: false, reason: "unresolved_allergen", unresolved: [{ term: "ถั่วลิสง", reason: "untracked" }] });
  });

  it("diet vegetarian keeps only vegetarian recipes", () => {
    const kept = keptOf({ diet: "vegetarian" });
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.every((r) => r.vegetarian)).toBe(true);
  });

  it("diet no_pork drops pork protein and any pork ingredient", () => {
    const kept = keptOf({ diet: "no_pork" });
    expect(kept.length).toBeLessThan(recipes.length);
    for (const r of kept) {
      expect(r.protein_source).not.toBe("pork");
      for (const i of [...r.ingredients, ...r.serve_with]) expect(i.name_th, r.id).not.toContain("หมู");
    }
    // meatballs (ลูกชิ้นหมู) hide pork in a non-pork recipe: they must be gone too
    expect(recipes.some((r) => r.protein_source !== "pork" && !fitsDiet(r, "no_pork"))).toBe(true);
  });

  it("dislikes drop recipes by Thai word, English word, protein and spicy tag", () => {
    expect(keptOf({ dislikes: ["หมู"] }).every((r) => r.protein_source !== "pork")).toBe(true);
    expect(keptOf({ dislikes: ["pork"] })).toEqual(keptOf({ dislikes: ["หมู"] }));
    expect(keptOf({ dislikes: ["chicken"] }).every((r) => r.protein_source !== "chicken")).toBe(true);
    expect(keptOf({ dislikes: ["spicy"] }).every((r) => !r.tags.includes("spicy"))).toBe(true);
    expect(keptOf({ dislikes: ["เห็ด"] }).every((r) => ![...r.ingredients, ...r.serve_with].some((i) => i.name_th.includes("เห็ด")))).toBe(true);
    expect(keptOf({ dislikes: ["", "  "] })).toHaveLength(recipes.length);
  });

  it("matchesDislike: a Thai dislike matches the recipe name too", () => {
    const r = recipes.find((x) => x.name_th.includes("ไข่")) as Recipe;
    expect(matchesDislike(r, "ไข่")).toBe(true);
    expect(matchesDislike(r, "xyzzy")).toBe(false);
  });

  it("appliances: dorm kit keeps only recipes that use microwave, rice cooker or no heat", () => {
    const kept = keptOf({ appliances: [...DORM_KIT] });
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.length).toBeLessThan(recipes.length);
    for (const r of kept) {
      expect(r.appliances.some((a) => a === "no_cook" || DORM_KIT.includes(a)), r.id).toBe(true);
    }
    // stove-only recipes are out
    expect(kept.some((r) => r.appliances.length === 1 && r.appliances[0] === "stove")).toBe(false);
  });

  it("fitsAppliances: no_cook recipes always pass, and any one appliance is enough", () => {
    const stoveOnly = recipes.find((r) => r.appliances.length === 1 && r.appliances[0] === "stove") as Recipe;
    expect(fitsAppliances(stoveOnly, [])).toBe(false);
    expect(fitsAppliances(stoveOnly, ["stove"])).toBe(true);
    const noCook = recipes.find((r) => r.appliances.includes("no_cook")) as Recipe;
    expect(fitsAppliances(noCook, [])).toBe(true);
  });

  it("report counts each dropped recipe once and adds up", () => {
    const r = applyConstraints(recipes, { allergies: ["egg"], diet: "vegetarian", dislikes: ["เห็ด"], appliances: [...DORM_KIT] });
    if (!r.ok) throw new Error("unexpected");
    const e = r.report.excluded;
    expect(r.report.total).toBe(recipes.length);
    expect(r.report.kept + e.allergy + e.diet + e.dislike + e.appliance).toBe(recipes.length);
    expect(e.allergy).toBeGreaterThan(0);
  });

  it("is order-stable: same input, same kept list", () => {
    const c = { allergies: ["กุ้ง"], dislikes: ["หมู"], diet: "any" as const };
    expect(keptOf(c).map((r) => r.id)).toEqual(keptOf(c).map((r) => r.id));
  });
});
