import type { UserRules } from './dailyCheck';

/**
 * Portfolio risk (ENGINE_SPEC 5c step 1, CALCULATIONS §11.1). Pure. Values in
 * yen (owner decision §9.6: JPY); US positions converted at the live USD/JPY.
 */

export interface RiskPositionInput {
  ticker: string;
  sector: string | null;
  sharesHeld: number;
  /** Live price, null when Yahoo had none */
  price: number | null;
  currency: string;
  /** The stop that applies now: the trailing stop once armed, else the stop-loss */
  stop: number;
  /** Daily closes, oldest first (only the last SWING_DAYS + 1 are used); none → no price swings */
  closes?: readonly number[] | null;
}

export interface PositionRisk {
  ticker: string;
  valueJpy: number | null;
  /** Share of the total portfolio (positions + cash) */
  weight: number | null;
  /** Loss in yen if the price fell to the stop (0 when already at or under it) */
  lossToStopJpy: number | null;
  lossToStopPct: number | null;
  overStockCap: boolean;
  overRiskPerTrade: boolean;
  /** Price swings over the past year (5c later items, CALCULATIONS §11.1) */
  volatility: number | null;
  worstDrop: number | null;
}

export interface SectorWeight {
  sector: string;
  valueJpy: number;
  weight: number;
  overCap: boolean;
}

export interface PortfolioRisk {
  totalJpy: number;
  investedJpy: number;
  cashJpy: number;
  cashWeight: number | null;
  /** Loss if every position fell to its stop, in yen and as a share of the total */
  lossIfAllStopsJpy: number;
  lossIfAllStopsPct: number | null;
  positions: PositionRisk[];
  /** Largest first */
  sectors: SectorWeight[];
  /** Positions left out of the totals: no price, or a currency with no rate */
  unpriced: string[];
}

/** Converts to yen; null for a currency with no rate. */
export function toJpy(amount: number, currency: string, usdJpy: number | null): number | null {
  if (currency === 'JPY') {
    return amount;
  }
  if (currency === 'USD' && usdJpy !== null && usdJpy > 0) {
    return amount * usdJpy;
  }
  return null;
}

/** Trading days in a year: the window and the annualising factor for price swings. */
export const SWING_DAYS = 252;
/** Fewer daily returns than this → no price swings (too short to mean anything). */
export const SWING_MIN_RETURNS = 60;

/**
 * Price swings over the past year (pure): volatility = standard deviation of
 * daily log returns × √252; worst drop = the largest fall from a high to a
 * later low, as a negative fraction (−0.32 = −32%). Both null with fewer than
 * SWING_MIN_RETURNS returns. Display only: they describe the past, not a forecast.
 */
export function priceSwings(closes: readonly number[] | null | undefined): { volatility: number | null; worstDrop: number | null } {
  const c = (closes ?? []).filter((x) => Number.isFinite(x) && x > 0).slice(-(SWING_DAYS + 1));
  if (c.length - 1 < SWING_MIN_RETURNS) {
    return { volatility: null, worstDrop: null };
  }
  const returns = c.slice(1).map((x, i) => Math.log(x / c[i]!));
  const mean = returns.reduce((s, r) => s + r, 0) / returns.length;
  const variance = returns.reduce((s, r) => s + (r - mean) ** 2, 0) / (returns.length - 1);
  let peak = c[0]!;
  let worstDrop = 0;
  for (const x of c) {
    peak = Math.max(peak, x);
    worstDrop = Math.min(worstDrop, x / peak - 1);
  }
  return { volatility: Math.sqrt(variance * SWING_DAYS), worstDrop };
}

/** Label for stocks the verdict log has no sector for. */
export const UNKNOWN_SECTOR = 'Unknown';

