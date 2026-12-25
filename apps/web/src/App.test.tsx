import { describe, expect, it } from "vitest";
import { renderToString } from "preact-render-to-string";
import { generatePlan, KITCHEN_TOOLS } from "@muepordee/engine";
import { App } from "./App.tsx";
import { COPY, type Lang } from "./copy.ts";
import { demoPriceBook, RECIPES } from "./demo-data.ts";
import type { Step } from "./nav.ts";
import { BudgetPanel, isPlanned, MenuView, PlanProblem, styleText, type Planned } from "./PlanView.tsx";
import { RecipeView } from "./RecipeView.tsx";
import { buildRequest, DEFAULT_FORM, KIT_GROUPS, KIT_PRESETS, toggleTool, updateForm, type FormValues } from "./request.ts";
import { cookable, peopleText, StepPage, stepProblem } from "./StepPage.tsx";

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
  it("offers one to five meals a day", () => {
    const html = page("days");
    for (const n of [1, 2, 3, 4, 5]) expect(html).toContain(`วันละ ${n} มื้อ`);
    expect(page("summary", { meals: "5" })).toContain("วันละ 5 มื้อ");
  });
  it("counts snacks in the kitchen only when the plan has them", () => {
    expect(cookable(KIT_PRESETS.full, RECIPES, true).total).toBe(RECIPES.length);
    expect(page("kitchen", { meals: "5" })).toContain(`<b>${cookable(KIT_PRESETS.dorm, RECIPES, true).dishes}</b>`);
  });
  it("lists every kitchen tool with the ones the user has ticked", () => {
    const html = page("kitchen");
    expect((html.match(/type="checkbox"/g) ?? []).length).toBe(KITCHEN_TOOLS.length);
    expect((html.match(/checked/g) ?? []).length).toBe(2);
    for (const name of Object.values(COPY.th.toolNames)) expect(html).toContain(name);
  });
  it("says what one more tool would add, and nothing for tools that add no dish", () => {
    const more = cookable(toggleTool(KIT_PRESETS.dorm, "air_fryer"), RECIPES).dishes - cookable(KIT_PRESETS.dorm, RECIPES).dishes;
    expect(more).toBeGreaterThan(0);
    expect(page("kitchen")).toContain(`เพิ่ม ${more} เมนู`);
    expect(page("kitchen", { kit: KIT_PRESETS.full })).not.toContain('class="extra"');
  });
  it("puts every tool in exactly one group, each with a name", () => {
    expect(KIT_GROUPS.flat().sort()).toEqual([...KITCHEN_TOOLS].sort());
    for (const lang of ["th", "en"] as const) expect(COPY[lang].kitGroups).toHaveLength(KIT_GROUPS.length);
  });
  it("counts the dishes this kitchen can make and warns when there are few", () => {
    const dorm = cookable(KIT_PRESETS.dorm, RECIPES);
    const full = cookable(KIT_PRESETS.full, RECIPES);
    expect(full.dishes).toBe(full.total);
    expect(dorm.dishes).toBeLessThan(full.dishes);
    expect(page("kitchen")).toContain(`<b>${dorm.dishes}</b>`);
    expect(page("kitchen")).not.toContain(COPY.th.kitFew);
    expect(page("kitchen", { kit: "pan" })).toContain(COPY.th.kitNoRice);
  });
  it("offers the cooking styles, and the big pot only for two days or more", () => {
    const html = page("style");
    for (const s of ["any", "easy", "one_pot", "soup", "batch"]) expect(html).toContain(`value="${s}"`);
    expect(page("style", { days: "1" })).not.toContain('value="batch"');
  });
  it("shows tools and style on the summary", () => {
    const html = page("summary", { kit: "pan,kettle", style: "soup" });
    expect(html).toContain("กระทะ, กาต้มน้ำ");
    expect(html).toContain("เน้นซุป");
    expect(page("summary", { kit: KIT_PRESETS.full })).toContain("ครัวเต็ม");
    expect(page("summary", { kit: "" })).toContain(COPY.th.kitNone);
  });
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
  it("names all five meals of a day, and one snack is the afternoon one", () => {
    const five = planned(updateForm(DEFAULT_FORM, { meals: "5" }));
    expect(five.status).toBe("ok");
    const html = menu(five);
    expect(articles(html)).toBe(5);
    const order = ["เช้า", "ของว่างสาย", "กลางวัน", "ของว่างบ่าย", "เย็น"].map((name) => html.indexOf(`>${name}<`));
    expect(order.every((at, i) => at > (order[i - 1] ?? 0))).toBe(true);
    const four = menu(planned(updateForm(DEFAULT_FORM, { meals: "4" })));
    expect(four).toContain("ของว่างบ่าย");
    expect(four).not.toContain("ของว่างสาย");
  });
  it("does not count snacks as meals that should follow the style", () => {
    const plan = planned({ ...DEFAULT_FORM, meals: "5", budget: "3000", style: "soup" });
    expect(styleText(plan, COPY.th)).toContain(`จาก 21 มื้อ ${COPY.th.withoutSnacks}`);
  });
  it("says so when the limits leave no snack", () => {
    expect(renderToString(<PlanProblem result={{ status: "no_recipes", meal_type: "snack" }} lang="th" />)).toContain("ไม่เหลือของว่าง");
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
  it("says which day the big pot is cooked and which days it is reheated", () => {
    const plan = planned({ ...DEFAULT_FORM, budget: "2500", style: "batch" });
    const day = (n: number) => renderToString(<MenuView result={plan} recipesById={BY_ID} lang="th" locks={new Set()} batch onSwap={noop} onToggleLock={noop} onOpenRecipe={noop} initialDay={n} />);
    expect(day(0)).toContain("ทำหม้อใหญ่ กินถึงวัน 3");
    expect(day(1)).toContain("อุ่นจากที่ทำไว้วัน 1");
    expect(day(0)).toContain(COPY.th.potSafety);
    expect(menu(planned(DEFAULT_FORM))).not.toContain(COPY.th.potSafety);
  });
  it("is honest when no dish fits the wanted style", () => {
    const plan = planned({ ...DEFAULT_FORM, budget: "2500", style: "one_pot", kit: "pan" });
    expect(styleText(plan, COPY.th)).toContain(COPY.th.styleNone);
    expect(styleText(planned({ ...DEFAULT_FORM, budget: "2500", style: "soup" }), COPY.th)).toMatch(/^เน้นซุป \d+ จาก 14 มื้อ$/);
  });
  it("opens a big-pot recipe at the full amount and lists the tools", () => {
    const html = renderToString(<RecipeView recipe={BY_ID.get("m_tofusoup")!} lang="th" initialPortions={30} potDays={3} onBack={noop} />);
    expect(html).toContain("กินได้ 3 วัน");
    expect(html).toContain("30");
    expect(html).toContain(COPY.th.toolsTitle);
    expect(html).toContain("ทำอาหาร: หม้อ หรือ หม้อหุงข้าว");
    expect(html).toContain("หุงข้าว: หม้อหุงข้าว หรือ หม้อ");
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
