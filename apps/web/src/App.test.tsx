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
  it("refuses an unknown allergy word instead of showing a menu", () => {
    const built = buildRequest({ ...DEFAULT_FORM, allergies: "peanut" });
    if (!built.ok) throw new Error("form should be valid");
    const plan = generatePlan(RECIPES, prices, built.request);
    const html = renderToString(<PlanView result={plan} recipesById={BY_ID} budget={700} lang="th" />);
    expect(html).toContain("peanut");
    expect(html).not.toContain("รายการซื้อ");
  });
  it("says the budget is short when it is too low", () => {
    const built = buildRequest({ ...DEFAULT_FORM, budget: "10" });
    if (!built.ok) throw new Error("form should be valid");
    const plan = generatePlan(RECIPES, prices, built.request);
    const html = renderToString(<PlanView result={plan} recipesById={BY_ID} budget={10} lang="th" />);
    expect(html).toContain("งบไม่พอ");
  });
});
