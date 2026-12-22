export interface RateLimiter {
  allow(key: string): boolean;
}

/** Fixed-window counter per key. Stateless enough for a single Worker isolate. */
export function createRateLimiter(max: number, windowMs: number, now: () => number = Date.now): RateLimiter {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return {
    allow(key) {
      const t = now();
      const cur = hits.get(key);
      if (!cur || t >= cur.resetAt) {
        hits.set(key, { count: 1, resetAt: t + windowMs });
        return true;
      }
      if (cur.count >= max) return false;
      cur.count += 1;
      return true;
    },
  };
}
