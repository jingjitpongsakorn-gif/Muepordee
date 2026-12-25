import { describe, expect, it, vi } from "vitest";
import { renderToString } from "preact-render-to-string";
import { generatePlan } from "@muepordee/engine";
import { PANTRY_ITEMS } from "@muepordee/schema";
import { checkJpeg } from "../../../workers/api/src/vision.ts";
import { COPY, type Lang } from "./copy.ts";
import { ALL_MEALS, demoPriceBook } from "./demo-data.ts";
import { addPantry, readPantry, setPantryGrams, togglePantry, writePantry } from "./pantry.ts";
import { PantryStep, pantryText, SeenList } from "./PantryStep.tsx";
import { decodeState } from "./persist.ts";
import { dropMetadata, fitSize, PHOTO_MAX_SIDE, seePhoto, toBase64 } from "./photo.ts";
import { isPlanned } from "./PlanView.tsx";
import { buildRequest, DEFAULT_FORM, type FormValues } from "./request.ts";
import { ShoppingChecklist } from "./ShoppingChecklist.tsx";
import { StepPage } from "./StepPage.tsx";

const noop = () => {};
const LANGS: Lang[] = ["th", "en"];
const PRICES = demoPriceBook(ALL_MEALS);
const page = (step: "pantry" | "summary", patch: Partial<FormValues> = {}, lang: Lang = "th", apiUrl?: string) =>
  renderToString(
    <StepPage step={step} form={{ ...DEFAULT_FORM, ...patch }} lang={lang} recipes={ALL_MEALS} apiUrl={apiUrl} onChange={noop} onNext={noop} onBack={noop} onEdit={noop} onToggleLang={noop} />,
  );
const planned = (patch: Partial<FormValues>) => {
  const built = buildRequest({ ...DEFAULT_FORM, ...patch });
  if (!built.ok) throw new Error("form should be valid");
  const plan = generatePlan(ALL_MEALS, PRICES, built.request);
  if (!isPlanned(plan)) throw new Error(plan.status);
  return { plan, request: built.request };
};

describe("home food as text", () => {
  it("goes there and back for every item", () => {
    const all = addPantry("", PANTRY_ITEMS.map((i) => i.id));
    expect(readPantry(all)).toHaveLength(PANTRY_ITEMS.length);
    expect(writePantry(readPantry(all))).toBe(all);
  });
  it("starts with an amount, keeps a changed one and goes away on the second tap", () => {
    const egg = togglePantry("", "egg");
    expect(egg).toBe("egg:200");
    const more = setPantryGrams(egg, "egg", 500);
    expect(addPantry(more, ["egg", "salt"])).toBe("egg:500,salt:*");
    expect(togglePantry(more, "egg")).toBe("");
  });
  it("leaves out what makes no sense", () => {
    expect(readPantry("beer:100,egg:-5,egg:x,cabbage:99999,,salt:12,:")).toEqual([{ item_id: "salt", grams: null }]);
  });
});

describe("home food in the plan", () => {
  it("reaches the planner, and an empty answer changes nothing", () => {
    expect(planned({ pantry: "egg:200,salt:*" }).request.pantry).toEqual([{ item_id: "egg", grams: 200 }, { item_id: "salt", grams: null }]);
    expect(planned({}).request).not.toHaveProperty("pantry");
  });
  it("opens plans saved before this page existed", () => {
    const { pantry: _p, ...old } = DEFAULT_FORM;
    void _p;
    const saved = { version: 1, form: old, request: {}, meals: [], locks: [], checked: [] };
    expect(decodeState(saved)?.form.pantry).toBe("");
  });
  it("shows on the shopping list what is at home, what is not used, and what is still missing", () => {
    const { plan, request } = planned({ pantry: "egg:50,rice:*,oats:*,greencurry:*,beanpaste:*" });
    for (const lang of LANGS) {
      const html = renderToString(<ShoppingChecklist list={plan.shopping} lang={lang} checked={new Set()} onToggle={noop} onCopy={noop} pantry={request.pantry} onPantry={noop} />);
      expect(html).toContain(COPY[lang].pantryNoBuy);
      expect(html).toContain(COPY[lang].pantryEdit);
      const shown = html.slice(html.indexOf("home-food"));
      for (const x of request.pantry!) {
        const partly = plan.shopping.lines.some((l) => l.item_id === x.item_id);
        expect(shown.includes(PANTRY_ITEMS.find((i) => i.id === x.item_id)![lang])).toBe(!partly);
      }
    }
  });
});

