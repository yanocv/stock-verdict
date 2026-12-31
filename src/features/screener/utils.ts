import { industryNameId, type IndustryNameId } from '@/lib/benchmarks/industryNames';
import type { ScreenerResult } from '@/lib/screener/screenerRow';
import { japaneseNameOf } from '@/lib/search/japaneseNames';
import type { VerdictRecommendation } from '@/types';
import { japaneseKey } from '@/utils/search';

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
  /** Part of the name, in English or Japanese, or of the ticker, any case; "7203" finds 7203.T */
  query: string;
  /** One industry group (IndustryGroup.key), or null for all */
  industry: string | null;
}

export const NO_FILTER: ScreenerFilter = { verdict: 'ALL', query: '', industry: null };

/**
 * What the company cell and the industry menu show for a row (#39): the short industry name
 * when Yahoo's industry maps to one (`id`), else Yahoo's sector. `key` is what the filter compares.
 */
export interface IndustryGroup {
  key: string;
  id: IndustryNameId | null;
  sector: string;
}

export function industryGroupOf(row: ScreenerResult): IndustryGroup {
  const id = industryNameId(row.sector, row.industry, row.ticker) ?? null;
  return { key: id ?? `sector:${row.sector}`, id, sector: row.sector };
}

/**
 * Whether the typed text (as `japaneseKey` gives it) is part of the company's
 * Japanese name or starts its reading, compared as the search compares them
 * (CALCULATIONS §7.6): トヨタ, とよた and ﾄﾖﾀ find トヨタ自動車, 高島屋 finds
 * 髙島屋, ほんだ finds 本田技研工業. False outside the Nikkei 225.
 */
function fitsJapaneseName(ticker: string, typed: string): boolean {
  const japanese = japaneseNameOf(ticker);
  return typed !== '' && japanese !== null && (japaneseKey(japanese.name).includes(typed) || japaneseKey(japanese.reading).startsWith(typed));
}

/**
 * The rows that pass the filter bar. A verdict segment hides failed rows (they
 * have no verdict); "All" keeps them, at the bottom. The text finds part of the
 * name in English or Japanese (`fitsJapaneseName`), or of the ticker.
 */
export function filterResults(results: ScreenerResult[], filter: ScreenerFilter): ScreenerResult[] {
  const q = filter.query.trim().toLowerCase();
  const typedJa = japaneseKey(filter.query);
  return results.filter((r) => {
    if (filter.verdict !== 'ALL' && (r.error || r.recommendation !== filter.verdict)) {
      return false;
    }
    if (filter.industry !== null && industryGroupOf(r).key !== filter.industry) {
      return false;
    }
    return q === '' || r.name.toLowerCase().includes(q) || r.ticker.toLowerCase().includes(q) || fitsJapaneseName(r.ticker, typedJa);
  });
}

/** True when any part of the filter is set */
export function isFiltered(filter: ScreenerFilter): boolean {
  return filter.verdict !== 'ALL' || filter.query.trim() !== '' || filter.industry !== null;
}

/** The industry groups in the scan, once each, for the industry menu (sorted by their label on screen) */
export function industryGroupsOf(results: ScreenerResult[]): IndustryGroup[] {
  const groups = new Map<string, IndustryGroup>();
  for (const r of results) {
    if (r.sector || r.industry) {
      const g = industryGroupOf(r);
      groups.set(g.key, g);
    }
  }
  return [...groups.values()];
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
