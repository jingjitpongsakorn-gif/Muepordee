import { describe, expect, it } from "vitest";
import type { Recipe } from "@muepordee/schema";
import { estimateMealSatang, explainPlan } from "./explain.ts";
import { DORM_KIT } from "./constraints.ts";
import { generatePlan } from "./plan.ts";
import { loadRecipes, samplePriceBook } from "./test-fixtures.ts";

const recipes = loadRecipes();
const prices = samplePriceBook(recipes); // SAMPLE prices, tests only
const byId = new Map(recipes.map((r) => [r.id, r]));

function plan(constraints = {}) {
  const r = generatePlan(recipes, prices, { budget_thb: 3000, people: 2, days: 7, meals_per_day: 2, seed: 4, constraints });
  if (r.status !== "ok") throw new Error(r.status);
  return r;
}

describe("explainPlan", () => {
  it("gives one explanation per planned meal, in order, with Thai and English text", () => {
    const r = plan();
    const ex = explainPlan(r.meals, byId, prices, 2);
    expect(ex).toHaveLength(r.meals.length);
    ex.forEach((e, i) => {
      expect(e.recipe_id).toBe((r.meals[i] as (typeof r.meals)[number]).recipe_id);
      for (const reason of e.reasons) {
        expect(reason.text_th.length).toBeGreaterThan(0);
        expect(reason.text_en.length).toBeGreaterThan(0);
      }
    });
  });

  it("reasons are facts: cheap means at or below the median, quick means 20 minutes or less", () => {
    const r = plan();
    const ex = explainPlan(r.meals, byId, prices, 2);
    const costs = r.meals.map((m) => estimateMealSatang(byId.get(m.recipe_id) as Recipe, 2, prices)).sort((a, b) => a - b);
    const median = costs[Math.floor((costs.length - 1) / 2)] as number;
    for (const e of ex) {
      const rec = byId.get(e.recipe_id) as Recipe;
      for (const reason of e.reasons) {
        if (reason.code === "cheap") expect(estimateMealSatang(rec, 2, prices)).toBeLessThanOrEqual(median);
        if (reason.code === "quick") expect(rec.time_minutes.total).toBeLessThanOrEqual(20);
      }
    }
  });

  it("price sentences carry the estimate label", () => {
    const r = plan();
    const cheap = explainPlan(r.meals, byId, prices, 2).flatMap((e) => e.reasons).filter((x) => x.code === "cheap");
    expect(cheap.length).toBeGreaterThan(0);
    for (const c of cheap) expect(c.text_th).toContain("ราคาประมาณ");
  });

  it("mentions the allergy filter only when allergies were set, and always says to read labels", () => {
    const withAllergy = plan({ allergies: ["กุ้ง"], appliances: [...DORM_KIT] });
    const texts = explainPlan(withAllergy.meals, byId, prices, 2, { allergies: ["กุ้ง"], appliances: [...DORM_KIT] })
      .flatMap((e) => e.reasons).filter((x) => x.code === "fits_limits");
    expect(texts.length).toBe(withAllergy.meals.length);
    for (const t of texts) expect(t.text_th).toContain("อ่านฉลาก");
    const none = explainPlan(plan().meals, byId, prices, 2).flatMap((e) => e.reasons);
    expect(none.some((x) => x.code === "fits_limits")).toBe(false);
  });

  it("is deterministic", () => {
    const r = plan();
    expect(explainPlan(r.meals, byId, prices, 2)).toEqual(explainPlan(r.meals, byId, prices, 2));
  });

  it("handles an empty plan", () => {
    expect(explainPlan([], byId, prices, 1)).toEqual([]);
  });
});
