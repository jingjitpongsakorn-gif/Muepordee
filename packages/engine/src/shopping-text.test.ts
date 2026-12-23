import { describe, expect, it } from "vitest";
import type { ShoppingList } from "@muepordee/schema";
import { ESTIMATE_LABEL_TH, formatBaht, formatGrams, shoppingLineText, shoppingListText } from "./shopping-text.ts";
import { generatePlan } from "./plan.ts";
import { loadRecipes, samplePriceBook } from "./test-fixtures.ts";

describe("formatGrams", () => {
  it("uses grams under 1 kg and kilograms from 1 kg", () => {
    expect(formatGrams(350)).toBe("350 ก.");
    expect(formatGrams(12.34)).toBe("12.3 ก.");
    expect(formatGrams(1000)).toBe("1 กก.");
    expect(formatGrams(1500)).toBe("1.5 กก.");
  });
});

describe("formatBaht", () => {
  it("drops trailing zeros on whole baht and keeps two digits otherwise", () => {
    expect(formatBaht(45)).toBe("45");
    expect(formatBaht(45.5)).toBe("45.50");
    expect(formatBaht(1451)).toBe("1,451");
  });
});

const list: ShoppingList = {
  lines: [
    { item_id: "rice", name_th: "ข้าวหอมมะลิ", grams_needed: 600, packs: 1, pack_grams: 1000, cost_thb: 40, leftover_grams: 400 },
    { item_id: "egg", name_th: "ไข่ไก่", grams_needed: 300, packs: 1, pack_grams: 500, cost_thb: 35.5, leftover_grams: 200 },
  ],
  total_thb: 75.5,
};

describe("shopping list text", () => {
  it("one line shows packs, need and an estimated price", () => {
    expect(shoppingLineText(list.lines[0] as ShoppingList["lines"][number])).toBe(
      "ข้าวหอมมะลิ: 1 แพ็ก × 1 กก. (ต้องใช้ 600 ก.) ~40 บาท",
    );
  });

  it("the copied text labels the total as an estimate and ticks checked items", () => {
    const text = shoppingListText(list, new Set(["egg"]));
    expect(text).toContain("☐ ข้าวหอมมะลิ");
    expect(text).toContain("☑ ไข่ไก่");
    expect(text.split("\n").at(-1)).toBe(`รวม ~75.50 บาท (${ESTIMATE_LABEL_TH})`);
    expect(ESTIMATE_LABEL_TH).toBe("ราคาประมาณ");
  });

  it("works on a real plan: one row per item plus the total", () => {
    const recipes = loadRecipes();
    const r = generatePlan(recipes, samplePriceBook(recipes), { budget_thb: 3000, people: 1, days: 3, meals_per_day: 2, seed: 3 });
    if (r.status !== "ok") throw new Error(r.status);
    const lines = shoppingListText(r.shopping).split("\n");
    expect(lines).toHaveLength(r.shopping.lines.length + 1);
  });
});
