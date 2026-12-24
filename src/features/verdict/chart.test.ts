import { describe, it, expect } from 'vitest';
import type { ChartDataPoint } from '@/types';
import { ALL_LINES_ON, changeFrom, downsample, filterByRange, niceTicks, pickTicks, stepDecimals, toggleLine, visibleExtent, withAverages } from './chart';

const point = (date: string, close = 100) => ({ date, close }) as ChartDataPoint;

describe('filterByRange', () => {
  const data = [point('2026-01-01'), point('2026-11-20'), point('2026-12-10')];
  const now = new Date('2026-12-12T00:00:00Z');

  it('keeps the points inside the range', () => {
    expect(filterByRange(data, '1M', now).map((p) => p.date)).toEqual(['2026-11-20', '2026-12-10']);
  });

  it('keeps everything for MAX and nothing when no point is in range', () => {
    expect(filterByRange(data, 'MAX', now)).toHaveLength(3);
    expect(filterByRange([point('2020-01-01')], '1M', now)).toEqual([]);
  });

  it('starts YTD on 1 January of this year', () => {
    const ytd = [point('2025-12-30'), point('2026-01-01'), point('2026-06-01')];
    expect(filterByRange(ytd, 'YTD', now).map((p) => p.date)).toEqual(['2026-01-01', '2026-06-01']);
  });
});

describe('downsample', () => {
  it('thins long series and keeps the last point', () => {
    const points = Array.from({ length: 1000 }, (_, i) => i);
    const out = downsample(points, 400);
    expect(out.length).toBeLessThanOrEqual(501);
    expect(out[out.length - 1]).toBe(999);
  });
});

describe('pickTicks', () => {
  it('labels every point when there are few', () => {
    expect(pickTicks([point('a'), point('b')], 6).size).toBe(2);
  });
});

describe('changeFrom', () => {
  it('gives the change and percent from the first close', () => {
    expect(changeFrom(100, 110)).toEqual({ delta: 10, pct: 10, up: true });
    expect(changeFrom(0, 5).pct).toBe(0);
  });
});

describe('withAverages', () => {
  it('averages the last 50 and 200 closes, null until there are enough', () => {
    const data = Array.from({ length: 200 }, (_, i) => point(`d${i}`, i + 1));
    const out = withAverages(data);
    expect(out[48]!.sma50).toBeNull();
    expect(out[49]!.sma50).toBe(25.5);
    expect(out[199]!.sma50).toBe(175.5);
    expect(out[198]!.sma200).toBeNull();
    expect(out[199]!.sma200).toBe(100.5);
  });
});

describe('toggleLine', () => {
  it('hides and shows a line', () => {
    const off = toggleLine(ALL_LINES_ON, 'fair');
    expect(off.fair).toBe(false);
    expect(toggleLine(off, 'fair').fair).toBe(true);
  });

  it('keeps the last line on', () => {
    const onlyPrice = { close: true, sma50: false, sma200: false, fair: false };
    expect(toggleLine(onlyPrice, 'close')).toBe(onlyPrice);
  });

  it('counts only the lines that have data', () => {
    // No fair value: hiding the price would leave nothing drawn
    const lines = { close: true, sma50: false, sma200: false, fair: true };
    expect(toggleLine(lines, 'close', ['close', 'sma50', 'sma200'])).toBe(lines);
  });
});

describe('visibleExtent', () => {
  const pts = [
    { date: '2026-01-01', close: 3100, sma50: 3000, sma200: null },
    { date: '2026-01-02', close: 3400, sma50: 3050, sma200: 2900 },
  ] as unknown as Parameters<typeof visibleExtent>[0];

  it('covers every line that is on, fair value included', () => {
    expect(visibleExtent(pts, ALL_LINES_ON, 5430)).toEqual([2900, 5430]);
  });

  it('rescales when the fair value is hidden (7203: ¥5,430 no longer squashes the price)', () => {
    expect(visibleExtent(pts, { ...ALL_LINES_ON, fair: false, sma200: false }, 5430)).toEqual([3000, 3400]);
  });

  it('is null when no line has a value', () => {
    expect(visibleExtent(pts, { close: false, sma50: false, sma200: false, fair: true }, null)).toBeNull();
  });
});

describe('niceTicks', () => {
  it('uses round steps that cover the range', () => {
    expect(niceTicks(2700, 3900)).toEqual({ ticks: [2500, 3000, 3500, 4000], step: 500 });
  });

  it('gives whole dollars for a US price', () => {
    const { ticks, step } = niceTicks(196, 232);
    expect(step).toBe(10);
    expect(ticks[0]).toBe(190);
    expect(ticks.at(-1)).toBe(240);
  });

  it('never goes below zero and handles a flat line', () => {
    expect(niceTicks(1, 40).ticks[0]).toBe(0);
    const flat = niceTicks(100, 100);
    expect(flat.ticks[0]).toBeLessThan(100);
    expect(flat.ticks.at(-1)).toBeGreaterThan(100);
  });
});

describe('stepDecimals', () => {
  it('shows only the decimals the step needs', () => {
    expect(stepDecimals(500)).toBe(0);
    expect(stepDecimals(0.5)).toBe(1);
    expect(stepDecimals(0.25)).toBe(2);
  });
});
