/**
 * Requests per visitor address in a sliding window (CALCULATIONS §1.4). Kept
 * in memory, so each server instance counts on its own: a first line against
 * one script hammering the site, not a hard cap across Vercel's instances
 * (the Vercel Firewall rule in CALCULATIONS §1.4 is that).
 */
export interface RateLimit {
  /** Counts one request for `key`; `ok: false` when it is over the limit, with seconds until the next is allowed */
  hit(key: string, now?: number): { ok: boolean; retryAfterS: number };
}

export function createRateLimit({ limit, windowMs, maxKeys = 10_000 }: { limit: number; windowMs: number; maxKeys?: number }): RateLimit {
  const hits = new Map<string, number[]>();
  return {
    hit(key, now = Date.now()) {
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return { ok: false, retryAfterS: Math.max(1, Math.ceil((recent[0]! + windowMs - now) / 1000)) };
      }
      recent.push(now);
      // Newest last, so the oldest key goes first when the map is full
      hits.delete(key);
      hits.set(key, recent);
      while (hits.size > maxKeys) {
        hits.delete(hits.keys().next().value!);
      }
      return { ok: true, retryAfterS: 0 };
    },
  };
}

/**
 * The visitor's address as the host reports it: Vercel sets `x-real-ip` and
 * `x-forwarded-for` itself, so a visitor can't choose them there. Locally
 * there is neither, and every request counts as 'local'.
 */
export function clientIp(headers: Headers): string {
  const real = headers.get('x-real-ip')?.trim();
  if (real) {
    return real;
  }
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || 'local';
}
