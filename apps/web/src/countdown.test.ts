import { describe, expect, it } from "vitest";
import {
  createCountdown,
  formatClock,
  pauseCountdown,
  remainingAt,
  resetCountdown,
  startCountdown,
  tickCountdown,
} from "./countdown.ts";

describe("countdown", () => {
  it("starts idle with the full time", () => {
    const c = createCountdown(5);
    expect(c).toMatchObject({ status: "idle", totalMs: 300_000, remainingMs: 300_000, endsAt: null });
  });

  it("counts down from the wall clock, not from ticks", () => {
    const c = startCountdown(createCountdown(5), 1_000);
    expect(remainingAt(c, 1_000)).toBe(300_000);
    expect(remainingAt(c, 61_000)).toBe(240_000);
    // A sleeping tab wakes up much later: the time is still right.
    expect(remainingAt(c, 250_000)).toBe(51_000);
  });

  it("pauses and resumes without losing time", () => {
    const running = startCountdown(createCountdown(2), 0);
    const paused = pauseCountdown(running, 30_000);
    expect(paused.status).toBe("paused");
    expect(remainingAt(paused, 999_999)).toBe(90_000);
    const resumed = startCountdown(paused, 100_000);
    expect(remainingAt(resumed, 160_000)).toBe(30_000);
  });

  it("finishes at zero and stays finished", () => {
    const c = startCountdown(createCountdown(1), 0);
    expect(tickCountdown(c, 59_999).status).toBe("running");
    const done = tickCountdown(c, 60_000);
    expect(done).toMatchObject({ status: "done", remainingMs: 0, endsAt: null });
    expect(startCountdown(done, 70_000)).toBe(done);
    expect(tickCountdown(done, 80_000)).toBe(done);
  });

  it("resets to the full time", () => {
    const paused = pauseCountdown(startCountdown(createCountdown(3), 0), 10_000);
    expect(resetCountdown(paused)).toMatchObject({ status: "idle", remainingMs: 180_000 });
  });

  it("does nothing for an empty countdown and clamps bad input", () => {
    const empty = createCountdown(0);
    expect(startCountdown(empty, 0)).toBe(empty);
    expect(createCountdown(-4).totalMs).toBe(0);
    expect(createCountdown(Number.NaN).totalMs).toBe(0);
    expect(createCountdown(99_999).totalMs).toBe(24 * 60 * 60 * 1000);
  });

  it("ignores pause when not running", () => {
    const c = createCountdown(1);
    expect(pauseCountdown(c, 5)).toBe(c);
  });
});

describe("formatClock", () => {
  it("formats minutes and seconds", () => {
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(65_000)).toBe("01:05");
    expect(formatClock(20 * 60_000)).toBe("20:00");
  });
  it("rounds up partial seconds", () => {
    expect(formatClock(59_001)).toBe("01:00");
    expect(formatClock(1)).toBe("00:01");
  });
  it("shows hours from one hour", () => {
    expect(formatClock(3_600_000)).toBe("1:00:00");
    expect(formatClock(3_725_000)).toBe("1:02:05");
  });
  it("never shows a negative time", () => {
    expect(formatClock(-5000)).toBe("00:00");
  });
});
