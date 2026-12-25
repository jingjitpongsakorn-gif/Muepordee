import { describe, expect, it } from "vitest";
import { renderToString } from "preact-render-to-string";
import { generatePlan, shoppingListText } from "@muepordee/engine";
import { COPY, type Lang } from "./copy.ts";
import { ALL_MEALS, demoPriceBook, READY_MADE, RECIPES } from "./demo-data.ts";
import { isPlanned, MenuView, type Planned } from "./PlanView.tsx";
import { RecipeView } from "./RecipeView.tsx";
import { buildRequest, DEFAULT_FORM, KIT_PRESETS, type FormValues } from "./request.ts";
import { listText, ShoppingChecklist } from "./ShoppingChecklist.tsx";
import { StepPage, styleDishes } from "./StepPage.tsx";
import { storeOf, STORES } from "./stores.ts";
import type { Step } from "./nav.ts";

const BY_ID = new Map(ALL_MEALS.map((r) => [r.id, r]));
const PRICES = demoPriceBook(ALL_MEALS);
const noop = () => {};
const LANGS: Lang[] = ["th", "en"];

const page = (step: Step, patch: Partial<FormValues> = {}, lang: Lang = "th") =>
  renderToString(
    <StepPage step={step} form={{ ...DEFAULT_FORM, ...patch }} lang={lang} recipes={RECIPES} edit={false} onChange={noop} onNext={noop} onBack={noop} onEdit={noop} onToggleLang={noop} />,
  );
function planned(patch: Partial<FormValues>): Planned {
  const built = buildRequest({ ...DEFAULT_FORM, ...patch });
  if (!built.ok) throw new Error("form should be valid");
  const plan = generatePlan(ALL_MEALS, PRICES, built.request);
  if (!isPlanned(plan)) throw new Error(`expected a plan, got ${plan.status}`);
  return plan;
}
const menu = (result: Planned, day = 0, wantsReady = false, lang: Lang = "th") =>
  renderToString(<MenuView result={result} recipesById={BY_ID} lang={lang} locks={new Set()} wantsReady={wantsReady} onSwap={noop} onToggleLock={noop} onOpenRecipe={noop} initialDay={day} />);

