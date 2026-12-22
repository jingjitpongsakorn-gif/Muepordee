import { describe, expect, it } from "vitest";
import { createRateLimiter } from "./rate-limit.ts";

describe("createRateLimiter", () => {
  it("allows up to max then blocks", () => {
    const limiter = createRateLimiter(2, 60_000, () => 0);
    expect(limiter.allow("a")).toBe(true);
    expect(limiter.allow("a")).toBe(true);
    expect(limiter.allow("a")).toBe(false);
  });
  it("resets after the window passes", () => {
    let t = 0;
    const limiter = createRateLimiter(1, 60_000, () => t);
    expect(limiter.allow("a")).toBe(true);
    expect(limiter.allow("a")).toBe(false);
    t = 61_000;
    expect(limiter.allow("a")).toBe(true);
  });
  it("tracks keys independently", () => {
    const limiter = createRateLimiter(1, 60_000, () => 0);
    expect(limiter.allow("a")).toBe(true);
    expect(limiter.allow("b")).toBe(true);
    expect(limiter.allow("a")).toBe(false);
  });
});
