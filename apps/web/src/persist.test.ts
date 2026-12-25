import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { generatePlan } from "@muepordee/engine";
import { clearState, decodeState, loadState, restorePlan, saveState, type SavedState } from "./persist.ts";
import { demoPriceBook, RECIPES } from "./demo-data.ts";
import { buildRequest, DEFAULT_FORM } from "./request.ts";

const prices = demoPriceBook(RECIPES);
const built = buildRequest({ ...DEFAULT_FORM, budget: "1500", allergies: "ไข่" });
if (!built.ok) throw new Error("form should be valid");
const plan = generatePlan(RECIPES, prices, built.request);
if (plan.status !== "ok") throw new Error("plan should be ok");
const state: SavedState = {
  version: 1,
  form: { ...DEFAULT_FORM, budget: "1500", allergies: "ไข่" },
  request: built.request,
  meals: plan.meals.map((m) => ({ day: m.day, slot: m.slot, recipe_id: m.recipe_id })),
  locks: ["0/0"],
  checked: ["rice"],
};

describe("saved plan", () => {
  it("restores exactly the same meals and total", () => {
    const back = restorePlan(RECIPES, prices, state);
    expect(back.status).toBe("ok");
    if (back.status !== "ok") return;
    expect(back.meals).toEqual(plan.meals);
    expect(back.total_thb).toBe(plan.total_thb);
  });
  it("re-checks allergies: a tampered save with an egg recipe is refused", () => {
    const egg = RECIPES.find((r) => r.meal_type === "main" && r.ingredients.some((i) => i.item_id === "egg") && r.appliances.some((a) => a === "microwave" || a === "rice_cooker"))!;
    const bad: SavedState = { ...state, meals: [{ day: 0, slot: 0, recipe_id: egg.id }, ...state.meals.slice(1)] };
    expect(restorePlan(RECIPES, prices, bad).status).toBe("invalid_request");
  });
  it("decodes good data and rejects odd data", () => {
    expect(decodeState(JSON.parse(JSON.stringify(state)))).not.toBeNull();
    expect(decodeState(null)).toBeNull();
    expect(decodeState({ ...state, version: 2 })).toBeNull();
    expect(decodeState({ ...state, meals: [{ day: "x" }] })).toBeNull();
    expect(decodeState({ ...state, form: { budget: 5 } })).toBeNull();
  });
});

describe("plans saved by the first version", () => {
  it("reads the old people number as adults and keeps the allergies", () => {
    const { adults: _a, children: _c, ...rest } = state.form;
    void _a;
    void _c;
    const old = decodeState({ ...state, form: { ...rest, people: "3" } });
    expect(old?.form).toMatchObject({ adults: "3", children: "0", allergies: "ไข่" });
    expect(old?.form).not.toHaveProperty("people");
  });
  it("turns the old dorm and full kitchens into tools and adds the style", () => {
    const { style: _s, ...rest } = state.form;
    void _s;
    expect(decodeState({ ...state, form: { ...rest, kit: "dorm" } })?.form).toMatchObject({ kit: "rice_cooker,microwave", style: "any" });
    expect(decodeState({ ...state, form: { ...rest, kit: "full" } })?.form.kit).toBe("pan,pot,rice_cooker,microwave,kettle");
  });
});

describe("plans saved before frozen food and stores", () => {
  it("opens with both switched off", () => {
    const { ready: _r, store: _s, ...rest } = state.form;
    void _r;
    void _s;
    expect(decodeState({ ...state, form: rest })?.form).toMatchObject({ ready: "no", store: "", budget: "1500" });
  });
});

describe("IndexedDB store", () => {
  it("saves, loads and clears", async () => {
    expect(await loadState()).toBeNull();
    await saveState(state);
    expect(await loadState()).toEqual(state);
    await clearState();
    expect(await loadState()).toBeNull();
  });
});
