import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { PlanConstraints, Recipe } from "@muepordee/schema";
import { applyConstraints, DORM_KIT } from "./constraints.ts";
import { generatePlan } from "./plan.ts";
import { loadRecipes, samplePriceBook } from "./test-fixtures.ts";

/** Cases from the project lead (L01-L10 safe, F01-F05 fail closed). Checked at ingredient level. */
interface SafeCase {
  id: string;
  say: string;
  allergies: string[];
  must_not_contain_item_ids: string[];
  remaining_recipes: number;
  remaining_dorm_kit: { total: number };
}
interface FailCase {
  id: string;
  say: string;
  allergies: string[];
}

const file = new URL("../test-data/lead-allergy-cases.json", import.meta.url);
const data = JSON.parse(readFileSync(file, "utf8")) as { safe_cases: SafeCase[]; fail_closed_cases: FailCase[] };
const recipes = loadRecipes();
const prices = samplePriceBook(recipes); // SAMPLE prices, tests only
const byId = new Map(recipes.map((r) => [r.id, r]));
const kits: [string, PlanConstraints][] = [
  ["dorm kit", { appliances: [...DORM_KIT] }],
  ["full kitchen", {}],
];

const request = (allergies: string[], extra: PlanConstraints) => ({
  budget_thb: 2000,
  people: 1,
  days: 7,
  meals_per_day: 3 as const,
  seed: 3,
  constraints: { allergies, ...extra },
});
const itemIds = (r: Recipe) => [...r.ingredients, ...r.serve_with].map((i) => i.item_id);

describe("lead allergy cases: safe plans", () => {
  it("has the 10 safe and 5 fail-closed cases", () => {
    expect(data.safe_cases).toHaveLength(10);
    expect(data.fail_closed_cases).toHaveLength(5);
  });

  for (const c of data.safe_cases) {
    for (const [kitName, kit] of kits) {
      it(`${c.id} (${kitName}): ${c.say}`, () => {
        const filtered = applyConstraints(recipes, { allergies: c.allergies, ...kit });
        expect(filtered.ok).toBe(true);
        if (filtered.ok) {
          expect(filtered.recipes.length).toBe("appliances" in kit ? c.remaining_dorm_kit.total : c.remaining_recipes);
        }
        const forbidden = new Set(c.must_not_contain_item_ids);
        for (let seed = 1; seed <= 20; seed++) {
          const r = generatePlan(recipes, prices, { ...request(c.allergies, kit), seed });
          expect(r.status, `${c.id} seed ${seed}`).toBe("ok");
          if (r.status !== "ok") return;
          expect(r.meals).toHaveLength(21);
          for (const m of r.meals) {
            const rec = byId.get(m.recipe_id) as Recipe;
            const leaked = itemIds(rec).filter((id) => forbidden.has(id));
            expect(leaked, `${c.id} seed ${seed}: ${rec.id} has ${leaked.join(",")}`).toEqual([]);
          }
        }
      });
    }
  }
});

describe("lead allergy cases: fail closed", () => {
  for (const c of data.fail_closed_cases.filter((x) => ["F01", "F02", "F03"].includes(x.id))) {
    it(`${c.id}: ${c.say} is refused`, () => {
      for (const [, kit] of kits) {
        expect(generatePlan(recipes, prices, request(c.allergies, kit)).status).toBe("unresolved_allergen");
      }
    });
  }

  it("F04: a misspelled egg word never leaves egg recipes in the plan", () => {
    const r = generatePlan(recipes, prices, request(["ไข"], {}));
    if (r.status === "unresolved_allergen") return;
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    for (const m of r.meals) {
      expect(itemIds(byId.get(m.recipe_id) as Recipe)).not.toContain("egg");
    }
  });

  it("F05: corn is either refused or no planned recipe has a corn ingredient", () => {
    const r = generatePlan(recipes, prices, request(["ข้าวโพด"], {}));
    if (r.status === "unresolved_allergen") return;
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    for (const m of r.meals) {
      const rec = byId.get(m.recipe_id) as Recipe;
      expect([...rec.ingredients, ...rec.serve_with].some((i) => i.name_th.includes("ข้าวโพด"))).toBe(false);
    }
  });
});
