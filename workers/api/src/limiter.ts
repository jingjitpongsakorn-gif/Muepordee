export interface RateLimiterOptions {
  /** Requests allowed per window and per key. */
  limit: number;
  windowMs: number;
  /** Most keys kept in memory. Old windows are dropped first, then the oldest keys. */
  maxKeys?: number;
}

export type RateDecision = { allowed: true; remaining: number } | { allowed: false; retryAfterSec: number };

export interface RateLimiter {
  check(key: string, now: number): RateDecision;
  size(): number;
}

/**
 * Fixed-window counter in memory. It is per Worker instance, so it slows down one noisy client
 * but is not a global quota: the AI key also needs a daily cap on the provider side (planned for 29 Dec).
 */
export function createRateLimiter(opts: RateLimiterOptions): RateLimiter {
  const { limit, windowMs } = opts;
  const maxKeys = opts.maxKeys ?? 5000;
  const windows = new Map<string, { start: number; count: number }>();

  const prune = (now: number): void => {
    for (const [key, w] of windows) if (now - w.start >= windowMs) windows.delete(key);
    // Still too many (a flood of different keys): drop the oldest. Map keeps insertion order.
    for (const key of windows.keys()) {
      if (windows.size < maxKeys) break;
      windows.delete(key);
    }
  };

  return {
    check(key, now) {
      const w = windows.get(key);
      if (!w || now - w.start >= windowMs) {
        if (windows.size >= maxKeys) prune(now);
        windows.delete(key); // re-insert so the newest window is last
        windows.set(key, { start: now, count: 1 });
        return { allowed: true, remaining: limit - 1 };
      }
      if (w.count >= limit) {
        return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((w.start + windowMs - now) / 1000)) };
      }
      w.count++;
      return { allowed: true, remaining: limit - w.count };
    },
    size: () => windows.size,
  };
}
