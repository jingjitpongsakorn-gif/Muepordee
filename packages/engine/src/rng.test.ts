import { describe, expect, it } from "vitest";
import { createRng, randInt } from "./rng.ts";

describe("createRng", () => {
  it("repeats for the same seed and differs for another", () => {
    const seq = (s: number) => {
      const r = createRng(s);
      return [r(), r(), r(), r()];
    };
    expect(seq(7)).toEqual(seq(7));
    expect(seq(7)).not.toEqual(seq(8));
  });
  it("randInt stays inside [0, n)", () => {
    const r = createRng(1);
    for (let i = 0; i < 1000; i++) {
      const v = randInt(r, 5);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(5);
    }
  });
});
