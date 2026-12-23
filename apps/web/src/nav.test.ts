import { describe, expect, it } from "vitest";
import { nextStep, parseNav, previousStep, START, stepNumber, STEPS } from "./nav.ts";

describe("steps", () => {
  it("starts with people and ends with the summary", () => {
    expect(START.step).toBe("people");
    expect(STEPS.at(-1)).toBe("summary");
    expect(STEPS.indexOf("allergies")).toBeLessThan(STEPS.indexOf("summary")); // allergies are always asked before a plan
  });
  it("walks forward through every page once and back again", () => {
    const seen = [];
    for (let s: (typeof STEPS)[number] | null = "people"; s; s = nextStep(s)) seen.push(s);
    expect(seen).toEqual([...STEPS]);
    expect(previousStep("people")).toBeNull();
    expect(previousStep("summary")).toBe("allergies");
    expect(stepNumber("budget")).toBe(3);
  });
});

describe("parseNav", () => {
  it("keeps a good entry", () => {
    const nav = { ...START, screen: "plan" as const, tab: "shop" as const, depth: 7 };
    expect(parseNav(nav, true)).toEqual(nav);
  });
  it("never opens the plan page when there is no plan", () => {
    expect(parseNav({ ...START, screen: "plan", depth: 7 }, false)).toEqual({ ...START, depth: 7 });
  });
  it.each([null, "x", {}, { ...START, step: "admin" }, { ...START, tab: "x" }, { ...START, depth: -1 }, { ...START, screen: "x" }])(
    "falls back to the first page for %j",
    (v) => expect(parseNav(v, true)).toEqual(START),
  );
});
