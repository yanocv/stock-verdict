import type { TrackSummary } from '@/lib/track/evaluate';

/** The four tiles at the top: progress toward a result, and the results so far (CALCULATIONS §12) */
export interface TrackTiles {
  /** Cohorts that finished their longest hold */
  finished: number;
  buys: number;
  /** Average vs TOPIX after the longest hold, stops included; null until a cohort finished */
  avgExcess: number | null;
  /** Worst basket drawdown of any finished cohort, either hold; null until one finished */
  worstDrawdown: number | null;
}

export function trackTiles(s: TrackSummary): TrackTiles {
  const longest = s.horizons.reduce<TrackSummary['horizons'][number] | null>((a, h) => (a === null || h.months > a.months ? h : a), null);
  const drawdowns = s.horizons.map((h) => h.worstDrawdown).filter((d): d is number => d !== null);
  return {
    finished: longest?.completeCohorts ?? 0,
    buys: s.buys,
    avgExcess: longest?.avgExcess ?? null,
    worstDrawdown: drawdowns.length > 0 ? Math.max(...drawdowns) : null,
  };
}

/** Any finished hold yet? Then the results table by hold is worth showing */
export function hasFinishedHold(s: TrackSummary): boolean {
  return s.horizons.some((h) => h.completeCohorts > 0);
}
