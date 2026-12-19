import { describe, expect, it } from "vitest";
import { renderToString } from "preact-render-to-string";
import { App } from "./App.tsx";

describe("App", () => {
  it("renders the app name", () => {
    expect(renderToString(<App />)).toContain("มื้อพอดี");
  });
});