export function portfolioRisk(
  positions: readonly RiskPositionInput[],
  cashJpy: number,
  usdJpy: number | null,
  rules: Pick<UserRules, 'riskPerTradePct' | 'maxStockPct' | 'maxSectorPct'>
): PortfolioRisk {
  const cash = Math.max(0, cashJpy);
  const priced = positions.map((p) => {
    const value = p.price === null ? null : toJpy(p.price * p.sharesHeld, p.currency, usdJpy);
    const loss = p.price === null ? null : toJpy(Math.max(0, p.price - p.stop) * p.sharesHeld, p.currency, usdJpy);
    return { p, value, loss };
  });
  const investedJpy = priced.reduce((sum, x) => sum + (x.value ?? 0), 0);
  const totalJpy = investedJpy + cash;
  const share = (v: number | null) => (v === null || totalJpy <= 0 ? null : v / totalJpy);

  const bySector = new Map<string, number>();
  for (const x of priced) {
    if (x.value !== null) {
      const key = x.p.sector ?? UNKNOWN_SECTOR;
      bySector.set(key, (bySector.get(key) ?? 0) + x.value);
    }
  }
  const lossIfAllStopsJpy = priced.reduce((sum, x) => sum + (x.loss ?? 0), 0);

  return {
    totalJpy,
    investedJpy,
    cashJpy: cash,
    cashWeight: share(cash),
    lossIfAllStopsJpy,
    lossIfAllStopsPct: share(lossIfAllStopsJpy),
    positions: priced.map(({ p, value, loss }) => {
      const weight = share(value);
      const lossPct = share(loss);
      return {
        ticker: p.ticker,
        valueJpy: value,
        weight,
        lossToStopJpy: loss,
        lossToStopPct: lossPct,
        overStockCap: weight !== null && weight > rules.maxStockPct,
        overRiskPerTrade: lossPct !== null && lossPct > rules.riskPerTradePct,
        ...priceSwings(p.closes),
      };
    }),
    sectors: [...bySector.entries()]
      .map(([sector, valueJpy]) => {
        const weight = share(valueJpy) ?? 0;
        return { sector, valueJpy, weight, overCap: sector !== UNKNOWN_SECTOR && weight > rules.maxSectorPct };
      })
      .sort((a, b) => b.valueJpy - a.valueJpy),
    unpriced: priced.filter((x) => x.value === null).map((x) => x.p.ticker),
  };
}

export interface SizeInput {
  price: number;
  /** Stop below the price (decimal), e.g. the 15% stop-loss */
  stopPct: number;
  currency: string;
  usdJpy: number | null;
  totalJpy: number;
  rules: Pick<UserRules, 'riskPerTradePct' | 'maxStockPct'>;
  /** Trading lot: 100 for Tokyo, 1 elsewhere */
  lot: number;
}

export interface SizeResult {
  /** Shares so a fall to the stop costs at most riskPerTradePct of the portfolio, and the stock stays under maxStockPct */
  shares: number;
  /** Which limit set the number */
  limitedBy: 'risk' | 'stock-cap';
  costJpy: number;
  lossToStopJpy: number;
}

/** Position size from fixed risk per position (§2.5), rounded down to the lot. Null without a price in yen or a total. */
export function sizeForRisk(i: SizeInput): SizeResult | null {
  const priceJpy = toJpy(i.price, i.currency, i.usdJpy);
  if (priceJpy === null || priceJpy <= 0 || i.totalJpy <= 0 || i.stopPct <= 0 || i.lot < 1) {
    return null;
  }
  const lossPerShare = priceJpy * i.stopPct;
  const byRisk = (i.totalJpy * i.rules.riskPerTradePct) / lossPerShare;
  const byCap = (i.totalJpy * i.rules.maxStockPct) / priceJpy;
  const raw = Math.min(byRisk, byCap);
  const shares = Math.floor(raw / i.lot) * i.lot;
  return {
    shares,
    limitedBy: byRisk <= byCap ? 'risk' : 'stock-cap',
    costJpy: shares * priceJpy,
    lossToStopJpy: shares * lossPerShare,
  };
}

/**
 * Splits a position into up to `parts` steps of whole lots, as even as
 * possible, larger steps first (5c step 3). 300 shares in 100-share lots →
 * [100, 100, 100]; 200 → [100, 100]; 100 → [100]; 22 single shares → [8, 7, 7].
 */
export function splitIntoSteps(shares: number, lot: number, parts = 3): number[] {
  const lots = Math.floor(shares / lot);
  if (lots <= 0 || parts < 1) {
    return [];
  }
  const n = Math.min(parts, lots);
  const base = Math.floor(lots / n);
  const extra = lots % n;
  return Array.from({ length: n }, (_, i) => (base + (i < extra ? 1 : 0)) * lot);
}
