import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';
import type { PortfolioStore } from '@/lib/db/portfolioStore';
import { normalizeTicker } from '@/lib/tickers';
import type { LivePrice } from '@/lib/services/quoteService';
import { USD_JPY } from '@/lib/services/quoteService';
import { buildPortfolioView } from './portfolioView';
import { sizeForRisk, splitIntoSteps, toJpy, type SizeResult } from './risk';
import { marketOf } from '@/lib/markets/marketClose';

/** What the verdict card shows as "your size" (ENGINE_SPEC 5c step 2, CALCULATIONS §11.2). */
export type PositionSize =
  | (SizeResult & {
      status: 'ok';
      totalJpy: number;
      /** The user's stop-loss and risk per position used (decimals) */
      stopPct: number;
      /** Stop the size was worked out on: the stop plus the weekly buffer */
      sizingStopPct: number;
      riskPerTradePct: number;
      /** Loss at the stop as a share of the portfolio */
      lossPct: number;
      /** Cost in the stock's own currency */
      cost: number;
      lot: number;
      /** Shares of this stock already held in open positions */
      heldShares: number;
      /** When the price is falling: the size split into up to 3 steps of whole lots (5c step 3), else null */
      steps: number[] | null;
    })
  | { status: 'no-portfolio' }
  | { status: 'no-rate' };

/** Tokyo trades in 100-share lots; elsewhere single shares. */
export const lotFor = (ticker: string): number => (marketOf(ticker) === 'JP' ? 100 : 1);

export async function positionSizeFor(
  store: PortfolioStore,
  live: Readonly<Record<string, LivePrice>>,
  stock: { ticker: string; price: number; currency: string; falling?: boolean }
): Promise<PositionSize> {
  const ticker = normalizeTicker(stock.ticker);
  const rules = await store.rules();
  const view = await buildPortfolioView(store, null, live);
  const totalJpy = view.risk.totalJpy;
  if (totalJpy <= 0) {
    return { status: 'no-portfolio' };
  }
  const usdJpy = live[USD_JPY]?.price ?? null;
  if (toJpy(stock.price, stock.currency, usdJpy) === null) {
    return { status: 'no-rate' };
  }
  const lot = lotFor(ticker);
  // A weekly stop can be passed during the week: size as if it were wider (CALCULATIONS §11.2)
  const sizingStop = rules.stopLossPct + (DEFAULT_ENGINE_PARAMS.verdict.stopBasis === 'weekly' ? DEFAULT_ENGINE_PARAMS.verdict.weeklyStopSizingBuffer : 0);
  const size = sizeForRisk({ price: stock.price, stopPct: sizingStop, currency: stock.currency, usdJpy, totalJpy, rules, lot });
  if (!size) {
    return { status: 'no-rate' };
  }
  const heldShares = view.positions.filter((p) => p.ticker === ticker).reduce((n, p) => n + p.sharesHeld, 0);
  return {
    status: 'ok',
    ...size,
    totalJpy,
    stopPct: rules.stopLossPct,
    sizingStopPct: sizingStop,
    riskPerTradePct: rules.riskPerTradePct,
    lossPct: size.lossToStopJpy / totalJpy,
    cost: size.shares * stock.price,
    lot,
    heldShares,
    steps: stock.falling ? splitIntoSteps(size.shares, lot) : null,
  };
}
