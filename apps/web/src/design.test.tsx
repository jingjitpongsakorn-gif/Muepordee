import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderToString } from "preact-render-to-string";
import { BowlMeter, FoodArt, Plates } from "./art.tsx";
import { RECIPES } from "./demo-data.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("bowl meter", () => {
  it("says how much of the budget is used, also when it is over", () => {
    expect(renderToString(<BowlMeter percent={62} />)).toContain('aria-label="62%"');
    expect(renderToString(<BowlMeter percent={128} />)).toContain('aria-label="128%"');
  });
  it("is never drawn fuller than the rim or emptier than the bottom", () => {
    const level = (percent: number) => /translateY\(([\d.]+)px\)/.exec(renderToString(<BowlMeter percent={percent} />))?.[1];
    expect(level(500)).toBe(level(100));
    expect(Number(level(0))).toBeGreaterThan(Number(level(50)));
    expect(Number(level(50))).toBeGreaterThan(Number(level(100)));
  });
});

describe("plates", () => {
  it("lays one plate per person and a small one per child", () => {
    const html = renderToString(<Plates adults={3} children={2} />);
    expect(html.match(/class="plate"/g)).toHaveLength(3);
    expect(html.match(/class="plate kid"/g)).toHaveLength(2);
  });
});

describe("design rules", () => {
  it("draws every dish with palette colours only", () => {
    const html = RECIPES.map((recipe) => renderToString(<FoodArt recipe={recipe} />)).join("");
    expect([...new Set(html.match(/#[0-9a-f]{3,6}\b/gi))].filter((c) => c !== "#fff")).toEqual([]);
  });
  it("uses only the two corner sizes, square or a circle", () => {
    const found = [...read("./styles/app.css").matchAll(/border(?:-[a-z]+)*-radius:\s*([^;]+);/g)].map((m) => m[1]!);
    expect(found.length).toBeGreaterThan(5);
    expect(found.filter((v) => !["0", "50%", "var(--r-s)", "var(--r-m)"].includes(v))).toEqual([]);
  });
});
