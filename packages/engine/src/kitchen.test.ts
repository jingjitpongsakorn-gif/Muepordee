import { describe, expect, it } from "vitest";
import type { CookStyle, KitchenTool, PlanRequest, Recipe } from "@muepordee/schema";
import { batchDays, batchRounds, COOK_STYLES, fitsTools, KITCHEN_TOOLS, kitchenNeeds, matchesStyle, MAX_BATCH_DAYS, toolNeeds } from "./kitchen.ts";
import { generatePlan } from "./plan.ts";
import { loadRecipes, samplePriceBook } from "./test-fixtures.ts";

const RECIPES = loadRecipes();
const PRICES = samplePriceBook(RECIPES);
const BY_ID = new Map(RECIPES.map((r) => [r.id, r]));
const DORM: KitchenTool[] = ["rice_cooker", "microwave"];
const recipe = (id: string) => {
  const r = BY_ID.get(id);
  if (!r) throw new Error(`no recipe ${id}`);
  return r;
};

const needsPan = (r: Recipe) => toolNeeds(r).some((g) => g.every((x) => x === "pan" || x === "electric_pan"));

function plan(style: CookStyle | undefined, over: Partial<PlanRequest> = {}, tools: KitchenTool[] = DORM) {
  const r = generatePlan(RECIPES, PRICES, {
    budget_thb: 3000, people: 1, days: 7, meals_per_day: 2, seed: 1,
    ...over,
    constraints: { tools, ...(style ? { cook_style: style } : {}), ...over.constraints },
  });
  if (r.status !== "ok") throw new Error(`expected ok, got ${r.status}`);
  return r;
}

describe("kitchen tools", () => {
  it("lets a full kitchen cook every recipe", () => {
    expect(RECIPES.filter((r) => !fitsTools(r, KITCHEN_TOOLS))).toEqual([]);
  });
  it("tells a pan from a pot", () => {
    expect(fitsTools(recipe("m_tofusoup"), ["pot"])).toBe(true);
    expect(fitsTools(recipe("m_tofusoup"), ["pan"])).toBe(false);
    expect(fitsTools(recipe("m_tunafried"), ["pot"])).toBe(false);
    expect(fitsTools(recipe("m_tunafried"), ["pan", "rice_cooker"])).toBe(true);
  });
  it("never offers a fried or stir-fried dish to a kitchen without a pan", () => {
    // A roasted wing is fine without a pan. Anything else that needs one is not.
    const without = KITCHEN_TOOLS.filter((x) => x !== "pan" && x !== "electric_pan");
    const wrong = RECIPES.filter((r) => fitsTools(r, without) && /^(ผัด|ข้าวผัด|ไข่เจียว|ไข่ดาว)/.test(r.name_th) && needsPan(r));
    expect(wrong).toEqual([]);
    expect(fitsTools(recipe("b_friedrice"), without)).toBe(false);
  });
  it("needs something to cook the rice that goes with a dish", () => {
    for (const r of RECIPES.filter((x) => x.serve_with.some((i) => i.item_id === "rice"))) {
      expect(fitsTools(r, ["pan", "microwave", "kettle"]), r.id).toBe(false);
    }
  });
  it("offers no tool without an effect: each one opens up dishes in some small kitchen", () => {
    const count = (tools: KitchenTool[]) => RECIPES.filter((r) => fitsTools(r, tools)).length;
    const kitchens: KitchenTool[][] = [[], ["rice_cooker"], DORM];
    for (const tool of KITCHEN_TOOLS) {
      expect(Math.max(...kitchens.map((k) => count([...new Set([...k, tool])]) - count(k))), tool).toBeGreaterThan(0);
    }
  });
  it("never makes a kitchen worse by adding a tool", () => {
    for (const tool of KITCHEN_TOOLS) {
      for (const r of RECIPES.filter((x) => fitsTools(x, DORM))) expect(fitsTools(r, [...DORM, tool]), r.id).toBe(true);
    }
  });
  it("roasts whole pieces in dry heat, but no stir-fry", () => {
    for (const tool of ["air_fryer", "oven", "grill"] as const) {
      expect(fitsTools(recipe("m_wing"), [tool, "rice_cooker"]), tool).toBe(true);
      expect(fitsTools(recipe("m_friedriceall"), [tool, "rice_cooker"]), tool).toBe(false);
    }
    expect(fitsTools(recipe("m_chickfried"), ["grill", "rice_cooker"])).toBe(false); // the flour sticks
  });
  it("keeps eggs that must be boiled and seafood out of the slow cooker", () => {
    const slow = RECIPES.filter((r) => kitchenNeeds(r).dish.some((g) => g.includes("slow_cooker")));
    expect(slow.length).toBeGreaterThan(3);
    for (const r of slow) expect(r.ingredients.some((i) => /^egg$|shrimp|tilapia|squid/.test(i.item_id)), r.id).toBe(false);
  });
  it("only plans dishes a new kitchen can make", () => {
    const tools: KitchenTool[] = ["multi_cooker", "air_fryer"];
    for (let seed = 0; seed < 5; seed++) {
      for (const m of plan(undefined, { seed }, tools).meals) expect(fitsTools(recipe(m.recipe_id), tools), m.recipe_id).toBe(true);
    }
  });
  it("only plans dishes the kitchen can make, over many seeds", () => {
    for (let seed = 0; seed < 25; seed++) {
      for (const m of plan(undefined, { seed }).meals) expect(fitsTools(recipe(m.recipe_id), DORM), m.recipe_id).toBe(true);
    }
  });
  it("still plans with no heat at all", () => {
    for (const m of plan(undefined, {}, []).meals) expect(toolNeeds(recipe(m.recipe_id))).toEqual([]);
  });
  it("refuses unknown tools and styles", () => {
    const base = { budget_thb: 900, people: 1, days: 2, meals_per_day: 1 as const, seed: 1 };
    expect(generatePlan(RECIPES, PRICES, { ...base, constraints: { tools: ["wok" as KitchenTool] } }).status).toBe("invalid_request");
    expect(generatePlan(RECIPES, PRICES, { ...base, constraints: { cook_style: "raw" as CookStyle } }).status).toBe("invalid_request");
  });
});

