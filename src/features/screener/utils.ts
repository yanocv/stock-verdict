import type { ScreenerResult } from '@/lib/screener/screenerRow';
import type { VerdictRecommendation } from '@/types';

const VERDICT_ORDER: Record<VerdictRecommendation, number> = { BUY: 0, WAIT: 1, AVOID: 2 };

/** BUY first, then WAIT, then AVOID, each by score (highest first); failed rows last */
export function sortResults(results: ScreenerResult[]): ScreenerResult[] {
  const rank = (r: ScreenerResult) => (r.error ? 3 : VERDICT_ORDER[r.recommendation]);
  return [...results].sort((a, b) => rank(a) - rank(b) || b.score - a.score);
}

/** How many rows got each verdict (failed rows not counted) */
export function countByVerdict(results: ScreenerResult[]): Record<VerdictRecommendation, number> {
  const counts = { BUY: 0, WAIT: 0, AVOID: 0 };
  for (const r of results) {
    if (!r.error) {
      counts[r.recommendation] += 1;
    }
  }
  return counts;
}

/** Verdict segment of the filter bar: all rows, or one verdict */
export type VerdictFilter = 'ALL' | VerdictRecommendation;

export interface ScreenerFilter {
  verdict: VerdictFilter;
  /** Part of the name or ticker, any case; "7203" finds 7203.T */
  query: string;
  /** One sector, or null for all */
  sector: string | null;
}

export const NO_FILTER: ScreenerFilter = { verdict: 'ALL', query: '', sector: null };

/**
 * The rows that pass the filter bar. A verdict segment hides failed rows (they
 * have no verdict); "All" keeps them, at the bottom.
 */
export function filterResults(results: ScreenerResult[], filter: ScreenerFilter): ScreenerResult[] {
  const q = filter.query.trim().toLowerCase();
  return results.filter((r) => {
    if (filter.verdict !== 'ALL' && (r.error || r.recommendation !== filter.verdict)) {
      return false;
    }
    if (filter.sector !== null && r.sector !== filter.sector) {
      return false;
    }
    return q === '' || r.name.toLowerCase().includes(q) || r.ticker.toLowerCase().includes(q);
  });
}

/** True when any part of the filter is set */
export function isFiltered(filter: ScreenerFilter): boolean {
  return filter.verdict !== 'ALL' || filter.query.trim() !== '' || filter.sector !== null;
}

/** The sectors in the scan, A–Z, for the sector menu */
export function sectorsOf(results: ScreenerResult[]): string[] {
  return [...new Set(results.map((r) => r.sector).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

/** Upside drawn up to ±100% from the centre line; beyond that the bar is full */
export const UPSIDE_BAR_MAX = 100;

/**
 * The upside bar: starts at the centre (50%) and runs right for a gain, left
 * for a loss; `left` and `width` are percent of the track.
 */
export function upsideBar(upside: number): { left: number; width: number; up: boolean } {
  const half = (Math.min(Math.abs(upside), UPSIDE_BAR_MAX) / UPSIDE_BAR_MAX) * 50;
  const up = upside >= 0;
  return { left: up ? 50 : 50 - half, width: half, up };
}

/** How many rows could not be fetched (partly failed scan) */
export function failedCount(results: ScreenerResult[]): number {
  return results.filter((r) => r.error).length;
}

/** One page of rows (pages count from 1; a page past the end gives the last one) */
export function pageOf<T>(rows: T[], page: number, size: number): { rows: T[]; page: number; pages: number; from: number; to: number } {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(Math.max(1, page), pages);
  const start = (current - 1) * size;
  const slice = rows.slice(start, start + size);
  return { rows: slice, page: current, pages, from: slice.length ? start + 1 : 0, to: start + slice.length };
}
