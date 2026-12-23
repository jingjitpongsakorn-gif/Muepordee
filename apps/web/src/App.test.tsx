import { describe, expect, it } from "vitest";
import { renderToString } from "preact-render-to-string";
import { generatePlan } from "@muepordee/engine";
import { App } from "./App.tsx";
import { COPY, type Lang } from "./copy.ts";
import { demoPriceBook, RECIPES } from "./demo-data.ts";
import type { Step } from "./nav.ts";
import { BudgetPanel, isPlanned, MenuView, PlanProblem, type Planned } from "./PlanView.tsx";
import { buildRequest, DEFAULT_FORM, updateForm, type FormValues } from "./request.ts";
import { peopleText, StepPage, stepProblem } from "./StepPage.tsx";

const BY_ID = new Map(RECIPES.map((r) => [r.id, r]));
const noop = () => {};

const page = (step: Step, patch: Partial<FormValues> = {}, lang: Lang = "th", edit = false) =>
  renderToString(
    <StepPage step={step} form={{ ...DEFAULT_FORM, ...patch }} lang={lang} recipes={RECIPES} edit={edit} onChange={noop} onNext={noop} onBack={noop} onEdit={noop} onToggleLang={noop} />,
  );

function planFor(form: FormValues) {
  const built = buildRequest(form);
  if (!built.ok) throw new Error("form should be valid");
  return generatePlan(RECIPES, demoPriceBook(RECIPES), built.request);
}
function planned(form: FormValues): Planned {
  const plan = planFor(form);
  if (!isPlanned(plan)) throw new Error(`expected a plan, got ${plan.status}`);
  return plan;
}

describe("App", () => {
  it("opens on the people page with the app name and the sample-price strip", () => {
    const html = renderToString(<App />);
    expect(html).toContain("มื้อพอดี");
    expect(html).toContain("ราคาตัวอย่าง ยังไม่ใช่ราคาจริง");
    expect(html).toContain('data-step="people"');
    expect(html).toContain("ผู้ใหญ่");
    expect(html).toContain("เด็ก");
    expect(html).toContain("ถัดไป");
  });
  it("asks one question at a time and shows no chat before a plan exists", () => {
    const html = renderToString(<App />);
    expect(html).not.toContain('name="diet"');
    expect(html).not.toContain("จัดมื้อให้เลย");
    expect(html).not.toContain(COPY.th.chatTitle);
  });
  it("renders in English", () => {
    const html = renderToString(<App initialLang="en" />);
    expect(html).toContain("Adults");
    expect(html).toContain("Children");
  });
});

describe("StepPage", () => {
  it("offers a no-pork choice on the food page", () => {
    expect(page("diet")).toContain('value="no_pork"');
  });
  it("shows the privacy line and the allergy warning on the allergy page", () => {
    const html = page("allergies");
    expect(html).toContain("อยู่ในเครื่องคุณเท่านั้น");
    expect(html).toContain("อ่านฉลากสินค้าจริงทุกครั้ง");
  });
  it("shows every answer, the allergy warning and the plan button on the summary", () => {
    const html = page("summary", { children: "1", allergies: "ไข่" });
    expect(html).toContain("ผู้ใหญ่ 1 · เด็ก 1");
    expect(html).toContain(">ไข่<");
    expect(html).toContain("อ่านฉลากสินค้าจริงทุกครั้ง");
    expect(html).toContain("จัดมื้อให้เลย");
    expect(page("summary", {}, "en")).toContain("Plan my meals");
  });
  it("saves and goes back when one answer is changed from the summary", () => {
    expect(page("budget", {}, "th", true)).toContain(COPY.th.stepSave);
    expect(page("budget")).toContain(COPY.th.stepNext);
  });
  it("leaves children out of the text when there are none", () => {
    expect(peopleText({ adults: "2", children: "0" }, COPY.th)).toBe("ผู้ใหญ่ 2");
  });
});

