import { describe, it, expect } from 'vitest';
import { LiveTimeoutError } from '@/lib/demo/savedData';
import { failureResponse, isUnknownTicker, liveFailure, StockFailure } from './stockFailure';

describe('isUnknownTicker', () => {
  it("recognises Yahoo's unknown-symbol messages, in any case", () => {
    expect(isUnknownTicker(new Error('Quote not found for symbol: ZZZZQ'))).toBe(true);
    expect(isUnknownTicker(new Error('Not Found'))).toBe(true);
    expect(isUnknownTicker(new Error('No fundamentals data found for symbol: X'))).toBe(true);
  });

  it('leaves other failures alone', () => {
    expect(isUnknownTicker(new Error('fetch failed'))).toBe(false);
    expect(isUnknownTicker(new Error('HTTP 429'))).toBe(false);
  });
});

describe('liveFailure', () => {
  it('sorts live-data failures into not found, timeout and live down', () => {
    expect(liveFailure(new Error('Quote not found for symbol: ZZZZQ')).code).toBe('not_found');
    expect(liveFailure(new LiveTimeoutError(10_000)).code).toBe('timeout');
    expect(liveFailure(new Error('fetch failed')).code).toBe('live_down');
  });
});

describe('failureResponse', () => {
  it('maps each code to its status', () => {
    expect(failureResponse(new StockFailure('not_found', 'x')).status).toBe(404);
    expect(failureResponse(new StockFailure('timeout', 'x')).status).toBe(504);
    expect(failureResponse(new StockFailure('live_down', 'x')).status).toBe(503);
    expect(failureResponse(new StockFailure('busy', 'x')).status).toBe(429);
  });

  it('treats anything else as a server error, and never sends the message', () => {
    expect(failureResponse(new TypeError('boom'))).toEqual({ status: 500, body: { code: 'server' } });
    expect(failureResponse(new StockFailure('not_found', new Error('Quote not found for symbol: X-INJECTED'))).body).toEqual({ code: 'not_found' });
  });
});
