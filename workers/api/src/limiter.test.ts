import { describe, expect, it } from "vitest";
import { createRateLimiter } from "./limiter.ts";

describe("rate limiter", () => {
  it("allows the limit and then blocks with a retry time", () => {
    const l = createRateLimiter({ limit: 3, windowMs: 60_000 });
    expect(l.check("a", 0)).toEqual({ allowed: true, remaining: 2 });
    expect(l.check("a", 1_000)).toEqual({ allowed: true, remaining: 1 });
    expect(l.check("a", 2_000)).toEqual({ allowed: true, remaining: 0 });
    expect(l.check("a", 3_000)).toEqual({ allowed: false, retryAfterSec: 57 });
    expect(l.check("a", 59_999)).toEqual({ allowed: false, retryAfterSec: 1 });
  });

  it("starts a new window after the time is up", () => {
    const l = createRateLimiter({ limit: 1, windowMs: 1_000 });
    expect(l.check("a", 0).allowed).toBe(true);
    expect(l.check("a", 500).allowed).toBe(false);
    expect(l.check("a", 1_000).allowed).toBe(true);
  });

  it("counts each key on its own", () => {
    const l = createRateLimiter({ limit: 1, windowMs: 60_000 });
    expect(l.check("a", 0).allowed).toBe(true);
    expect(l.check("b", 0).allowed).toBe(true);
    expect(l.check("a", 1).allowed).toBe(false);
  });

  it("does not grow without bound", () => {
    const l = createRateLimiter({ limit: 5, windowMs: 60_000, maxKeys: 100 });
    for (let i = 0; i < 10_000; i++) l.check(`ip-${i}`, i);
    expect(l.size()).toBeLessThanOrEqual(100);
  });

  it("frees expired keys first when it is full", () => {
    const l = createRateLimiter({ limit: 5, windowMs: 1_000, maxKeys: 3 });
    l.check("old1", 0);
    l.check("old2", 0);
    l.check("live", 900);
    l.check("new", 1_500); // full: old1 and old2 expired, live is kept
    expect(l.check("live", 1_600)).toEqual({ allowed: true, remaining: 3 });
  });
});
