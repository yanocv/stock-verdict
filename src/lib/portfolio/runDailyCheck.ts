import type { CheckTrigger, PortfolioStore } from '@/lib/db/portfolioStore';
import type { VerdictLog } from '@/lib/db/verdictLog';
import type { LivePrice } from '@/lib/services/quoteService';
import { checkPosition, type CheckAlert } from './dailyCheck';
import { checkDue, isWeekClose, marketOf } from '@/lib/markets/marketClose';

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
 * last verdict and any alerts, and records the run (`daily_checks`).
 */
export async function runDailyCheck(
  store: PortfolioStore,
  verdictLog: VerdictLog | null,
  prices: Readonly<Record<string, number>>,
  trigger: CheckTrigger = 'manual',
  now: Date = new Date()
): Promise<DailyCheckSummary> {
  const rules = await store.rules();
  const summary: DailyCheckSummary = { checked: 0, noPrice: [], alerts: [] };

  for (const pos of await store.openPositions()) {
    const price = prices[pos.ticker];
    if (price === undefined || !(price > 0)) {
      summary.noPrice.push(pos.ticker);
      continue;
    }
    const latest = verdictLog ? await verdictLog.latest(pos.ticker) : null;
    const result = checkPosition(
      {
        position: pos,
        price,
        fairValue: latest?.fairValue ?? null,
        verdict: latest?.recommendation ?? null,
        alreadyFired: await store.firedTypes(pos.id),
        weekClose: isWeekClose(marketOf(pos.ticker), now),
      },
      rules
    );
    await store.applyCheck(pos.id, result, latest?.id ?? null);
    summary.checked++;
    summary.alerts.push(...result.alerts.map((a) => ({ ...a, positionId: pos.id, ticker: pos.ticker })));
  }
  await store.recordCheck({ trigger, positionsChecked: summary.checked, alerts: summary.alerts.length, noPrice: summary.noPrice });
  return summary;
}

export const priceMap = (live: Readonly<Record<string, LivePrice>>): Record<string, number> =>
  Object.fromEntries(Object.entries(live).map(([t, q]) => [t, q.price]));

/**
 * Automatic check (step 5b.3, owner option A): runs when the portfolio page
 * is opened and a market the positions trade on has closed since the last
 * check. Skipped, and not recorded, when no price came back at all (e.g.
 * Yahoo down), so it is tried again on the next visit.
 */
export async function autoCheckIfDue(
  store: PortfolioStore,
  verdictLog: VerdictLog | null,
  live: Readonly<Record<string, LivePrice>>,
  now: Date = new Date()
): Promise<DailyCheckSummary | null> {
  const tickers = (await store.openPositions()).map((p) => p.ticker);
  if (!checkDue((await store.lastCheck())?.checkedAt ?? null, tickers, now) || !tickers.some((t) => live[t] !== undefined)) {
    return null;
  }
  return runDailyCheck(store, verdictLog, priceMap(live), 'auto', now);
}
