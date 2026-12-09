// Fixed-window rate limiter.
// In-memory store: fine for a single instance and local dev. Phase 2 swaps the
// store for Upstash Redis so limits hold across serverless instances.
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()) {
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1 };
  }
  if (b.count >= limit) return { ok: false, remaining: 0, retryAfterMs: b.resetAt - now };
  b.count += 1;
  return { ok: true, remaining: limit - b.count };
}

export function _resetRateLimits() {
  buckets.clear();
}
