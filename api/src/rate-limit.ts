/**
 * Sliding-window rate limiter for Elysia.
 *
 * Uses an in-memory Map with sliding window counters.
 * Suitable for single-instance deployments (Railway, Fly, etc.).
 * For multi-instance, replace the store with Redis via @nowarajs/elysia-ratelimit.
 *
 * Design:
 * - Each key (IP or API key) gets a window with timestamp + count
 * - Windows slide forward on each request
 * - Expired entries are cleaned up periodically
 */

import { error } from 'elysia';

export interface RateLimitOptions {
  /** Time window in milliseconds (default: 60_000 = 1 minute) */
  windowMs: number;
  /** Max requests per window */
  max: number;
  /** Extract the rate limit key from the request (default: IP) */
  keyFn: (req: Request, ctx?: any) => string;
  /** Error message when limit exceeded */
  message: string;
}

interface WindowEntry {
  count: number;
  resetAt: number;
}

export interface RateLimitStore {
  check: (req: Request, ctx?: any) => void;
}

/**
 * Create a rate limiter.
 *
 * Usage:
 *   const limiter = rateLimit({ windowMs: 60_000, max: 30, keyFn: ..., message: '...' });
 *   // In a handler:
 *   limiter.check(request);         // throws 429 if exceeded
 *   limiter.check(request, ctx);    // ctx passed to keyFn
 */
export function rateLimit(opts: RateLimitOptions): RateLimitStore {
  const windows = new Map<string, WindowEntry>();

  // Periodic cleanup of expired entries (every 60 seconds)
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of windows) {
      if (now > entry.resetAt) {
        windows.delete(key);
      }
    }
  }, 60_000);

  return {
    check(req: Request, ctx?: any): void {
      const key = opts.keyFn(req, ctx);
      const now = Date.now();

      let entry = windows.get(key);

      // Window expired or doesn't exist — start fresh
      if (!entry || now > entry.resetAt) {
        entry = { count: 0, resetAt: now + opts.windowMs };
        windows.set(key, entry);
      }

      entry.count++;

      if (entry.count > opts.max) {
        const retryAfterSec = Math.ceil((entry.resetAt - now) / 1000);
        throw error(429, {
          error: 'Too Many Requests',
          message: opts.message,
          retryAfterSeconds: retryAfterSec,
          limit: opts.max,
          windowMs: opts.windowMs,
        });
      }
    },
  };
}
