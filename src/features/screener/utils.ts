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
