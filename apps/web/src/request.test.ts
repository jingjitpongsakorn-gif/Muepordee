import { describe, expect, it } from "vitest";
import { RECIPES } from "./demo-data.ts";
import { buildRequest, DEFAULT_FORM, joinPicks, splitPicks, suggestBudget, unknownAllergies, updateForm } from "./request.ts";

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
  it("uses the dorm kit by default and no appliance limit for a full kitchen", () => {
    const dorm = buildRequest(DEFAULT_FORM);
    expect(dorm.ok && dorm.request.constraints?.appliances).toEqual(["microwave", "rice_cooker"]);
    const full = buildRequest({ ...DEFAULT_FORM, kit: "full" });
    expect(full.ok && full.request.constraints?.appliances).toBeUndefined();
  });
  it("passes the vegetarian choice and ignores unknown diets", () => {
    const veg = buildRequest({ ...DEFAULT_FORM, diet: "vegetarian" });
    expect(veg.ok && veg.request.constraints?.diet).toBe("vegetarian");
    const pork = buildRequest({ ...DEFAULT_FORM, diet: "no_pork" });
    expect(pork.ok && pork.request.constraints?.diet).toBe("no_pork");
    const odd = buildRequest({ ...DEFAULT_FORM, diet: "keto" as never });
    expect(odd.ok && odd.request.constraints?.diet).toBe("any");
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
  it("is never zero", () => {
    expect(suggestBudget({ adults: "1", children: "0", days: "1" }, 1)).toBe(50);
    expect(suggestBudget({ adults: "x", children: "0", days: "1" })).toBe(700);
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
