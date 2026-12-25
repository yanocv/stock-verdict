import type { VerdictRecommendation } from '@/types';
import type { Account, CheckRecord, PortfolioStore, StoredAlert } from '@/lib/db/portfolioStore';
import type { VerdictLog } from '@/lib/db/verdictLog';
import { USD_JPY, type LivePrice } from '@/lib/services/quoteService';
import { positionLevels, type PositionLevels, type UserRules } from './dailyCheck';
import { portfolioRisk, type DatedClose, type PortfolioRisk } from './risk';
import { vsIndex, type IndexCloses, type VsIndex } from './vsIndex';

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
  sector: string | null;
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
  cashJpy: number;
  /** Yen per US dollar used for the totals, null when Yahoo had none */
  usdJpy: number | null;
  risk: PortfolioRisk;
  /** Open positions against TOPIX / S&P 500 since each was bought (empty without index closes) */
  vsIndex: VsIndex;
}

/** Fallback when Yahoo sent no currency: Tokyo tickers are yen. */
const currencyOf = (ticker: string, live: LivePrice | undefined) => live?.currency ?? (ticker.endsWith('.T') ? 'JPY' : 'USD');

/** Everything the portfolio page shows, built on the server (CALCULATIONS §11). */
export async function buildPortfolioView(
  store: PortfolioStore,
  verdictLog: VerdictLog | null,
  prices: Readonly<Record<string, LivePrice>>,
  now: Date = new Date(),
  /** Dated daily closes for the price swings and correlation (the routes pass `yearCloses`); left out → neither */
  closesFor?: (ticker: string) => Promise<DatedClose[] | null>,
  /** Index closes for the comparison with the market (the routes pass `fetchIndexPrices()`) */
  indexes: IndexCloses = {}
): Promise<PortfolioView> {
  const rules = await store.rules();
  const open = await store.openPositions();
  const positions = await Promise.all(open.map(async (p): Promise<PositionView> => {
    const live = prices[p.ticker];
    const [latest, sector, fired] = await Promise.all([
      verdictLog ? verdictLog.latest(p.ticker) : null,
      store.sectorOf(p.ticker),
      store.firedTypes(p.id),
    ]);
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
      sector,
      price,
      currency: currencyOf(p.ticker, live),
      gainPct: price === null ? null : (price - p.buyPrice) / p.buyPrice,
      gainAmount: price === null ? null : (price - p.buyPrice) * p.sharesHeld,
      levels: positionLevels(p, latest?.fairValue ?? null, fired, rules),
      verdict: latest ? { recommendation: latest.recommendation, fairValue: latest.fairValue, at: latest.createdAt } : null,
    };
  }));
  const [cashJpy, alerts, lastCheck] = await Promise.all([store.cashJpy(), store.alerts({ limit: 50 }), store.lastCheck()]);
  const usdJpy = prices[USD_JPY]?.price ?? null;
  const closes = closesFor ? await Promise.all(positions.map((p) => closesFor(p.ticker).catch(() => null))) : [];
  const risk = portfolioRisk(
    positions.map((p, i) => ({
      ticker: p.ticker,
      sector: p.sector,
      sharesHeld: p.sharesHeld,
      price: p.price,
      currency: p.currency,
      stop: Math.max(p.levels.stopLoss, p.levels.trailingStop ?? 0),
      closes: closes[i] ?? null,
    })),
    cashJpy,
    usdJpy,
    rules
  );
  return {
    positions, rules, alerts, pricedAt: now.toISOString(), lastCheck, cashJpy, usdJpy, risk,
    vsIndex: vsIndex(positions, indexes),
  };
}
