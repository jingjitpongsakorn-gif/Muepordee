import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** WCAG 2.x relative luminance and contrast ratio for #rrggbb colours. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const tokensCss = readFileSync(new URL("./styles/tokens.css", import.meta.url), "utf8");
const appCss = readFileSync(new URL("./styles/app.css", import.meta.url), "utf8");

function token(name: string): string {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`).exec(tokensCss);
  if (!m) throw new Error(`token --${name} not found as a #rrggbb value in tokens.css`);
  return m[1]!;
}
/** "white" is the colour used on form inputs and timer boxes in app.css. */
const colour = (n: string) => (n === "white" ? "#ffffff" : token(n));

describe("contrast helper", () => {
  it("matches the known WCAG values", () => {
    expect(ratio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(ratio("#777777", "#777777")).toBeCloseTo(1, 5);
    expect(ratio("#767676", "#ffffff")).toBeGreaterThan(4.5); // the classic AA grey
    expect(ratio("#777777", "#ffffff")).toBeLessThan(4.5);
  });
});

// [text colour, background, min ratio, where it is used]
const TEXT: [string, string, number, string][] = [
  ["ink", "cream", 4.5, "body text"],
  ["ink", "paper", 4.5, "text in cards"],
  ["ink", "white", 4.5, "text in inputs and timers"],
  ["ink", "turmeric-l", 4.5, "sample-price banner"],
  ["ink-2", "cream", 4.5, "secondary text"],
  ["ink-2", "paper", 4.5, "secondary text in cards, ticked items"],
  ["ink-2", "white", 4.5, "secondary text on white"],
  ["white", "chili", 4.5, "primary button"],
  ["white", "chili-d", 4.5, "primary button on hover"],
  ["enamel", "enamel-l", 4.5, "enamel on its light shade"],
  ["enamel", "paper", 4.5, "text links on paper"],
  ["enamel", "cream", 4.5, "text links on the page"],
  ["white", "enamel", 4.5, "budget page top, plan page top"],
  ["chili-d", "cream", 4.5, "error text"],
  ["chili-d", "paper", 4.5, "error text in cards, time-up message"],
  ["chili-d", "white", 4.5, "time-up message in timer"],
  ["ink", "turmeric", 4.5, "question page top, picked answer, open tab, light button"],
  ["ink", "lime", 4.5, "question page top, money left"],
  ["ink", "enamel-l", 4.5, "question page top, privacy note, chat bubble"],
  ["turmeric-l", "ink", 4.5, "sample-price strip"],
  ["turmeric", "ink", 4.5, "picked day"],
  ["enamel", "turmeric-l", 4.5, "change link while pressed"],
  // The h1 is 28px bold, which WCAG counts as large text (3:1).
  ["chili", "cream", 3, "page title (large text)"],
];

// Non-text parts a person needs to see (WCAG 1.4.11, 3:1).
const UI: [string, string, string][] = [
  ["field-border", "white", "input border"],
  ["field-border", "paper", "input border inside a card"],
  ["enamel", "paper", "focus ring in cards"],
  ["enamel", "cream", "focus ring on the page"],
  ["ink", "turmeric", "focus ring on the question page top"],
  ["white", "chili", "focus ring on the allergy page top"],
  ["enamel", "turmeric", "focus ring on a picked answer and the open tab"],
  ["ink", "cream", "edge of buttons and lists"],
  ["turmeric", "chili-d", "focus ring on the plan page top, over budget"],
  ["turmeric", "enamel", "focus ring on the plan page top"],
  ["ink", "paper", "edge of answers and small buttons"],
];

describe("design tokens meet WCAG AA", () => {
  it.each(TEXT)("%s on %s is at least %s:1 (%s)", (fg, bg, min) => {
    expect(ratio(colour(fg), colour(bg))).toBeGreaterThanOrEqual(min);
  });

  it.each(UI)("%s on %s is at least 3:1 (%s)", (fg, bg) => {
    expect(ratio(colour(fg), colour(bg))).toBeGreaterThanOrEqual(3);
  });

  it("inputs use the accessible field border, not the pale divider colour", () => {
    expect(appCss).toMatch(/input, select \{[^}]*border: 2px solid var\(--field-border\)/);
  });

  it("keeps touch targets at 44px", () => {
    expect(tokensCss).toMatch(/--touch:\s*44px/);
  });
});