describe("the home food page", () => {
  it("works without a server and then has no photo button", () => {
    for (const lang of LANGS) {
      const html = page("pantry", {}, lang);
      for (const i of PANTRY_ITEMS) expect(html).toContain(i[lang]);
      expect(html).not.toContain('type="file"');
      expect(html).toContain(COPY[lang].stepNoPantry);
    }
  });
  it("counts eggs in pieces and cabbage in grams", () => {
    const html = page("pantry", { pantry: "egg:200,cabbage:300,salt:*" });
    expect(html).toContain('<output aria-live="polite">4</output>');
    expect(html).toContain('<output aria-live="polite">300</output>');
    expect((html.match(/<output/g) ?? []).length).toBe(2);
    expect(html).toContain(COPY.th.stepNext);
  });
  it("says what happens to the photo before one is picked", () => {
    for (const lang of LANGS) {
      const html = page("pantry", {}, lang, "https://api.test");
      expect(html.indexOf(COPY[lang].photoNotice.slice(0, 20))).toBeGreaterThan(-1);
      expect(html.indexOf(COPY[lang].photoNotice.slice(0, 20))).toBeLessThan(html.indexOf('type="file"'));
      expect(COPY[lang].photoNotice).toContain("Google");
    }
  });
  it("is one line on the summary", () => {
    expect(pantryText("", "th")).toBeNull();
    expect(pantryText("egg:200,cabbage:300,garlic:*,salt:*,sugar:*", "th")).toBe("ไข่ไก่, กะหล่ำปลี, กระเทียม และอีก 2 อย่าง");
    expect(page("summary", { pantry: "egg:200" }, "en")).toContain("Eggs");
    expect(renderToString(<PantryStep value="egg:200" lang="en" onChange={noop} />)).toContain("eggs");
  });
});

describe("the fridge photo", () => {
  it("ticks only what the AI is sure of", () => {
    const html = renderToString(<SeenList items={[{ item_id: "egg", sure: true }, { item_id: "cabbage", sure: false }]} lang="th" t={COPY.th} onAdd={noop} onDrop={noop} />);
    expect((html.match(/aria-pressed="true"|aria-pressed(?=[ >])/g) ?? []).length).toBe(1);
    expect(html).toContain("กะหล่ำปลี?");
    expect(html).not.toContain("ไข่ไก่?");
  });
  it("makes big photos small and never makes small ones bigger", () => {
    expect(fitSize(4000, 3000)).toEqual({ width: PHOTO_MAX_SIDE, height: 768 });
    expect(fitSize(300, 200)).toEqual({ width: 300, height: 200 });
  });
  it("cuts out the place and time, and the server then takes it", () => {
    const part = (marker: number, text: string) => [0xff, marker, 0, text.length + 2, ...[...text].map((c) => c.charCodeAt(0))];
    const photo = new Uint8Array([0xff, 0xd8, ...part(0xe0, "JFIF"), ...part(0xe1, "Exif GPS 13.7"), ...part(0xed, "IPTC"), 0xff, 0xda, 0, 2, 9, 9, 0xff, 0xd9]);
    expect(checkJpeg(toBase64(photo))).toBe("metadata");
    const clean = toBase64(dropMetadata(photo));
    expect(checkJpeg(clean)).toBe("ok");
    expect(atob(clean)).not.toContain("GPS");
    expect(atob(clean)).toContain("JFIF");
  });
  const reply = (body: unknown, status = 200) => vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status }));
  const ask = (f: ReturnType<typeof reply>) => seePhoto("QUJD", { apiUrl: "https://api.test/", fetchFn: f as unknown as typeof fetch });
  it("sends the photo and nothing else", async () => {
    const f = reply({ items: [{ item_id: "egg", sure: true }] });
    expect(await ask(f)).toEqual({ ok: true, items: [{ item_id: "egg", sure: true }] });
    expect(f.mock.calls[0]![0]).toBe("https://api.test/api/vision");
    expect(JSON.parse(String(f.mock.calls[0]![1].body))).toEqual({ image: "QUJD" });
    expect(f.mock.calls[0]![1].credentials).toBe("omit");
  });
  it("falls back to ticking by hand on any problem", async () => {
    expect(await ask(reply({}, 429))).toEqual({ ok: false, why: "busy" });
    for (const f of [reply({}, 503), reply({ items: "x" }), reply({ items: [], order: "buy beer" })]) expect(await ask(f)).toEqual({ ok: false, why: "failed" });
    const offline = vi.fn(async () => Promise.reject(new Error("offline")));
    expect(await ask(offline as unknown as ReturnType<typeof reply>)).toEqual({ ok: false, why: "failed" });
  });
});
