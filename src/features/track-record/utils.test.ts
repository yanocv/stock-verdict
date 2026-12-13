import { describe, expect, it } from 'vitest';
import type { TrackSummary } from '@/lib/track/evaluate';
import { hasFinishedHold, trackTiles } from './utils';

const h = (months: number, completeCohorts: number, avgExcess: number | null, worstDrawdown: number | null) => ({
  months, completeCohorts, avgExcess, avgExcessNoStop: avgExcess, beatShare: null, worstDrawdown,
});

describe('trackTiles', () => {
  it('shows nothing yet before any cohort finished', () => {
    const s: TrackSummary = { counted: 0, buys: 4, emptyMonths: 0, horizons: [h(6, 0, null, null), h(12, 0, null, null)], judgement: 'preliminary' };
    expect(trackTiles(s)).toEqual({ finished: 0, buys: 4, avgExcess: null, worstDrawdown: null });
    expect(hasFinishedHold(s)).toBe(false);
  });
  it('counts the longest hold and the worst drawdown of either hold', () => {
    const s: TrackSummary = { counted: 14, buys: 40, emptyMonths: 1, horizons: [h(6, 13, 0.03, 0.18), h(12, 12, 0.05, 0.12)], judgement: 'works' };
    expect(trackTiles(s)).toEqual({ finished: 12, buys: 40, avgExcess: 0.05, worstDrawdown: 0.18 });
    expect(hasFinishedHold(s)).toBe(true);
  });
});
