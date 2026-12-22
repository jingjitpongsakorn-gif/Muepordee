import { describe, expect, it } from "vitest";
import { renderToString } from "preact-render-to-string";
import { generatePlan } from "@muepordee/engine";
import { App } from "./App.tsx";
import { demoPriceBook, RECIPES } from "./demo-data.ts";
import { PlanView } from "./PlanView.tsx";
import { buildRequest, DEFAULT_FORM } from "./request.ts";

const BY_ID = new Map(RECIPES.map((r) => [r.id, r]));

describe("App", () => {
  it("renders the app name, the form and the sample-price banner", () => {
    const html = renderToString(<App />);
    expect(html).toContain("มื้อพอดี");
    expect(html).toContain("ราคาตัวอย่าง ยังไม่ใช่ราคาจริง");
    expect(html).toContain("จัดมื้อให้เลย");
    expect(html).toContain("อ่านฉลากสินค้าจริงทุกครั้ง"); // allergy disclaimer is always visible
    expect(html).toContain("อยู่ในเครื่องคุณเท่านั้น"); // privacy line under the allergy field
  });
  it("shows the chat only after a plan exists, so there is nothing to change before that", () => {
    expect(renderToString(<App />)).not.toContain("ปรับแผนด้วยการพิมพ์");
  });
  it("offers a no-pork choice in the diet list", () => {
    expect(renderToString(<App />)).toContain('value="no_pork"');
  });
  it("renders in English", () => {
    expect(renderToString(<App initialLang="en" />)).toContain("Plan my meals");
  });
});

describe("PlanView", () => {
  const prices = demoPriceBook(RECIPES);
  it("shows menu, shopping list and the estimate label for a real plan", () => {
    const built = buildRequest(DEFAULT_FORM);
    if (!built.ok) throw new Error("form should be valid");
    const plan = generatePlan(RECIPES, prices, built.request);
    const html = renderToString(<PlanView result={plan} recipesById={BY_ID} budget={700} lang="th" />);
    expect(html).toContain("เมนู");
    expect(html).toContain("รายการซื้อ");
    expect(html).toContain("ราคาประมาณ");
  });
  it("shows keep and swap buttons, and no swap button on a kept meal", () => {
    const built = buildRequest(DEFAULT_FORM);
    if (!built.ok) throw new Error("form should be valid");
    const plan = generatePlan(RECIPES, prices, built.request);
    const view = (locks: Set<string>) =>
      renderToString(
        <PlanView result={plan} recipesById={BY_ID} budget={700} lang="th" locks={locks} onSwap={() => {}} onToggleLock={() => {}} />,
      );
    const open = view(new Set());
    const swapCount = (open.match(/สลับเมนู/g) ?? []).length;
    expect(swapCount).toBeGreaterThan(0);
    expect(open).toContain("เก็บมื้อนี้ไว้");
    const kept = view(new Set(["0/0"]));
    expect((kept.match(/สลับเมนู/g) ?? []).length).toBe(swapCount - 1);
    expect(kept).toContain("เลิกเก็บ");
  });
  it("shows a tickable list and recipe buttons when handlers are given", () => {
    const built = buildRequest(DEFAULT_FORM);
    if (!built.ok) throw new Error("form should be valid");
    const plan = generatePlan(RECIPES, prices, built.request);
    const html = renderToString(
      <PlanView
        result={plan}
        recipesById={BY_ID}
        budget={700}
        lang="th"
        onOpenRecipe={() => {}}
        onToggleCheck={() => {}}
        onCopy={() => {}}
      />,
    );
    expect(html).toContain("ดูสูตร");
    expect(html).toContain('type="checkbox"');
    expect(html).toContain("คัดลอกรายการซื้อ");
  });
  it("refuses an unknown allergy word instead of showing a menu", () => {
    const built = buildRequest({ ...DEFAULT_FORM, allergies: "peanut" });
    if (!built.ok) throw new Error("form should be valid");
    const plan = generatePlan(RECIPES, prices, built.request);
    const html = renderToString(<PlanView result={plan} recipesById={BY_ID} budget={700} lang="th" />);
    expect(html).toContain("peanut");
    expect(html).not.toContain("รายการซื้อ");
  });
  it("tells the user when no breakfast is left instead of showing an empty plan", () => {
    const html = renderToString(
      <PlanView result={{ status: "no_recipes", meal_type: "breakfast" }} recipesById={BY_ID} budget={700} lang="th" />,
    );
    expect(html).toContain("ไม่เหลือเมนูมื้อเช้า");
  });
  it("says the budget is short when it is too low", () => {
    const built = buildRequest({ ...DEFAULT_FORM, budget: "10" });
    if (!built.ok) throw new Error("form should be valid");
    const plan = generatePlan(RECIPES, prices, built.request);
    const html = renderToString(<PlanView result={plan} recipesById={BY_ID} budget={10} lang="th" />);
    expect(html).toContain("งบไม่พอ");
  });
});
