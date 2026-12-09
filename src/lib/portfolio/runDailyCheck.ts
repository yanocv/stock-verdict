import type { PortfolioStore } from '@/lib/db/portfolioStore';
import type { VerdictLog } from '@/lib/db/verdictLog';
import { checkPosition, type CheckAlert } from './dailyCheck';

export interface DailyCheckSummary {
  checked: number;
  /** Open positions with no price today (skipped, nothing changed) */
  noPrice: string[];
  alerts: (CheckAlert & { positionId: number; ticker: string })[];
}

/**
 * Runs the daily check over every open position (CALCULATIONS §11). Prices
 * come from the caller (ticker → today's price); the fair value and verdict
 * come from the latest logged verdict of the stock. Saves the new peak, the
 * last verdict and any alerts.
 */
export function runDailyCheck(
  store: PortfolioStore,
  verdictLog: VerdictLog | null,
  prices: Readonly<Record<string, number>>
): DailyCheckSummary {
  const rules = store.rules();
  const summary: DailyCheckSummary = { checked: 0, noPrice: [], alerts: [] };

  for (const pos of store.openPositions()) {
    const price = prices[pos.ticker];
    if (price === undefined || !(price > 0)) {
      summary.noPrice.push(pos.ticker);
      continue;
    }
    const latest = verdictLog?.latest(pos.ticker) ?? null;
    const result = checkPosition(
      {
        position: pos,
        price,
        fairValue: latest?.fairValue ?? null,
        verdict: latest?.recommendation ?? null,
        alreadyFired: store.firedTypes(pos.id),
      },
      rules
    );
    store.applyCheck(pos.id, result, latest?.id ?? null);
    summary.checked++;
    summary.alerts.push(...result.alerts.map((a) => ({ ...a, positionId: pos.id, ticker: pos.ticker })));
  }
  return summary;
}
