import { describe, expect, it } from "vitest";
import { RECIPES } from "./demo-data.ts";
import { buildRequest, DEFAULT_FORM, joinPicks, KIT_PRESETS, splitPicks, styleOf, suggestBudget, toggleTool, unknownAllergies, updateForm } from "./request.ts";

describe("buildRequest", () => {
  it("builds a request from the defaults", () => {
    const r = buildRequest(DEFAULT_FORM);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.request).toMatchObject({ budget_thb: 700, people: 1, days: 7, meals_per_day: 2 });
      expect(r.request.constraints?.allergies).toEqual([]);
    }
  });
  it("splits allergies and dislikes and trims", () => {
    const r = buildRequest({ ...DEFAULT_FORM, allergies: " กะปิ, egg ,", dislikes: "หมู、เห็ด" });
    expect(r.ok && r.request.constraints?.allergies).toEqual(["กะปิ", "egg"]);
    expect(r.ok && r.request.constraints?.dislikes).toEqual(["หมู", "เห็ด"]);
  });
  it.each([
    [{ budget: "" }, "budget"],
    [{ budget: "0" }, "budget"],
    [{ budget: "abc" }, "budget"],
    [{ adults: "0" }, "people"],
    [{ adults: "0", children: "2" }, "people"],
    [{ adults: "2.5" }, "people"],
    [{ adults: "21" }, "people"],
    [{ adults: "15", children: "6" }, "people"],
    [{ children: "-1" }, "people"],
    [{ days: "15" }, "days"],
    [{ days: "-1" }, "days"],
  ])("rejects %j", (patch, field) => {
    const r = buildRequest({ ...DEFAULT_FORM, ...patch });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[field as "budget"]).toBe(true);
  });
  it("sends adults and children as one head count plus the number of children", () => {
    const r = buildRequest({ ...DEFAULT_FORM, adults: "2", children: "3" });
    expect(r.ok && r.request).toMatchObject({ people: 5, children: 3 });
    const none = buildRequest(DEFAULT_FORM);
    expect(none.ok && "children" in none.request).toBe(false);
  });
  it("sends exactly the kitchen tools that are ticked", () => {
    const tools = (kit: string) => {
      const r = buildRequest({ ...DEFAULT_FORM, kit });
      return r.ok && r.request.constraints?.tools;
    };
    expect(tools(DEFAULT_FORM.kit)).toEqual(["rice_cooker", "microwave"]);
    expect(tools(KIT_PRESETS.full)).toEqual(["pan", "pot", "rice_cooker", "microwave", "kettle"]);
    expect(tools(KIT_PRESETS.noStove)).toEqual(["rice_cooker", "microwave", "kettle", "electric_pan"]);
    expect(tools("")).toEqual([]);
    expect(tools("wok,pan")).toEqual(["pan"]);
  });
  it("adds and removes one tool, and reaches a preset by hand", () => {
    const pan = toggleTool(KIT_PRESETS.dorm, "pan");
    expect(pan).toBe("pan,rice_cooker,microwave");
    expect(toggleTool(pan, "pan")).toBe(KIT_PRESETS.dorm);
    expect(toggleTool(toggleTool(pan, "kettle"), "pot")).toBe(KIT_PRESETS.full);
  });
  it("sends the cooking style only when one is picked", () => {
    const soup = buildRequest({ ...DEFAULT_FORM, style: "soup" });
    expect(soup.ok && soup.request.constraints?.cook_style).toBe("soup");
    const any = buildRequest(DEFAULT_FORM);
    expect(any.ok && any.request.constraints).not.toHaveProperty("cook_style");
    expect(styleOf({ style: "odd" as never, days: "7" })).toBe("any");
  });
  it("asks for frozen meals only when the user does, and never sends the store", () => {
    const off = buildRequest(DEFAULT_FORM);
    expect(off.ok && off.request.constraints).not.toHaveProperty("ready_made");
    const on = buildRequest({ ...DEFAULT_FORM, ready: "yes", store: "makro" });
    expect(on.ok && on.request.constraints?.ready_made).toBe(true);
    expect(JSON.stringify(on)).not.toContain("makro");
  });
  it("takes any number of days from 1 to 14", () => {
    for (let n = 1; n <= 14; n++) {
      const r = buildRequest({ ...DEFAULT_FORM, days: String(n) });
      expect(r.ok && r.request.days).toBe(n);
    }
  });
  it("ignores cook once, eat for days in a plan for one day", () => {
    expect(styleOf({ style: "batch", days: "1" })).toBe("any");
    expect(styleOf({ style: "batch", days: "2" })).toBe("batch");
  });
  it("passes the vegetarian choice and ignores unknown diets", () => {
    const veg = buildRequest({ ...DEFAULT_FORM, diet: "vegetarian" });
    expect(veg.ok && veg.request.constraints?.diet).toBe("vegetarian");
    const pork = buildRequest({ ...DEFAULT_FORM, diet: "no_pork" });
    expect(pork.ok && pork.request.constraints?.diet).toBe("no_pork");
    const odd = buildRequest({ ...DEFAULT_FORM, diet: "keto" as never });
    expect(odd.ok && odd.request.constraints?.diet).toBe("any");
  });
  it("takes one to five meals a day", () => {
    for (const n of [1, 2, 3, 4, 5]) {
      const r = buildRequest({ ...DEFAULT_FORM, meals: String(n) });
      expect(r.ok && r.request.meals_per_day).toBe(n);
    }
  });
  it("falls back to 2 meals for odd values", () => {
    const r = buildRequest({ ...DEFAULT_FORM, meals: "9" });
    expect(r.ok && r.request.meals_per_day).toBe(2);
  });
});

describe("suggested budget", () => {
  it("follows people and days until the user sets a number", () => {
    const family = updateForm(updateForm(DEFAULT_FORM, { adults: "2" }), { children: "2" });
    expect(family.budget).toBe("2100"); // 3 portions x 7 days x 100
    expect(updateForm(family, { days: "3" }).budget).toBe("900");
    const own = updateForm(family, { budget: "1234" });
    expect(updateForm(own, { days: "3" }).budget).toBe("1234");
  });
  it("adds a little for snacks only", () => {
    expect(updateForm(DEFAULT_FORM, { meals: "3" }).budget).toBe("700");
    expect(updateForm(DEFAULT_FORM, { meals: "4" }).budget).toBe("750");
    expect(updateForm(DEFAULT_FORM, { meals: "5" }).budget).toBe("850");
  });
  it("is never zero", () => {
    expect(suggestBudget({ adults: "1", children: "0", days: "1", meals: "2" }, 1)).toBe(50);
    expect(suggestBudget({ adults: "x", children: "0", days: "1", meals: "2" })).toBe(700);
  });
});

describe("allergy and dislike picks", () => {
  it("splits saved words into buttons and typed text, and joins them back", () => {
    const s = splitPicks("ไข่, กะปิ, ปลา", ["ไข่", "ปลา", "กุ้ง"]);
    expect(s).toEqual({ picked: ["ไข่", "ปลา"], typed: "กะปิ" });
    expect(joinPicks(s.picked, s.typed)).toBe("ไข่, ปลา, กะปิ");
    expect(joinPicks(["ไข่"], "ไข่, ")).toBe("ไข่");
  });
  it("reports allergy words the engine cannot check", () => {
    expect(unknownAllergies("ไข่, ปลา", RECIPES)).toEqual([]);
    expect(unknownAllergies("ไข่, นม, ถั่วลิสง", RECIPES)).toEqual(["นม", "ถั่วลิสง"]);
  });
});
