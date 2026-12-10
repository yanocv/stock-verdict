import { describe, it, expect } from 'vitest';
import type { Bar } from '@/lib/track/evaluate';
import { sma, isFallingAt, momentum12m1, firstTradingDays, buildCohorts, runPriceBacktest, PRICE_SIGNALS } from './priceSignals';
import { formatBacktest } from './report';

/** Weekday bars from 2020-01-01, close = f(i). */
function series(n: number, f: (i: number) => number): Bar[] {
  const out: Bar[] = [];
  const d = new Date(Date.UTC(2020, 0, 1));
  while (out.length < n) {
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) {
      out.push({ date: d.toISOString().slice(0, 10), close: f(out.length) });
    }
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

describe('price signals', () => {
  it('moving average, falling and 12-1 momentum', () => {
    expect(sma([1, 2, 3, 4], 2)).toBe(3.5);
    expect(sma([1], 2)).toBeNull();
    const down = Array.from({ length: 200 }, (_, i) => 200 - i);
    expect(isFallingAt(down)).toBe(true);
    expect(isFallingAt(down.slice().reverse())).toBe(false);
    expect(isFallingAt(down.slice(0, 199))).toBeNull();
    const up = Array.from({ length: 253 }, (_, i) => 100 + i);
    expect(momentum12m1(up)).toBeCloseTo(331 / 100 - 1);
    expect(momentum12m1(up.slice(1))).toBeNull();
  });

  it('first trading day of each month, from a month on', () => {
    const bench = series(70, () => 100);
    expect(firstTradingDays(bench, '2020-02')).toEqual(['2020-02-03', '2020-03-02', '2020-04-01']);
  });

  it('cohorts use only closes known on the signal day; stocks need 200 closes', () => {
    const bench = series(400, () => 100);
    const bars = {
      UP: series(400, (i) => 100 + i),
      DOWN: series(400, (i) => 500 - i),
      NEW: series(400, (i) => 100 + i).slice(300),
    };
    const falling = PRICE_SIGNALS.find((s) => s.id === 'falling')!;
    const notFalling = PRICE_SIGNALS.find((s) => s.id === 'not-falling')!;
    const first = buildCohorts(falling, bars, bench, '2020-11')[0]!;
    expect(first.runAt).toMatch(/^2020-11-\d{2}T06:30:00.000Z$/); // after the Tokyo close
    expect(first.tickers).toEqual(['DOWN']);
    expect(buildCohorts(notFalling, bars, bench, '2020-11')[0]!.tickers).toEqual(['UP']);
  });

  it('runs every signal through the TOPIX rules and reports them', () => {
    const bench = series(700, (i) => 100 + i * 0.05);
    const bars = { UP: series(700, (i) => 100 + i * 0.2), DOWN: series(700, (i) => 400 - i * 0.3), FLAT: series(700, () => 100) };
    const results = runPriceBacktest(bars, bench, '2020-11');
    const all = results.find((r) => r.signal.id === 'all')!;
    expect(all.summary.horizons[1]!.completeCohorts).toBeGreaterThan(0);
    const up = results.find((r) => r.signal.id === 'not-falling')!.summary.horizons[1]!.avgExcess!;
    const down = results.find((r) => r.signal.id === 'falling')!.summary.horizons[1]!.avgExcess!;
    expect(up).toBeGreaterThan(down);
    const md = formatBacktest(results, { runAt: '2026-12-10T00:00:00Z', fromMonth: '2020-11', universe: 3, priced: 3, lastDate: bench.at(-1)!.date });
    expect(md).toContain('survivorship');
    expect(md).toContain('| Falling (under both averages) |');
  });
});
