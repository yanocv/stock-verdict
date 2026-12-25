import { describe, it, expect } from 'vitest';
import { splitScreenerEvents, toScreenerEvent } from './screenerStream';

describe('toScreenerEvent', () => {
  it('reads the saved-scan marker', () => {
    expect(toScreenerEvent({ savedAsOf: '2026-12-11T02:02:00Z' })).toEqual({ type: 'saved', savedAsOf: '2026-12-11T02:02:00Z' });
  });

  it('reads when a live scan started', () => {
    expect(toScreenerEvent({ scannedAt: '2026-12-26T01:00:00Z', total: 225 })).toEqual({ type: 'scanned', scannedAt: '2026-12-26T01:00:00Z', total: 225 });
  });

  it('reads the end of the scan, with or without a fatal error', () => {
    expect(toScreenerEvent({ done: true })).toEqual({ type: 'done', fatalError: null });
    expect(toScreenerEvent({ done: true, fatalError: 'Yahoo down' })).toEqual({ type: 'done', fatalError: 'Yahoo down' });
  });

  it('strips processed and total from a row', () => {
    const event = toScreenerEvent({ ticker: '7203.T', score: 6.1, processed: 3, total: 225 });
    expect(event).toEqual({ type: 'row', processed: 3, row: { ticker: '7203.T', score: 6.1 } });
  });

  it('ignores values that are not objects', () => {
    expect(toScreenerEvent(null)).toBeNull();
    expect(toScreenerEvent('x')).toBeNull();
  });
});

describe('splitScreenerEvents', () => {
  it('keeps the unfinished last line for the next chunk', () => {
    const { events, rest } = splitScreenerEvents('data: {"done":true}\n\ndata: {"tick');
    expect(events).toEqual([{ type: 'done', fatalError: null }]);
    expect(rest).toBe('data: {"tick');
  });

  it('skips malformed and non-data lines', () => {
    const { events } = splitScreenerEvents(': ping\ndata: {oops\ndata: {"savedAsOf":"d"}\n');
    expect(events).toEqual([{ type: 'saved', savedAsOf: 'd' }]);
  });
});
