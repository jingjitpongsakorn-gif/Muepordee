import { describe, expect, it } from "vitest";
import { renderToString } from "preact-render-to-string";
import { RECIPES } from "./demo-data.ts";
import { COPY } from "./copy.ts";
import { RecipeView, scaleGrams } from "./RecipeView.tsx";
import { ShoppingChecklist } from "./ShoppingChecklist.tsx";
import type { ShoppingList } from "@muepordee/schema";

describe("scaleGrams", () => {
  it("scales per-person grams by people", () => {
    expect(scaleGrams(40, 3)).toBe(120);
    expect(scaleGrams(0.3, 2)).toBe(0.6);
  });
});

describe("RecipeView", () => {
  const recipe = RECIPES.find((r) => r.id === "b_riceegg")!;
  it("shows ingredients, steps and time in Thai", () => {
    const html = renderToString(<RecipeView recipe={recipe} lang="th" />);
    expect(html).toContain("ข้าวต้มไข่");
    expect(html).toContain("วัตถุดิบ");
    expect(html).toContain("วิธีทำ");
    expect(html).toContain("ต้มน้ำให้เดือด");
    expect(html).toContain("20 นาที");
  });
  it("shows half portions, for a plan with one child", () => {
    const html = renderToString(<RecipeView recipe={recipe} lang="th" initialPortions={1.5} />);
    expect(html).toContain("60 ก."); // 40 g rice x 1.5
  });
  it("starts with the portions from the plan", () => {
    const html = renderToString(<RecipeView recipe={recipe} lang="th" initialPortions={3} />);
    expect(html).toContain("120 ก."); // 40 g rice x 3
  });
  it("names only the tools the user has", () => {
    const wing = RECIPES.find((r) => r.id === "m_wing")!;
    const html = renderToString(<RecipeView recipe={wing} lang="th" tools={["air_fryer", "rice_cooker"]} />);
    expect(html).toContain("ทำอาหาร: หม้อทอดไร้น้ำมัน<br/>หุงข้าว: หม้อหุงข้าว");
    expect(html).toContain(COPY.th.toolTips.air_fryer);
    expect(html).toContain("74°C");
  });
  it("adds no machine advice when the recipe is cooked as written", () => {
    const wing = RECIPES.find((r) => r.id === "m_wing")!;
    expect(renderToString(<RecipeView recipe={wing} lang="en" tools={["pan", "rice_cooker"]} />)).not.toContain(COPY.en.toolTipSafe);
  });
  it("warns that the recipe has not been cooked yet", () => {
    expect(renderToString(<RecipeView recipe={recipe} lang="th" />)).toContain("ยังไม่ได้ลองทำจริง");
  });
});

describe("ShoppingChecklist", () => {
  const list: ShoppingList = {
    total_thb: 50,
    lines: [
      { item_id: "egg", name_th: "ไข่ไก่", grams_needed: 100, packs: 1, pack_grams: 500, cost_thb: 30, leftover_grams: 400 },
      { item_id: "rice", name_th: "ข้าว", grams_needed: 80, packs: 1, pack_grams: 1000, cost_thb: 20, leftover_grams: 920 },
    ],
  };
  it("lists items with checkboxes and the estimate label", () => {
    const html = renderToString(
      <ShoppingChecklist list={list} checked={new Set(["egg"])} lang="th" onToggle={() => {}} onCopy={() => {}} />,
    );
    expect(html).toContain("ไข่ไก่");
    expect(html).toContain("ราคาประมาณ");
    expect(html).toContain("คัดลอกรายการซื้อ");
    expect(html.match(/type="checkbox"/g)).toHaveLength(2);
    expect(html.match(/checked/g)?.length).toBe(1);
    expect(html).toContain('class="done"');
  });
  it("shows copied after copying", () => {
    const html = renderToString(
      <ShoppingChecklist list={list} checked={new Set()} lang="th" onToggle={() => {}} onCopy={() => {}} copied />,
    );
    expect(html).toContain("คัดลอกแล้ว");
  });
});
