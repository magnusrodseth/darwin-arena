/**
 * Minimal in-memory sliding-window rate limiter for the HTTP API.
 * Single-instance by design (the API proxy is single-instance too).
 */

type Window = number[];

const buckets = new Map<string, Window>();

const MAX_TRACKED_KEYS = 10_000;

/**
 * Returns true if the caller identified by `key` is within `limit` calls per
 * `windowMs`, and records this call. Returns false when over the limit.
 */
export function allowRequest(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;

  let window = buckets.get(key);
  if (!window) {
    // Cheap protection against unbounded growth from spoofed keys.
    if (buckets.size >= MAX_TRACKED_KEYS) {
      for (const [k, w] of buckets) {
        if (w.length === 0 || w[w.length - 1] < cutoff) buckets.delete(k);
        if (buckets.size < MAX_TRACKED_KEYS / 2) break;
      }
    }
    window = [];
    buckets.set(key, window);
  }

  while (window.length > 0 && window[0] < cutoff) {
    window.shift();
  }

  if (window.length >= limit) return false;

  window.push(now);
  return true;
}

/** Best-effort client IP for rate limiting (behind a proxy or direct). */
export function clientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  const real = request.headers.get('x-real-ip');
  if (real) return real.trim();
  return 'unknown';
}
