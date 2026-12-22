import { describe, expect, it } from "vitest";
import { applyPatch } from "./patch.ts";

describe("applyPatch", () => {
  it("appends excluded ingredients to dislikes without duplicates", () => {
    const r = applyPatch({ dislikes: ["ไก่"] }, 700, { excludeIngredients: ["หมู", "ไก่"] });
    expect(r.constraints.dislikes).toEqual(["ไก่", "หมู"]);
    expect(r.addedDislikes).toEqual(["หมู"]);
  });
  it("applies a negative budget delta and clamps at 0", () => {
    expect(applyPatch({}, 700, { budgetDelta: -100 }).budget_thb).toBe(600);
    expect(applyPatch({}, 50, { budgetDelta: -100 }).budget_thb).toBe(0);
  });
  it("applies a positive budget delta", () => {
    expect(applyPatch({}, 700, { budgetDelta: 100 }).budget_thb).toBe(800);
  });
  it("never reads or changes allergy (health) data", () => {
    const r = applyPatch({ allergies: ["ไข่"] }, 700, { excludeIngredients: ["หมู"], budgetDelta: -50 });
    expect(r.constraints.allergies).toEqual(["ไข่"]);
  });
  it("returns an empty patch unchanged", () => {
    const r = applyPatch({ dislikes: ["ผักชี"] }, 700, {});
    expect(r.constraints.dislikes).toEqual(["ผักชี"]);
    expect(r.budget_thb).toBe(700);
    expect(r.addedDislikes).toEqual([]);
  });
});
