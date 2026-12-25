import type { CheckTrigger, PortfolioStore } from '@/lib/db/portfolioStore';
import type { VerdictLog } from '@/lib/db/verdictLog';
import type { LivePrice } from '@/lib/services/quoteService';
import { checkPosition, type CheckAlert } from './dailyCheck';
import type { DatedClose } from './risk';
import { checkDue, finishedWeekCloses, isWeekClose, marketOf } from '@/lib/markets/marketClose';

export interface DailyCheckSummary {
  checked: number;
  /** Open positions with no price today (skipped, nothing changed) */
  noPrice: string[];
  alerts: (CheckAlert & { positionId: number; ticker: string })[];
}

/** Dated daily closes of a ticker, oldest first (the routes pass `yearCloses`); null when there are none */
export type ClosesFor = (ticker: string) => Promise<readonly DatedClose[] | null>;

export interface DailyCheckOptions {
  trigger?: CheckTrigger;
  now?: Date;
  /** The run `autoCheckIfDue` claimed: filled in instead of a new record */
  claimId?: number | null;
  /** Price history for the weekly stop on finished weeks; left out → today's price only, on a week close */
  closesFor?: ClosesFor;
}

/**
 * Runs the daily check over every open position (CALCULATIONS §11). Prices
 * come from the caller (ticker → today's price); the fair value and verdict
 * come from the latest logged verdict of the stock; the weekly stop also
 * reads the closes of the weeks finished since the buy (`closesFor`). Saves
 * the new peak, the last verdict and any alerts, and records the run
 * (`daily_checks`), or fills in the run `claimId` claimed (`autoCheckIfDue`).
 */
export async function runDailyCheck(
  store: PortfolioStore,
  verdictLog: VerdictLog | null,
  prices: Readonly<Record<string, number>>,
  { trigger = 'manual', now = new Date(), claimId = null, closesFor }: DailyCheckOptions = {}
): Promise<DailyCheckSummary> {
  const rules = await store.rules();
  const summary: DailyCheckSummary = { checked: 0, noPrice: [], alerts: [] };
  const open = await store.openPositions();
  // All histories at once: Yahoo answers in parallel
  const history = new Map(
    await Promise.all(open.map(async (p) => [p.ticker, closesFor ? await closesFor(p.ticker).catch(() => null) : null] as const))
  );

  for (const pos of open) {
    const price = prices[pos.ticker];
    if (price === undefined || !(price > 0)) {
      summary.noPrice.push(pos.ticker);
      continue;
    }
    const latest = verdictLog ? await verdictLog.latest(pos.ticker) : null;
    const market = marketOf(pos.ticker);
    const closes = history.get(pos.ticker) ?? null;
    const result = checkPosition(
      {
        position: pos,
        price,
        fairValue: latest?.fairValue ?? null,
        verdict: latest?.recommendation ?? null,
        alreadyFired: await store.firedTypes(pos.id),
        weekClose: isWeekClose(market, now),
        weekCloses: closes ? finishedWeekCloses(closes, market, now).filter((w) => w.date >= pos.boughtOn) : undefined,
      },
      rules
    );
    await store.applyCheck(pos.id, result, latest?.id ?? null);
    summary.checked++;
    summary.alerts.push(...result.alerts.map((a) => ({ ...a, positionId: pos.id, ticker: pos.ticker })));
  }
  await store.recordCheck({ trigger, positionsChecked: summary.checked, alerts: summary.alerts.length, noPrice: summary.noPrice }, claimId);
  return summary;
}

export const priceMap = (live: Readonly<Record<string, LivePrice>>): Record<string, number> =>
  Object.fromEntries(Object.entries(live).map(([t, q]) => [t, q.price]));

/**
 * Automatic check (step 5b.3, owner option A): runs when the portfolio page
 * is opened and a market the positions trade on has closed since the last
 * check. Skipped, and not recorded, when no price came back at all (e.g.
 * Yahoo down), so it is tried again on the next visit. The run is claimed
 * first (`claimCheck`, a lock per owner), so two page loads at once run it
 * once; a check that fails gives its claim back.
 */
export async function autoCheckIfDue(
  store: PortfolioStore,
  verdictLog: VerdictLog | null,
  live: Readonly<Record<string, LivePrice>>,
  now: Date = new Date(),
  closesFor?: ClosesFor
): Promise<DailyCheckSummary | null> {
  const tickers = (await store.openPositions()).map((p) => p.ticker);
  if (!tickers.some((t) => live[t] !== undefined)) {return null;}
  const claim = await store.claimCheck('auto', (last) => checkDue(last, tickers, now));
  if (claim === null) {return null;}
  try {
    return await runDailyCheck(store, verdictLog, priceMap(live), { trigger: 'auto', now, claimId: claim, closesFor });
  } catch (err) {
    await store.dropCheck(claim);
    throw err;
  }
}