describe("cooking style", () => {
  it("has real dishes for every style, also in a dorm", () => {
    for (const style of COOK_STYLES) {
      const dishes = RECIPES.filter((r) => r.meal_type === "main" && matchesStyle(r, style) && fitsTools(r, DORM));
      expect(dishes.length, style).toBeGreaterThanOrEqual(10);
    }
  });
  it("easy is rice cooked in the pot with everything else, never rice on the side", () => {
    const easy = RECIPES.filter((r) => matchesStyle(r, "easy"));
    expect(easy.map((r) => r.id).sort()).toEqual([
      "m_dk_chickgingerrice",
      "m_rc_chickgarlic",
      "m_rc_eggcarrot",
      "m_rc_meatballchoy",
      "m_rc_mushroomrice",
      "m_rc_porkmushroom",
      "m_rc_porksoy",
      "m_rc_pumpkinchick",
      "m_rc_sardinetom",
      "m_rc_shrimpcarrot",
      "m_rc_tilapiaginger",
      "m_rc_tofuveg",
      "m_rc_tunacorn",
      ...Array.from({ length: 14 }, (_, i) => `m_v_${244 + i}`),
    ]);
    for (const r of easy) {
      expect(r.name_th, r.id).toMatch(/^ข้าวหุง/);
      expect(r.ingredients.some((i) => i.item_id === "rice"), r.id).toBe(true);
      expect(r.serve_with, r.id).toEqual([]);
      expect(fitsTools(r, ["rice_cooker"]), r.id).toBe(true);
    }
  });
  it("follows easy over many seeds with variety", () => {
    for (let seed = 0; seed < 15; seed++) {
      const r = plan("easy", { seed });
      expect(r.style?.matched).toBeGreaterThanOrEqual(12);
      expect(new Set(r.meals.map((m) => m.recipe_id)).size).toBeGreaterThanOrEqual(10);
    }
  });
  it("never calls a fried dish one-pot, soup or good for several days", () => {
    for (const r of RECIPES.filter((x) => needsPan(x))) {
      for (const style of COOK_STYLES) expect(matchesStyle(r, style), `${r.id} ${style}`).toBe(false);
    }
  });
  it("keeps seafood out of the big pot", () => {
    for (const r of RECIPES.filter((x) => matchesStyle(x, "batch"))) {
      expect(r.ingredients.some((i) => /shrimp|squid|tilapia|mackerel|tuna|sardine/.test(i.item_id)), r.id).toBe(false);
    }
  });
  it("follows soup and one-pot over many seeds", () => {
    for (let seed = 0; seed < 15; seed++) {
      expect(plan("soup", { seed }).style?.matched).toBeGreaterThanOrEqual(9);
      expect(plan("one_pot", { seed }).style?.matched).toBeGreaterThanOrEqual(12);
    }
  });
  it("reports nothing when no style is asked for", () => {
    expect(plan(undefined).style).toBeUndefined();
  });
  it("says when nothing fits the style and still makes a plan", () => {
    const r = plan("batch", {}, ["pan"]);
    expect(r.style).toEqual({ id: "batch", matched: 0 });
    expect(r.meals).toHaveLength(14);
  });
});

