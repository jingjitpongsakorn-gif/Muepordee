import { describe, expect, it } from "vitest";
import { renderToString } from "preact-render-to-string";
import { COPY } from "./copy.ts";
import { RecipeTimer } from "./RecipeTimer.tsx";
import { RecipeView } from "./RecipeView.tsx";
import { RECIPES } from "./demo-data.ts";

describe("RecipeTimer", () => {
  it("shows the full time, a start button and a disabled reset before starting", () => {
    const html = renderToString(<RecipeTimer minutes={12} label="Cook timer" lang="en" />);
    expect(html).toContain("12:00");
    expect(html).toContain('role="timer"');
    expect(html).toContain("Cook timer");
    expect(html).toContain(COPY.en.timerStart);
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Reset<\/button>/);
    expect(html).not.toContain(COPY.en.timerDone);
  });

  it("uses Thai labels", () => {
    const html = renderToString(<RecipeTimer minutes={5} label={COPY.th.timerCook} lang="th" />);
    expect(html).toContain("05:00");
    expect(html).toContain(COPY.th.timerStart);
    expect(html).toContain(COPY.th.timerReset);
  });

  it("renders nothing when the recipe has no time for this step", () => {
    expect(renderToString(<RecipeTimer minutes={0} label="Prep timer" lang="en" />)).toBe("");
  });

  it("has an announced place for the time-up message", () => {
    expect(renderToString(<RecipeTimer minutes={1} label="x" lang="en" />)).toContain('role="status"');
  });
});

describe("RecipeView timers", () => {
  const withTimes = (prep: number, cook: number) => {
    const base = RECIPES.find((r) => r.id === "b_riceegg")!;
    return { ...base, time_minutes: { prep, cook, total: prep + cook } };
  };

  it("shows a prep and a cook timer", () => {
    const html = renderToString(<RecipeView recipe={withTimes(5, 15)} lang="en" />);
    expect(html).toContain(COPY.en.timerPrep);
    expect(html).toContain(COPY.en.timerCook);
    expect(html).toContain("05:00");
    expect(html).toContain("15:00");
  });

  it("skips the prep timer when prep is zero", () => {
    const html = renderToString(<RecipeView recipe={withTimes(0, 10)} lang="en" />);
    expect(html).not.toContain(COPY.en.timerPrep);
    expect(html).toContain(COPY.en.timerCook);
  });
});