describe("stepProblem", () => {
  it("does not let an unknown allergy word pass", () => {
    const problem = stepProblem("allergies", { ...DEFAULT_FORM, allergies: "ไข่, peanut" }, RECIPES, COPY.th);
    expect(problem).toContain("peanut");
  });
  it("lets known allergies and an empty box pass", () => {
    for (const allergies of ["", "ไข่, กุ้ง"]) {
      expect(stepProblem("allergies", { ...DEFAULT_FORM, allergies }, RECIPES, COPY.th)).toBeNull();
    }
  });
  it("stops a wrong budget on the budget page only", () => {
    const form = { ...DEFAULT_FORM, budget: "abc" };
    expect(stepProblem("budget", form, RECIPES, COPY.th)).toBe(COPY.th.errBudget);
    expect(stepProblem("people", form, RECIPES, COPY.th)).toBeNull();
  });
});

describe("plan page", () => {
  const menu = (result: Planned, locks = new Set<string>(), initialDay = 0) =>
    renderToString(<MenuView result={result} recipesById={BY_ID} lang="th" locks={locks} onSwap={noop} onToggleLock={noop} onOpenRecipe={noop} initialDay={initialDay} />);
  const articles = (html: string) => (html.match(/<article/g) ?? []).length;

  it("shows one day at a time with a button for each day", () => {
    const plan = planned(DEFAULT_FORM);
    const html = menu(plan);
    expect(articles(html)).toBe(plan.meals.filter((m) => m.day === 0).length);
    expect((html.match(/<small>วัน/g) ?? []).length).toBe(7);
    expect(html).toContain("ดูสูตร");
    expect(menu(plan, new Set(), 1)).not.toBe(html);
  });
  it("names lunch and dinner when a day has two main meals", () => {
    const html = menu(planned({ ...DEFAULT_FORM, meals: "3" }));
    expect(html).toContain(COPY.th.mealLunch);
    expect(html).toContain(COPY.th.mealDinner);
  });
  it("shows no swap button on a kept meal", () => {
    const plan = planned(DEFAULT_FORM);
    const swaps = (html: string) => (html.match(/สลับเมนู/g) ?? []).length;
    const open = menu(plan);
    expect(swaps(open)).toBeGreaterThan(0);
    expect(open).toContain("เก็บมื้อนี้ไว้");
    const kept = menu(plan, new Set(["0/0"]));
    expect(swaps(kept)).toBe(swaps(open) - 1);
    expect(kept).toContain("เลิกเก็บ");
  });
  it("shows the total against the budget with the estimate label", () => {
    const html = renderToString(<BudgetPanel result={planned(DEFAULT_FORM)} budget={700} lang="th" />);
    expect(html).toContain("จากงบ 700 บาท");
    expect(html).toContain("ราคาประมาณ");
  });
  it("says the budget is short when it is too low", () => {
    const html = renderToString(<BudgetPanel result={planned({ ...DEFAULT_FORM, budget: "10" })} budget={10} lang="th" onEdit={noop} />);
    expect(html).toContain("งบไม่พอ");
    expect(html).toContain(COPY.th.fixBudget);
  });
  it("fits a family of two adults and two children in the suggested budget", () => {
    const form = updateForm(DEFAULT_FORM, { adults: "2", children: "2" });
    expect(planned(form).status).toBe("ok");
  });
  it("refuses an unknown allergy word instead of showing a menu", () => {
    const plan = planFor({ ...DEFAULT_FORM, allergies: "peanut" });
    if (isPlanned(plan)) throw new Error("an unknown allergy must not give a plan");
    const html = renderToString(<PlanProblem result={plan} lang="th" onEdit={noop} />);
    expect(html).toContain("peanut");
    expect(html).toContain(COPY.th.fixAllergies);
  });
  it("tells the user when no breakfast is left instead of showing an empty plan", () => {
    const html = renderToString(<PlanProblem result={{ status: "no_recipes", meal_type: "breakfast" }} lang="th" />);
    expect(html).toContain("ไม่เหลือเมนูมื้อเช้า");
  });
});
