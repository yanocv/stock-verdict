import { describe, it, expect } from 'vitest';
import { decisionPriceFor } from './analyzeStock';
import type { ChartDataPoint } from '@/types';

const bar = (date: string, close: number): ChartDataPoint => ({ date, open: close, high: close, low: close, close, volume: 0 });
const history = [bar('2026-12-08', 4790), bar('2026-12-09', 4811), bar('2026-12-10', 4835)];

describe('decisionPriceFor', () => {
  it('during the Tokyo session: the previous close, the same all day', () => {
    for (const time of ['2026-12-10T00:30:00Z', '2026-12-10T01:07:00Z', '2026-12-10T06:00:00Z']) {
      expect(decisionPriceFor(history, 4900, '8253.T', new Date(time)).decisionPrice).toEqual({ price: 4811, date: '2026-12-09', live: false });
    }
  });
  it("after the close: today's close", () => {
    const r = decisionPriceFor(history, 4900, '8253.T', new Date('2026-12-10T07:00:00Z'));
    expect(r.decisionPrice.price).toBe(4835);
    expect(r.closedHistory).toHaveLength(3);
  });
  it('no history: the live price', () => {
    expect(decisionPriceFor([], 4900, '8253.T').decisionPrice).toEqual({ price: 4900, date: null, live: true });
  });
});
