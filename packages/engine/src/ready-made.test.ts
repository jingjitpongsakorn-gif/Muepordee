import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseRecipes, type PlanConstraints, type PlanRequest } from "@muepordee/schema";
import { explainPlan } from "./explain.ts";
import { batchDays } from "./kitchen.ts";
import { generatePlan, type PlanResult } from "./plan.ts";
import { loadRecipes, samplePriceBook } from "./test-fixtures.ts";

const COOKED = loadRecipes();
const READY = parseRecipes(JSON.parse(readFileSync(new URL("../../../data/ready-made-sample.json", import.meta.url), "utf8")) as unknown);
const ALL = [...COOKED, ...READY];
const PRICES = samplePriceBook(ALL);
const READY_IDS = new Set(READY.map((r) => r.id));

const make = (constraints: PlanConstraints = {}, over: Partial<PlanRequest> = {}): PlanResult =>
  generatePlan(ALL, PRICES, {
    budget_thb: 3000, people: 1, days: 7, meals_per_day: 2, seed: 1,
    ...over,
    constraints: { tools: ["rice_cooker", "microwave"], ready_made: true, ...constraints },
  });
function ok(r: PlanResult) {
  if (r.status !== "ok") throw new Error(`expected ok, got ${r.status}`);
  return r;
}
const frozen = (r: PlanResult) => ok(r).meals.filter((m) => READY_IDS.has(m.recipe_id));

describe("frozen ready meals", () => {
  it("the sample file is marked as sample, has no prices and assumes every allergen", () => {
    const raw = readFileSync(new URL("../../../data/ready-made-sample.json", import.meta.url), "utf8");
    expect((JSON.parse(raw) as { sample: boolean }).sample).toBe(true);
    expect(raw).not.toMatch(/thb|baht|บาท|"price/i);
    for (const r of READY) {
      expect(r.ready_made, r.id).toBe(true);
      expect(r.vegetarian, r.id).toBe(false);
      expect([...r.allergens_conservative].sort(), r.id).toEqual(["egg", "fish", "gluten", "shellfish", "soy"]);
      for (const i of r.ingredients) expect(i.name_th, r.id).toContain("(ตัวอย่าง)");
    }
  });
  it("is off unless the user asks, and then the plan is the same as without the file", () => {
    const off = make({ ready_made: false });
    expect(frozen(off)).toEqual([]);
    const without = generatePlan(COOKED, PRICES, { budget_thb: 3000, people: 1, days: 7, meals_per_day: 2, seed: 1, constraints: { tools: ["rice_cooker", "microwave"] } });
    expect(ok(off).meals).toEqual(ok(without).meals);
  });
  it("adds one main meal for every three days or part of it", () => {
    for (const [days, n] of [[1, 1], [2, 1], [3, 1], [4, 2], [7, 3], [14, 5]] as const) {
      for (let seed = 0; seed < 4; seed++) {
        const found = frozen(make({}, { days, seed, budget_thb: 6000 }));
        expect(found, `${days} days`).toHaveLength(n);
        expect(found.every((m) => m.meal_type === "main")).toBe(true);
      }
    }
  });
  it("is never planned for anyone with an allergy, whatever the allergy", () => {
    for (const word of ["egg", "ไข่", "กุ้ง", "fish", "soy", "wheat"]) {
      for (let seed = 0; seed < 5; seed++) {
        const r = make({ allergies: [word] }, { seed });
        if (r.status === "ok") expect(frozen(r), word).toEqual([]);
      }
    }
    expect(make({ allergies: ["peanut"] }).status).toBe("unresolved_allergen");
  });
  it("refuses a kept frozen meal once there is an allergy", () => {
    const m = frozen(make())[0]!;
    const locked = [{ day: m.day, slot: m.slot, recipe_id: m.recipe_id }];
    expect(frozen(make({}, { locked }))).toContainEqual(m);
    expect(make({ allergies: ["egg"] }, { locked }).status).toBe("invalid_request");
  });
  it("needs a microwave, and stays out of a vegetarian plan", () => {
    expect(frozen(make({ tools: ["pan", "pot", "rice_cooker"] }))).toEqual([]);
    expect(frozen(make({ diet: "vegetarian" }))).toEqual([]);
    for (const m of frozen(make({ diet: "no_pork" }))) expect(READY.find((r) => r.id === m.recipe_id)?.protein_source).not.toBe("pork");
  });
  it("does not split a big pot", () => {
    const { meals } = ok(make({ cook_style: "batch" }));
    for (const m of meals.filter((x) => x.slot === 0)) expect(batchDays(meals, m).last).toBeGreaterThanOrEqual(m.day);
    expect(meals.filter((m) => READY_IDS.has(m.recipe_id))).toHaveLength(3);
  });
  it("swaps a frozen meal for another frozen meal", () => {
    const base = ok(make());
    const m = frozen(base)[0]!;
    const locked = base.meals.filter((x) => x !== m).map((x) => ({ day: x.day, slot: x.slot, recipe_id: x.recipe_id }));
    const next = ok(make({}, { locked, exclude_recipe_ids: [m.recipe_id] })).meals.find((x) => x.day === m.day && x.slot === m.slot);
    expect(next?.recipe_id).not.toBe(m.recipe_id);
    expect(READY_IDS.has(next!.recipe_id)).toBe(true);
  });
  it("does not call a frozen meal quick to cook", () => {
    const { meals } = ok(make());
    const why = explainPlan(meals, new Map(ALL.map((r) => [r.id, r])), PRICES, 1);
    meals.forEach((m, i) => {
      if (READY_IDS.has(m.recipe_id)) expect(JSON.stringify(why[i])).not.toMatch(/quick|0 min|0 นาที/i);
    });
  });
  it("refuses an odd value", () => {
    expect(make({ ready_made: "yes" as never }).status).toBe("invalid_request");
  });
});
