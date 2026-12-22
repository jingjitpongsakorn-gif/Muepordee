/**
 * Countdown for a recipe step. Pure state machine: callers pass the clock in (`now`, in ms),
 * so it is easy to test and stays correct when a phone tab sleeps (we compare wall-clock times
 * instead of counting ticks).
 */
export type CountdownStatus = "idle" | "running" | "paused" | "done";

export interface Countdown {
  status: CountdownStatus;
  /** Full length in ms. */
  totalMs: number;
  /** Time left when not running (idle, paused, done). */
  remainingMs: number;
  /** Wall-clock time (ms) when a running countdown reaches zero. */
  endsAt: number | null;
}

/** Longest allowed countdown: 24 hours. Guards against bad recipe data. */
const MAX_MS = 24 * 60 * 60 * 1000;

export function createCountdown(minutes: number): Countdown {
  const ms = Number.isFinite(minutes) ? Math.min(MAX_MS, Math.max(0, Math.round(minutes * 60_000))) : 0;
  return { status: "idle", totalMs: ms, remainingMs: ms, endsAt: null };
}

/** Time left at `now`, never negative. */
export function remainingAt(c: Countdown, now: number): number {
  if (c.status === "running" && c.endsAt !== null) return Math.max(0, c.endsAt - now);
  return c.remainingMs;
}

/** Start, or resume after a pause. Does nothing for an empty or finished countdown. */
export function startCountdown(c: Countdown, now: number): Countdown {
  if (c.status === "running" || c.status === "done" || c.remainingMs <= 0) return c;
  return { ...c, status: "running", endsAt: now + c.remainingMs };
}

export function pauseCountdown(c: Countdown, now: number): Countdown {
  if (c.status !== "running") return c;
  return { ...c, status: "paused", remainingMs: remainingAt(c, now), endsAt: null };
}

export function resetCountdown(c: Countdown): Countdown {
  return { ...c, status: "idle", remainingMs: c.totalMs, endsAt: null };
}

/** Moves a running countdown to "done" once its time is up. Safe to call as often as you like. */
export function tickCountdown(c: Countdown, now: number): Countdown {
  if (c.status === "running" && remainingAt(c, now) <= 0) {
    return { ...c, status: "done", remainingMs: 0, endsAt: null };
  }
  return c;
}

/** "MM:SS", or "H:MM:SS" from one hour. Rounds up, so 0:00 only shows when it is really over. */
export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const two = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
}
