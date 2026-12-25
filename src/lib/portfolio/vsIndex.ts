import type { DatedClose } from './risk';

/**
 * Open positions against their market's index since each was bought
 * (ENGINE_SPEC 5c, CALCULATIONS §11.1). Pure. Tokyo stocks against TOPIX
 * (1306.T), others against the S&P 500, each in its own currency; price only
 * on both sides (dividends left out of both). The index's start is its close
 * on the buy date, or the last close before it (weekend, holiday).
 */
export type IndexMarket = 'JP' | 'US';

export interface IndexCloses {
  JP?: readonly DatedClose[] | null;
  US?: readonly DatedClose[] | null;
}

export interface VsIndexInput {
  ticker: string;
  buyPrice: number;
  sharesHeld: number;
  /** YYYY-MM-DD */
  boughtOn: string;
  /** Live price, null when Yahoo had none */
  price: number | null;
}

export interface PositionVsIndex {
  ticker: string;
  market: IndexMarket;
  /** Price change since the buy price (0.12 = +12%) */
  gainPct: number;
  /** The index over the same days */
  indexPct: number;
  /** gainPct − indexPct, in percentage points as a fraction (0.05 = 5 points ahead) */
  diff: number;
}

export interface MarketVsIndex {
  market: IndexMarket;
  /** Cost-weighted (buy price × shares held) over the market's positions */
  gainPct: number;
  indexPct: number;
  diff: number;
  positions: number;
}

export interface VsIndex {
  positions: PositionVsIndex[];
  markets: MarketVsIndex[];
}

export const marketOfTicker = (ticker: string): IndexMarket => (ticker.toUpperCase().endsWith('.T') ? 'JP' : 'US');

/** Close on `day` or the last one before it; null when the history starts later */
function closeOnOrBefore(closes: readonly DatedClose[], day: string): number | null {
  let found: number | null = null;
  for (const c of closes) {
    if (c.date.slice(0, 10) > day) {break;}
    if (Number.isFinite(c.close) && c.close > 0) {found = c.close;}
  }
  return found;
}

export function vsIndex(positions: readonly VsIndexInput[], indexes: IndexCloses): VsIndex {
  const out: PositionVsIndex[] = [];
  const weights: { market: IndexMarket; cost: number; gain: number; index: number }[] = [];
  for (const p of positions) {
    const market = marketOfTicker(p.ticker);
    const closes = [...(indexes[market] ?? [])].sort((a, b) => a.date.localeCompare(b.date));
    const last = closes.at(-1);
    const start = closeOnOrBefore(closes, p.boughtOn.slice(0, 10));
    if (p.price === null || p.buyPrice <= 0 || start === null || !last || !(last.close > 0)) {continue;}
    const gainPct = p.price / p.buyPrice - 1;
    const indexPct = last.close / start - 1;
    out.push({ ticker: p.ticker, market, gainPct, indexPct, diff: gainPct - indexPct });
    weights.push({ market, cost: p.buyPrice * p.sharesHeld, gain: gainPct, index: indexPct });
  }
  const markets: MarketVsIndex[] = (['JP', 'US'] as const).flatMap((market) => {
    const w = weights.filter((x) => x.market === market && x.cost > 0);
    const cost = w.reduce((s, x) => s + x.cost, 0);
    if (w.length === 0 || cost <= 0) {return [];}
    const gainPct = w.reduce((s, x) => s + x.cost * x.gain, 0) / cost;
    const indexPct = w.reduce((s, x) => s + x.cost * x.index, 0) / cost;
    return [{ market, gainPct, indexPct, diff: gainPct - indexPct, positions: w.length }];
  });
  return { positions: out, markets };
}
