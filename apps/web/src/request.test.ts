import { describe, expect, it } from "vitest";
import { buildRequest, DEFAULT_FORM } from "./request.ts";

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
    [{ people: "0" }, "people"],
    [{ people: "2.5" }, "people"],
    [{ people: "21" }, "people"],
    [{ days: "15" }, "days"],
    [{ days: "-1" }, "days"],
  ])("rejects %j", (patch, field) => {
    const r = buildRequest({ ...DEFAULT_FORM, ...patch });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[field as "budget"]).toBe(true);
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
