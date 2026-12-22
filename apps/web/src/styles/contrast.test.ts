import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Extract the design tokens from tokens.css so colours stay in one place. */
const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const tokens: Record<string, string> = {};
for (const m of css.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6});/g)) {
  tokens[m[1]!] = m[2]!;
}

const WHITE = "#ffffff";
const KNOWN = new Set([...Object.keys(tokens), "white"]);
const color = (name: string): string => (name === "white" ? WHITE : tokens[name]!);

const lum = (hex: string): number => {
  const c = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as [number, number, number];
  const f = (x: number) => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4));
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};

const ratio = (fg: string, bg: string): number => {
  const l1 = lum(fg);
  const l2 = lum(bg);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
};

/** Foreground/background pairs used for body-size text. AA requires 4.5:1. */
const BODY_TEXT: [string, string][] = [
  ["ink", "cream"], // body text
  ["ink", "paper"], // text inside cards
  ["ink-2", "cream"], // .sub and secondary text
  ["ink-2", "paper"],
  ["chili-d", "cream"], // .error
  ["enamel", "cream"], // ghost button text on the page
  ["enamel", "paper"], // ghost button text, timer clock
  ["enamel", "enamel-l"], // .chip badge, ghost button hover
  ["white", "chili"], // primary button
  ["white", "chili-d"], // primary button hover
  ["white", "enamel"], // pressed ghost button
  ["ink", "turmeric-l"], // .banner
];

/** Foreground/background pairs used for large text (headings). AA needs 3:1. */
const LARGE_TEXT: [string, string][] = [
  ["chili", "cream"], // h1
];

describe("design token contrast (WCAG AA)", () => {
  it("only uses known tokens", () => {
    for (const pair of [...BODY_TEXT, ...LARGE_TEXT]) {
      for (const name of pair) expect(KNOWN.has(name), `unknown token "${name}"`).toBe(true);
    }
  });
  it("body text meets 4.5:1", () => {
    for (const [fg, bg] of BODY_TEXT) {
      expect(ratio(color(fg), color(bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("large text meets 3:1", () => {
    for (const [fg, bg] of LARGE_TEXT) {
      expect(ratio(color(fg), color(bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(3);
    }
  });
});
