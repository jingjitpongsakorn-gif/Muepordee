import { describe, expect, it } from "vitest";
import { renderToString } from "preact-render-to-string";
import { RecipeTimer } from "./RecipeTimer.tsx";

describe("RecipeTimer", () => {
  it("shows prep and cook buttons with minutes in Thai", () => {
    const html = renderToString(<RecipeTimer prepMinutes={10} cookMinutes={15} lang="th" />);
    expect(html).toContain("ตัวจับเวลา");
    expect(html).toContain("เตรียม 10 นาที");
    expect(html).toContain("ปรุง 15 นาที");
  });
  it("hides the cook button for a no-cook recipe", () => {
    const html = renderToString(<RecipeTimer prepMinutes={5} cookMinutes={0} lang="th" />);
    expect(html).toContain("เตรียม");
    expect(html).not.toContain("ปรุง");
  });
  it("shows English labels in English", () => {
    const html = renderToString(<RecipeTimer prepMinutes={10} cookMinutes={15} lang="en" />);
    expect(html).toContain("Timer");
    expect(html).toContain("Prep 10 min");
    expect(html).toContain("Cook 15 min");
  });
});