describe("days are numbers, never weekday names", () => {
  const TH = /วัน(จันทร์|อังคาร|พุธ|พฤหัส|ศุกร์|เสาร์|อาทิตย์)|(?<![ก-๙])(จ|อ|พ|พฤ|ศ|ส|อา)\.(?![ก-๙])/;
  const EN = /\b(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(day|sday|nesday|rsday|urday)?\b/i;
  it("the check itself knows weekday names", () => {
    for (const w of ["วันจันทร์", "วันอาทิตย์", "จ.", "พฤ."]) expect(w).toMatch(TH);
    for (const w of ["Mon", "Tuesday", "Wednesday", "Sun"]) expect(w).toMatch(EN);
  });
  it("has none in the copy deck", () => {
    for (const lang of LANGS) {
      const text = JSON.stringify(COPY[lang]);
      expect(text).not.toMatch(TH);
      expect(text).not.toMatch(EN);
    }
  });
  it("has none on the pages, the menu or the copied list, also for 14 days", () => {
    const plan = planned({ days: "14", budget: "3000" });
    for (const lang of LANGS) {
      const text = [page("days", {}, lang), page("summary", { days: "14" }, lang), ...Array.from({ length: 14 }, (_, d) => menu(plan, d, false, lang)), shoppingListText(plan.shopping)]
        .join(" ")
        .replace(/<[^>]*>/g, " ");
      expect(text).not.toMatch(TH);
      expect(text).not.toMatch(EN);
    }
  });
  it("numbers every day of the plan", () => {
    for (const n of [2, 5, 14]) {
      const html = menu(planned({ days: String(n), budget: "4000" }));
      expect((html.match(/<small>วัน<\/small>\d+/g) ?? []).map((x) => Number(x.replace(/\D+/g, "")))).toEqual(Array.from({ length: n }, (_, i) => i + 1));
    }
  });
});

describe("the easy style", () => {
  it("is offered in both languages, right after a bit of everything", () => {
    const html = page("style");
    expect(html).toContain("ง่าย ๆ");
    expect(page("style", {}, "en")).toContain("Easy");
    expect(html.indexOf('value="easy"')).toBeGreaterThan(html.indexOf('value="any"'));
    expect(html.indexOf('value="easy"')).toBeLessThan(html.indexOf('value="one_pot"'));
  });
  it("says how few dishes there are, and only when there are few", () => {
    const dormEasy = styleDishes("easy", KIT_PRESETS.dorm, RECIPES);
    expect(dormEasy).toBe(13);
    expect(page("style", { style: "easy" })).not.toContain(COPY.th.styleFew[0]);
    const noRiceCooker = styleDishes("easy", "pan", RECIPES);
    expect(noRiceCooker).toBe(0);
    expect(page("style", { style: "easy", kit: "pan" })).toContain(`${COPY.th.styleFew[0]} <b>${noRiceCooker}</b>`);
    expect(page("style", { style: "easy", kit: "pan" }, "en")).toContain(COPY.en.styleFew[1]);
    for (const style of ["any", "soup", "batch"] as const) expect(page("style", { style })).not.toContain(COPY.th.styleFew[0]);
  });
});

describe("frozen ready meals in the app", () => {
  it("is one switch on the style page, off at first, with the rules shown once it is on", () => {
    const off = page("style");
    expect((off.match(/type="checkbox"/g) ?? []).length).toBe(1);
    expect(off).toContain("อาหารแช่แข็งสำเร็จรูป");
    expect(off).not.toContain(COPY.th.readyRules);
    expect(page("style", { ready: "yes" })).toContain(COPY.th.readyRules);
    expect(page("summary", { ready: "yes" })).toContain(COPY.th.readyShort);
    expect(page("summary")).not.toContain(COPY.th.readyShort);
  });
  it("marks a frozen meal as a sample and warns about the label", () => {
    const plan = planned({ ready: "yes" });
    const m = plan.meals.find((x) => BY_ID.get(x.recipe_id)?.ready_made)!;
    for (const lang of LANGS) {
      const html = menu(plan, m.day, true, lang);
      expect(html).toContain(COPY[lang].readyBadge);
      expect(html).toContain(COPY[lang].readyOpen);
      expect(html).toContain(COPY[lang].readySample);
      expect(html).not.toContain(COPY[lang].readyNone);
    }
    expect(COPY.th.readySample).toContain("สารก่อภูมิแพ้");
    expect(COPY.en.readySample).toContain("allergens");
  });
  it("still fits the suggested budget", () => {
    expect(planned({ ready: "yes" }).status).toBe("ok");
  });
  it("leaves them out for an allergy and says so", () => {
    const plan = planned({ ready: "yes", allergies: "ไข่", budget: "1500" });
    expect(plan.meals.some((x) => BY_ID.get(x.recipe_id)?.ready_made)).toBe(false);
    expect(menu(plan, 0, true)).toContain(COPY.th.readyNone);
  });
  it("shows how to heat it, keeps the allergy disclaimer and has no cooking timers", () => {
    const html = renderToString(<RecipeView recipe={READY_MADE[0]!} lang="th" initialPortions={1} onBack={noop} />);
    for (const s of COPY.th.readySteps) expect(html).toContain(s);
    expect(html).toContain(COPY.th.disclaimerAllergy);
    expect(html).toContain(COPY.th.readySample);
    expect(html).not.toContain(COPY.th.timerCook);
    expect(html).not.toContain(COPY.th.notCookedYet);
  });
  it("gives every box the same round sample price and leaves cooked prices alone", () => {
    expect(new Set(READY_MADE.map((r) => PRICES[r.ingredients[0]!.item_id]?.price_thb))).toEqual(new Set([50]));
    for (const [id, p] of Object.entries(demoPriceBook(RECIPES))) expect(PRICES[id]).toEqual(p);
    expect(RECIPES).toHaveLength(140);
  });
});

describe("stores", () => {
  const plan = planned({});
  const list = (store: ReturnType<typeof storeOf>, lang: Lang = "th") =>
    renderToString(<ShoppingChecklist list={plan.shopping} lang={lang} checked={new Set()} onToggle={noop} onCopy={noop} store={store} onStore={noop} />);
  it("starts with Lotus's and Makro only", () => {
    expect([...STORES]).toEqual(["lotuss", "makro"]);
    const html = list(null) + list(null, "en");
    for (const name of ["โลตัส", "แม็คโคร", "Lotus", "Makro"]) expect(html).toContain(name);
    expect(html).not.toMatch(/Big ?C|บิ๊กซี|Tops|ท็อปส์|7-Eleven|เซเว่น|CJ/i);
  });
  it("says prices are samples and that no store works with us", () => {
    expect(list(null)).toContain(COPY.th.storeNote);
    expect(COPY.th.storeNote).toContain("ราคาตัวอย่าง");
    expect(COPY.en.storeNote).toContain("SAMPLE");
  });
  it("never changes a price when a store is picked", () => {
    const baht = (html: string) => html.match(/~?[\d,.]+ บาท/g);
    expect(baht(list("makro"))).toEqual(baht(list(null)));
  });
  it("copies the store with the sample warning, and nothing extra without one", () => {
    expect(listText("A", null, "th")).toBe("A");
    expect(listText("A", "makro", "th")).toBe(`ไปซื้อที่ แม็คโคร\n${COPY.th.samplePrices}\nA`);
  });
  it("ignores a store that is not on the list", () => {
    expect(storeOf("bigc")).toBeNull();
    expect(storeOf("")).toBeNull();
  });
});
