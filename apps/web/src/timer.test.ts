import { describe, expect, it } from "vitest";
import { formatCountdown } from "./timer.ts";

describe("formatCountdown", () => {
  it("formats whole minutes as MM:SS", () => {
    expect(formatCountdown(60)).toBe("01:00");
    expect(formatCountdown(600)).toBe("10:00");
  });
  it("pads seconds and minutes to two digits", () => {
    expect(formatCountdown(65)).toBe("01:05");
    expect(formatCountdown(9)).toBe("00:09");
    expect(formatCountdown(0)).toBe("00:00");
  });
  it("floors fractions and clamps negative values", () => {
    expect(formatCountdown(59.9)).toBe("00:59");
    expect(formatCountdown(-5)).toBe("00:00");
  });
  it("lets minutes exceed 59 for long cooks", () => {
    expect(formatCountdown(90 * 60)).toBe("90:00");
  });
});
