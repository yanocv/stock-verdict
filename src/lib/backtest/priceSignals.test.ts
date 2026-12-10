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

describe('stop comparison', () => {
  it('a wider stop is hit less often; weekly checks skip a one-day dip; trailing locks in a gain', async () => {
    const { compareStops } = await import('./priceSignals');
    const { evaluateCohort } = await import('@/lib/track/evaluate');
    const bench = series(700, () => 100);
    // Falls 18% for one day each month, then recovers
    const dip = series(700, (i) => (i % 21 === 10 ? 82 : 100));
    const rows = compareStops({ DIP: dip }, bench, '2020-11');
    const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
    expect(byId['daily-15']!.stoppedShare).toBeGreaterThan(0.8); // all but cohorts that entered on a dip day
    expect(byId['daily-20']!.stoppedShare).toBe(0);
    expect(byId['none']!.stoppedShare).toBe(0);

    // A Wednesday dip is not seen by the weekly check (Friday closes are back at 100)
    const weekly = series(700, (i) => (i % 5 === 0 ? 82 : 100)); // the series starts on a Wednesday
    const cohort = { id: 1, month: '2020-11', runAt: '2020-11-02T06:30:00.000Z', pilot: false, engineVersionId: null, tickers: ['W'] };
    const w = evaluateCohort(cohort, { W: weekly }, bench, { pct: 0.15, basis: 'weekly', trailing: false });
    const d = evaluateCohort(cohort, { W: weekly }, bench, { pct: 0.15, basis: 'daily', trailing: false });
    expect(w.horizons[1]!.stocks[0]!.exitReason).toBe('held');
    expect(d.horizons[1]!.stocks[0]!.exitReason).toBe('stop');

    // Rises to 150 then falls to 115: a 20% trailing stop sells near 120, a fixed one never
    const peak = series(700, (i) => (i < 100 ? 100 + i / 2 : Math.max(115, 150 - (i - 100)))); // peak within the 12 months
    const t = evaluateCohort({ ...cohort, runAt: '2020-01-01T06:30:00.000Z', tickers: ['P'] }, { P: peak }, bench, { pct: 0.2, basis: 'daily', trailing: true });
    expect(t.horizons[1]!.stocks[0]!.exitReason).toBe('stop');
    expect(t.horizons[1]!.stocks[0]!.ret!).toBeGreaterThan(0.1);
  });
});
