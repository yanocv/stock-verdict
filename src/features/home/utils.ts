import type { ScreenerResult } from '@/lib/screener/screenerRow';

/** Cards shown under "From the latest Nikkei 225 scan" on Home */
export const HIGHLIGHT_COUNT = 4;

/**
 * The scan rows shown on Home (CALCULATIONS §1.2): the two highest-scoring
 * BUYs, the highest-scoring WAIT and the lowest-scoring AVOID, so every
 * verdict is seen; when a verdict has too few rows, the highest-scoring rows
 * left fill the gap. Rows whose data failed are never shown. Order: BUY, WAIT, AVOID.
 */
export function scanHighlights(results: readonly ScreenerResult[], count: number = HIGHLIGHT_COUNT): ScreenerResult[] {
  const rows = results.filter((r) => !r.error).sort((a, b) => b.score - a.score);
  const of = (rec: ScreenerResult['recommendation']) => rows.filter((r) => r.recommendation === rec);
  const picked = [...of('BUY').slice(0, 2), ...of('WAIT').slice(0, 1), ...of('AVOID').slice(-1)];
  for (const r of rows) {
    if (picked.length >= count) {
      break;
    }
    if (!picked.includes(r)) {
      picked.push(r);
    }
  }
  const order = { BUY: 0, WAIT: 1, AVOID: 2 } as const;
  return picked
    .slice(0, count)
    .sort((a, b) => order[a.recommendation] - order[b.recommendation] || b.score - a.score);
}

export type HighlightReason =
  | { key: 'homeScanWarnings'; values: { count: number } }
  | { key: 'homeScanAbove' | 'homeScanBelow'; values: { pct: number } }
  | { key: 'homeScanNoValue'; values: Record<string, never> };

/**
 * One line under a scan card: data warnings first (any of them blocks a BUY,
 * CALCULATIONS §6.4a), else where our fair value sits against the price.
 */
export function highlightReason(row: Pick<ScreenerResult, 'dataWarnings' | 'upside'>): HighlightReason {
  if (row.dataWarnings > 0) {
    return { key: 'homeScanWarnings', values: { count: row.dataWarnings } };
  }
  if (row.upside === null) {
    return { key: 'homeScanNoValue', values: {} };
  }
  return row.upside >= 0
    ? { key: 'homeScanAbove', values: { pct: row.upside } }
    : { key: 'homeScanBelow', values: { pct: -row.upside } };
}
