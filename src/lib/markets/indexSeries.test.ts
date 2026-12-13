import { describe, it, expect } from 'vitest';
import { indexSeries, SPARK_SESSIONS } from './indexSeries';

// Tokyo sessions start at 09:00 JST (00:00 UTC); the close is 15:30 JST (06:30 UTC)
const jp = (day: string, close: number | null) => ({ date: `${day}T00:00:00Z`, close });

describe('indexSeries', () => {
  const bars = [jp('2026-12-09', 100), jp('2026-12-10', 102), jp('2026-12-11', 99)];

  it('uses the last finished close and its change against the close before', () => {
    const s = indexSeries(bars, 'JP', new Date('2026-12-11T07:00:00Z'));
    expect(s?.close).toBe(99);
    expect(s?.changePct).toBeCloseTo((99 / 102 - 1) * 100, 10);
    expect(s?.spark).toEqual([100, 102, 99]);
  });

  it('drops the bar of a session that is still open', () => {
    const s = indexSeries(bars, 'JP', new Date('2026-12-11T03:00:00Z'));
    expect(s?.close).toBe(102);
    expect(s?.changePct).toBeCloseTo(2, 10);
  });

  it('skips missing closes', () => {
    const s = indexSeries([jp('2026-12-09', 100), jp('2026-12-10', null), jp('2026-12-11', 105)], 'JP', new Date('2026-12-12T00:00:00Z'));
    expect(s?.changePct).toBeCloseTo(5, 10);
    expect(s?.spark).toEqual([100, 105]);
  });

  it('is null with fewer than two closes', () => {
    expect(indexSeries([jp('2026-12-11', 100)], 'JP', new Date('2026-12-12T00:00:00Z'))).toBeNull();
    expect(indexSeries([], 'US')).toBeNull();
  });

  it('keeps only the last sessions for the sparkline', () => {
    const many = Array.from({ length: SPARK_SESSIONS + 10 }, (_, i) => ({ date: new Date(Date.UTC(2026, 0, 1) + i * 86_400_000), close: i + 1 }));
    const s = indexSeries(many, 'US', new Date('2027-12-31T00:00:00Z'));
    expect(s?.spark).toHaveLength(SPARK_SESSIONS);
    expect(s?.spark.at(-1)).toBe(SPARK_SESSIONS + 10);
  });
});
