import { describe, expect, it } from 'vitest';
import { stockErrorKind } from './utils';

describe('stockErrorKind', () => {
  it("uses the route's code first", () => {
    expect(stockErrorKind(404, 'not_found')).toBe('notFound');
    expect(stockErrorKind(504, 'timeout')).toBe('timeout');
    expect(stockErrorKind(503, 'live_down')).toBe('liveDown');
    expect(stockErrorKind(500, 'server')).toBe('server');
    expect(stockErrorKind(429, 'busy')).toBe('busy');
  });

  it('falls back to the status without a code', () => {
    expect(stockErrorKind(429, undefined)).toBe('busy');
    expect(stockErrorKind(504, undefined)).toBe('timeout');
    expect(stockErrorKind(503, null)).toBe('liveDown');
  });

  it('never calls a codeless 404 (an HTML page) "stock not found"', () => {
    expect(stockErrorKind(404, undefined)).toBe('server');
    expect(stockErrorKind(500, 'something else')).toBe('server');
  });
});
