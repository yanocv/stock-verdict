import { describe, expect, it } from 'vitest';
import { clientIp, createRateLimit } from './rateLimit';

describe('createRateLimit', () => {
  it('allows up to the limit in the window, then says when to come back', () => {
    const limit = createRateLimit({ limit: 2, windowMs: 60_000 });
    expect(limit.hit('a', 0).ok).toBe(true);
    expect(limit.hit('a', 1_000).ok).toBe(true);
    expect(limit.hit('a', 2_000)).toEqual({ ok: false, retryAfterS: 58 });
    // Other addresses are counted on their own
    expect(limit.hit('b', 2_000).ok).toBe(true);
  });

  it('slides: a request leaves the count once it is older than the window', () => {
    const limit = createRateLimit({ limit: 1, windowMs: 10_000 });
    expect(limit.hit('a', 0).ok).toBe(true);
    expect(limit.hit('a', 9_999).ok).toBe(false);
    expect(limit.hit('a', 10_000).ok).toBe(true);
  });

  it('refused requests do not extend the wait', () => {
    const limit = createRateLimit({ limit: 1, windowMs: 10_000 });
    limit.hit('a', 0);
    limit.hit('a', 5_000);
    expect(limit.hit('a', 10_000).ok).toBe(true);
  });

  it('forgets the oldest address when it holds too many', () => {
    const limit = createRateLimit({ limit: 1, windowMs: 60_000, maxKeys: 2 });
    limit.hit('a', 0);
    limit.hit('b', 0);
    limit.hit('c', 0);
    expect(limit.hit('a', 1).ok).toBe(true);
  });
});

describe('clientIp', () => {
  it("reads the host's address headers, first x-real-ip", () => {
    expect(clientIp(new Headers({ 'x-real-ip': '203.0.113.5', 'x-forwarded-for': '198.51.100.1' }))).toBe('203.0.113.5');
    expect(clientIp(new Headers({ 'x-forwarded-for': '198.51.100.1, 10.0.0.1' }))).toBe('198.51.100.1');
    expect(clientIp(new Headers())).toBe('local');
  });
});
