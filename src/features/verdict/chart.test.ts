import { describe, it, expect } from 'vitest';
import type { ChartDataPoint } from '@/types';
import { changeFrom, downsample, filterByRange, pickTicks, withAverages } from './chart';

const point = (date: string, close = 100) => ({ date, close }) as ChartDataPoint;

describe('filterByRange', () => {
  const data = [point('2026-01-01'), point('2026-11-20'), point('2026-12-10')];
  const now = new Date('2026-12-12T00:00:00Z');

  it('keeps the points inside the range', () => {
    expect(filterByRange(data, '1M', now).map((p) => p.date)).toEqual(['2026-11-20', '2026-12-10']);
  });

  it('keeps everything for MAX and nothing when no point is in range', () => {
    expect(filterByRange(data, 'MAX', now)).toHaveLength(3);
    expect(filterByRange([point('2020-01-01')], '5D', now)).toEqual([]);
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