describe("cook once, eat for days", () => {
  it("splits the days into rounds of at most three", () => {
    for (let days = 1; days <= 14; days++) {
      const rounds = batchRounds(days);
      expect(rounds).toHaveLength(days);
      for (const n of new Set(rounds)) expect(rounds.filter((x) => x === n).length).toBeLessThanOrEqual(MAX_BATCH_DAYS);
      expect(rounds).toEqual([...rounds].sort((a, b) => a - b));
    }
  });
  it("repeats the same keeping dish through a round and never longer", () => {
    for (let seed = 0; seed < 15; seed++) {
      const { meals } = plan("batch", { seed });
      const rounds = batchRounds(7);
      for (const m of meals) {
        expect(matchesStyle({ id: m.recipe_id }, "batch")).toBe(true);
        const { first, last } = batchDays(meals, m);
        expect(last - first + 1).toBe(rounds.filter((x) => x === rounds[m.day]).length);
      }
    }
  });
  it("buys enough for every day of the pot", () => {
    const { meals, shopping, total_thb } = plan("batch");
    const need = new Map<string, number>();
    for (const m of meals) for (const i of [...recipe(m.recipe_id).ingredients, ...recipe(m.recipe_id).serve_with]) need.set(i.item_id, (need.get(i.item_id) ?? 0) + i.grams);
    for (const line of shopping.lines) expect(line.grams_needed).toBeCloseTo(need.get(line.item_id) ?? -1, 3);
    expect(total_thb).toBeLessThanOrEqual(3000);
  });
  it("keeps breakfast fresh", () => {
    const { meals } = plan("batch", { meals_per_day: 3 });
    for (const m of meals.filter((x) => x.meal_type === "breakfast")) expect(batchDays(meals, m)).toEqual({ first: m.day, last: m.day });
  });
  it.each(COOK_STYLES)("never lets the style %s bring back an allergen", (style) => {
    for (let seed = 0; seed < 10; seed++) {
      for (const m of plan(style, { seed, constraints: { tools: DORM, cook_style: style, allergies: ["egg"] } }).meals) {
        expect(recipe(m.recipe_id).ingredients.some((i) => i.item_id === "egg"), m.recipe_id).toBe(false);
      }
    }
  });
  it("fills the rest of the round with a kept meal", () => {
    const { meals } = plan("batch", { locked: [{ day: 1, slot: 0, recipe_id: "m_porkrib" }] });
    for (const day of [0, 1, 2]) expect(meals.find((m) => m.day === day && m.slot === 0)?.recipe_id).toBe("m_porkrib");
  });
});
