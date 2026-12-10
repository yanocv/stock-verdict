import type { VerdictRecommendation } from '@/types';
import type { Account, CheckRecord, PortfolioStore, StoredAlert } from '@/lib/db/portfolioStore';
import type { VerdictLog } from '@/lib/db/verdictLog';
import type { LivePrice } from '@/lib/services/quoteService';
import { positionLevels, type PositionLevels, type UserRules } from './dailyCheck';

export interface PositionView {
  id: number;
  ticker: string;
  account: Account;
  buyPrice: number;
  sharesBought: number;
  sharesHeld: number;
  boughtOn: string;
  peakPrice: number;
  notes: string | null;
  /** Live price, null when Yahoo had none */
  price: number | null;
  currency: string;
  /** (price − buy price) ÷ buy price, and the amount on the shares held */
  gainPct: number | null;
  gainAmount: number | null;
  levels: PositionLevels;
  /** Latest logged verdict of the stock (the levels use its fair value) */
  verdict: { recommendation: VerdictRecommendation; fairValue: number | null; at: string } | null;
}

export interface PortfolioView {
  positions: PositionView[];
  rules: UserRules;
  alerts: StoredAlert[];
  pricedAt: string;
  /** Most recent run of the daily check */
  lastCheck: CheckRecord | null;
}

/** Fallback when Yahoo sent no currency: Tokyo tickers are yen. */
const currencyOf = (ticker: string, live: LivePrice | undefined) => live?.currency ?? (ticker.endsWith('.T') ? 'JPY' : 'USD');

/** Everything the portfolio page shows, built on the server (CALCULATIONS §11). */
export function buildPortfolioView(
  store: PortfolioStore,
  verdictLog: VerdictLog | null,
  prices: Readonly<Record<string, LivePrice>>,
  now: Date = new Date()
): PortfolioView {
  const rules = store.rules();
  const positions = store.openPositions().map((p): PositionView => {
    const live = prices[p.ticker];
    const latest = verdictLog?.latest(p.ticker) ?? null;
    const price = live?.price ?? null;
    return {
      id: p.id,
      ticker: p.ticker,
      account: p.account,
      buyPrice: p.buyPrice,
      sharesBought: p.sharesBought,
      sharesHeld: p.sharesHeld,
      boughtOn: p.boughtOn,
      peakPrice: Math.max(p.peakPrice, price ?? 0),
      notes: p.notes,
      price,
      currency: currencyOf(p.ticker, live),
      gainPct: price === null ? null : (price - p.buyPrice) / p.buyPrice,
      gainAmount: price === null ? null : (price - p.buyPrice) * p.sharesHeld,
      levels: positionLevels(p, latest?.fairValue ?? null, store.firedTypes(p.id), rules),
      verdict: latest ? { recommendation: latest.recommendation, fairValue: latest.fairValue, at: latest.createdAt } : null,
    };
  });
  return { positions, rules, alerts: store.alerts({ limit: 50 }), pricedAt: now.toISOString(), lastCheck: store.lastCheck() };
}
