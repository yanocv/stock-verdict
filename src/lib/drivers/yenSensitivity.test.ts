import { describe, it, expect } from 'vitest';
import type { ChartDataPoint } from '@/types';
import { YEN_MIN_WEEKS, yenSensitivity } from './yenSensitivity';

/** Independent deterministic noise in [−1, 1]: one seeded generator (mulberry32) per series */
const streams = new Map<number, number[]>();
const noise = (i: number, seed: number) => {
  if (!streams.has(seed)) {
    let a = seed * 2654435761;
    const out: number[] = [];
    for (let k = 0; k < 200; k++) {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      out.push((((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1);
    }
    streams.set(seed, out);
  }
  return streams.get(seed)![i]!;
};

/** One close per week (Fridays from 2024-01-05) built from weekly returns */
const series = (returns: number[]): ChartDataPoint[] => {
  let close = 100;
  const out: ChartDataPoint[] = [{ date: new Date(Date.UTC(2024, 0, 5)).toISOString(), open: 100, high: 100, low: 100, close: 100, volume: 0 }];
  returns.forEach((r, i) => {
    close *= 1 + r;
    out.push({ date: new Date(Date.UTC(2024, 0, 5 + 7 * (i + 1))).toISOString(), open: close, high: close, low: close, close, volume: 0 });
  });
  return out;
};

const WEEKS = 104;
const market = Array.from({ length: WEEKS }, (_, i) => 0.02 * noise(i, 1));
const fx = Array.from({ length: WEEKS }, (_, i) => 0.01 * noise(i, 2));

describe('yenSensitivity (measured, apart from the market)', () => {
  it('finds an exporter-like link: +0.8% for a 1% weaker yen', () => {
    const stock = market.map((m, i) => 0.6 * m + 0.8 * fx[i]! + 0.002 * noise(i, 3));
    const r = yenSensitivity(series(stock), series(market), series(fx))!;
    expect(r.weeks).toBe(WEEKS);
    expect(r.perWeakerYenPct).toBeCloseTo(0.8, 1);
    expect(r.link).toBe('helps');
  });

  it('finds an importer-like link as hurts', () => {
    const stock = market.map((m, i) => m - 0.7 * fx[i]! + 0.002 * noise(i, 4));
    expect(yenSensitivity(series(stock), series(market), series(fx))!.link).toBe('hurts');
  });

  it('a stock that only follows the market has no clear yen link, even though the yen and the market move together', () => {
    const linkedMarket = fx.map((f, i) => 0.5 * f + 0.02 * noise(i, 5));
    const stock = linkedMarket.map((m, i) => 1.1 * m + 0.01 * noise(i, 6));
    expect(yenSensitivity(series(stock), series(linkedMarket), series(fx))!.link).toBe('unclear');
  });

  it('is null with too little shared history', () => {
    const short = YEN_MIN_WEEKS - 1;
    expect(yenSensitivity(series(market.slice(0, short)), series(market.slice(0, short)), series(fx.slice(0, short)))).toBeNull();
    expect(yenSensitivity(series(market), series(market), null)).toBeNull();
  });
});
