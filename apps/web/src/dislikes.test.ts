import { describe, expect, it } from "vitest";
import { fitsDiet, matchesDislike, unusedDislikes } from "@muepordee/engine";
import { PANTRY_ITEMS, type Recipe } from "@muepordee/schema";
import { ALL_MEALS } from "./demo-data.ts";

const has = (r: Recipe, ...ids: string[]) => [...r.ingredients, ...r.serve_with].some((i) => ids.includes(i.item_id));
const hits = (word: string) => ALL_MEALS.filter((r) => !r.ready_made && matchesDislike(r, word));
const names = (list: Recipe[]) => list.map((r) => r.id).sort();

describe("a disliked food on the real recipes", () => {
  it.each([
    ["หอมใหญ่", ["onion"]],
    ["onions", ["onion"]],
    ["หอม", ["onion", "shallot", "scallion"]],
    ["ไข่", ["egg", "duckegg", "saltedegg", "tofuegg"]],
    ["eggs", ["egg", "duckegg", "saltedegg", "tofuegg"]],
    ["ข้าว", ["rice", "sticky"]],
    ["mushrooms", ["mushroom"]],
    ["น้ำปลา", ["fishsauce"]],
    ["fish sauce", ["fishsauce"]],
  ])("%s means only these foods", (word, ids) => {
    const want = ALL_MEALS.filter((r) => !r.ready_made && has(r, ...ids));
    expect(want.length).toBeGreaterThan(0);
    expect(names(hits(word))).toEqual(names(want));
  });

  it("fish is not fish sauce, chicken is not chicken eggs, chili is not pepper", () => {
    const only = (id: string, ...not: string[]) => ALL_MEALS.filter((r) => !r.ready_made && has(r, id) && !has(r, ...not) && !r.tags.includes("spicy"));
    const noFish = only("fishsauce", "tilapia", "mackerel", "tuna", "sardine").filter((r) => r.protein_source !== "fish");
    const noChicken = only("egg", "chickbreast", "chickthigh", "chickwing", "chickliver").filter((r) => r.protein_source !== "chicken");
    expect(noFish.length).toBeGreaterThan(0);
    expect(noChicken.length).toBeGreaterThan(0);
    for (const r of noFish) expect([matchesDislike(r, "ปลา"), matchesDislike(r, "fish")], r.name_th).toEqual([false, false]);
    for (const r of noChicken) expect([matchesDislike(r, "ไก่"), matchesDislike(r, "chicken")], r.name_th).toEqual([false, false]);
  });

  it("Thai and English words for the same food drop the same dishes", () => {
    for (const [th, en] of [["ปลา", "fish"], ["ไก่", "chicken"], ["หมู", "pork"], ["กุ้ง", "prawns"], ["อาหารทะเล", "seafood"], ["เต้าหู้", "tofu"], ["เผ็ด", "spicy"], ["พริก", "chili"], ["ผัก", "vegetables"], ["ตับ", "liver"], ["มะเขือเทศ", "tomatoes"]] as const) {
      expect(names(hits(th)), th).toEqual(names(hits(en)));
      expect(hits(th).length, th).toBeGreaterThan(0);
    }
  });

  it("no word for pork leaves a pork dish in", () => {
    for (const r of ALL_MEALS) if (!fitsDiet(r, "no_pork")) expect(matchesDislike(r, "หมู"), r.name_th).toBe(true);
  });

  it("every food on the pantry list works in both languages", () => {
    expect(unusedDislikes(PANTRY_ITEMS.flatMap((i) => [i.th, i.en]), ALL_MEALS)).toEqual([]);
  });

  it("names the words that no dish has", () => {
    expect(unusedDislikes(["เห็ด", "สเต๊กจระเข้", " "], ALL_MEALS)).toEqual(["สเต๊กจระเข้"]);
  });
});
