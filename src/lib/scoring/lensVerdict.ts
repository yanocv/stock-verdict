import type { InvestorCheck, VerdictRecommendation } from '@/types';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';

/**
 * Verdict on an investor lens card: business fit and price together
 * (owner, 2026-12-03). Before, a card only counted its checks, so Kubota
 * showed "AVOID" while trading under the card's own buy-below.
 *
 * - AVOID: at most `lenses.weakFitShare` of the checks pass. Not this
 *   investor's kind of business, whatever the price (like the main verdict,
 *   where AVOID is only for a weak business).
 * - BUY: at least `lenses.strongFitShare` pass and the price is at or below
 *   the card's buy-below.
 * - WAIT: anything in between, or no buy-below to compare with.
 */
export function lensVerdict(
  checks: InvestorCheck[],
  price: number,
  buyBelow: number | null
): VerdictRecommendation {
  const { strongFitShare, weakFitShare } = DEFAULT_ENGINE_PARAMS.lenses;
  const share = checks.length > 0 ? checks.filter((c) => c.passed).length / checks.length : 0;
  if (share <= weakFitShare + 1e-9) {return 'AVOID';}
  if (share >= strongFitShare - 1e-9 && buyBelow !== null && price > 0 && price <= buyBelow) {return 'BUY';}
  return 'WAIT';
}
