import type { BalanceSheet, ChartDataPoint, FinancialHistory, FinancialMetrics, FinancialPeriod } from '@/types';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';

/**
 * Our own ratios (owner, 2026-12-03; docs/DATA_PLAN.md). Data sources give
 * raw reported figures (price, revenue, profit, equity, debt, shares); every
 * ratio is calculated here with one documented formula. Yahoo's ready-made
 * ratios are kept only to compare with (`RatioCheck`), and used only when we
 * can't calculate a figure ourselves.
 */

const DAY = 24 * 60 * 60 * 1000;

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

const time = (p: { endDate: string }) => new Date(p.endDate).getTime();

/** A figure for the last twelve months and where it came from. */
export interface TwelveMonths {
  value: number;
  basis: 'ttm' | 'annual';
  endDate: string;
}

/**
 * Sum of the last four quarters of a field, when they are four consecutive
 * quarters (each 70–110 days after the one before) and the newest quarter
 * with the field is the newest quarter Yahoo reports. Null otherwise: a gap
 * would mix periods.
 */
export function trailingTwelveMonths(
  quarters: FinancialPeriod[] | null | undefined,
  pick: (p: FinancialPeriod) => number | null | undefined
): TwelveMonths | null {
  const sorted = [...(quarters ?? [])].sort((a, b) => time(a) - time(b));
  const last4 = sorted.slice(-4);
  if (last4.length < 4) {return null;}
  const values = last4.map(pick);
  if (!values.every(isNum)) {return null;}
  for (let i = 1; i < 4; i++) {
    const gap = (time(last4[i]!) - time(last4[i - 1]!)) / DAY;
    if (gap < 70 || gap > 110) {return null;}
  }
  return { value: (values as number[]).reduce((s, v) => s + v, 0), basis: 'ttm', endDate: last4[3]!.endDate };
}

/** Latest annual value of a field (by period end), or null. */
export function latestAnnual(
  annual: FinancialPeriod[] | null | undefined,
  pick: (p: FinancialPeriod) => number | null | undefined
): TwelveMonths | null {
  const row = [...(annual ?? [])].sort((a, b) => time(b) - time(a)).find((p) => isNum(pick(p)));
  return row ? { value: pick(row) as number, basis: 'annual', endDate: row.endDate } : null;
}

/**
 * Twelve-month figure: the last four quarters when available and at least as
 * recent as the latest annual statement, otherwise the latest annual figure.
 */
export function twelveMonths(
  history: Pick<FinancialHistory, 'incomeAnnual' | 'incomeQuarterly'> | null | undefined,
  pick: (p: FinancialPeriod) => number | null | undefined
): TwelveMonths | null {
  const ttm = trailingTwelveMonths(history?.incomeQuarterly, pick);
  const annual = latestAnnual(history?.incomeAnnual, pick);
  if (ttm && (!annual || time(ttm) >= time(annual))) {return ttm;}
  return annual;
}

/**
 * Average shareholder equity over the year: latest balance sheet and the one
 * closest to a year earlier (330–400 days before). Latest alone when there is
 * no earlier one. Owners' equity, excluding minority interests.
 */
export function averageEquity(history: Pick<FinancialHistory, 'balanceAnnual' | 'balanceQuarterly'> | null | undefined): number | null {
  const rows = [...(history?.balanceAnnual ?? []), ...(history?.balanceQuarterly ?? [])]
    .filter((p) => isNum(p.shareholderEquity))
    .sort((a, b) => time(b) - time(a));
  const latest = rows[0];
  if (!latest) {return null;}
  const yearBefore = rows.find((p) => {
    const days = (time(latest) - time(p)) / DAY;
    return days >= 330 && days <= 400;
  });
  return yearBefore ? (latest.shareholderEquity! + yearBefore.shareholderEquity!) / 2 : latest.shareholderEquity!;
}

/** Shares outstanding on the latest balance sheet (issued minus treasury shares). */
export function statementShares(history: Pick<FinancialHistory, 'balanceAnnual' | 'balanceQuarterly'> | null | undefined): number | null {
  const row = [...(history?.balanceAnnual ?? []), ...(history?.balanceQuarterly ?? [])]
    .filter((p) => isNum(p.sharesOutstanding) && p.sharesOutstanding! > 0)
    .sort((a, b) => time(b) - time(a))[0];
  return row?.sharesOutstanding ?? null;
}

/**
 * Beta from weekly returns: covariance(stock, index) ÷ variance(index), over
 * the last `ownRatios.betaWeeks` weeks that both have a close (last close of
 * each calendar week). Null with fewer than `ownRatios.betaMinWeeks` returns.
 */
export function weeklyBeta(stock: ChartDataPoint[] | null | undefined, index: ChartDataPoint[] | null | undefined): number | null {
  const { betaWeeks, betaMinWeeks } = DEFAULT_ENGINE_PARAMS.ownRatios;
  const weekly = (points: ChartDataPoint[]) => {
    const byWeek = new Map<number, { t: number; close: number }>();
    for (const p of points) {
      const t = new Date(p.date).getTime();
      if (!isNum(t) || !isNum(p.close) || p.close <= 0) {continue;}
      // Weeks counted from Monday 1970-01-05
      const week = Math.floor((t - Date.UTC(1970, 0, 5)) / (7 * DAY));
      const prev = byWeek.get(week);
      if (!prev || t > prev.t) {byWeek.set(week, { t, close: p.close });}
    }
    return byWeek;
  };
  const s = weekly(stock ?? []);
  const m = weekly(index ?? []);
  const weeks = [...s.keys()].filter((w) => m.has(w)).sort((a, b) => a - b).slice(-(betaWeeks + 1));
  const rs: number[] = [];
  const rm: number[] = [];
  for (let i = 1; i < weeks.length; i++) {
    // Only consecutive weeks, so a gap never becomes one long "weekly" return
    if (weeks[i]! - weeks[i - 1]! !== 1) {continue;}
    rs.push(s.get(weeks[i]!)!.close / s.get(weeks[i - 1]!)!.close - 1);
    rm.push(m.get(weeks[i]!)!.close / m.get(weeks[i - 1]!)!.close - 1);
  }
  if (rs.length < betaMinWeeks) {return null;}
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const ms = mean(rs);
  const mm = mean(rm);
  let cov = 0;
  let varM = 0;
  for (let i = 0; i < rs.length; i++) {
    cov += (rs[i]! - ms) * (rm[i]! - mm);
    varM += (rm[i]! - mm) ** 2;
  }
  return varM > 0 ? cov / varM : null;
}

/**
 * Adjusted beta (owner, 2026-12-03): measured betas drift toward 1 over
 * time, so the discount rate uses `ownRatios.betaAdjustWeight` × measured +
 * the rest × 1.0 (the Blume adjustment, Bloomberg's default "adjusted beta").
 * Fujikura 2.18 → 1.79; a measured 0.45 → 0.63.
 */
export function adjustedBeta(beta: number | null): number | null {
  if (!isNum(beta)) {return null;}
  const w = DEFAULT_ENGINE_PARAMS.ownRatios.betaAdjustWeight;
  return w * beta + (1 - w) * 1;
}

/** Ratios compared with Yahoo's, in the order they're shown. */
export const CHECKED_RATIOS = [
  'eps', 'peRatio', 'pbRatio', 'psRatio', 'roe', 'operatingMargin', 'netProfitMargin',
  'debtToEquity', 'currentRatio', 'dividendYield', 'payoutRatio', 'revenueGrowth', 'beta',
] as const;
export type CheckedRatio = (typeof CHECKED_RATIOS)[number] | 'sharesOutstanding';

/**
 * Yahoo measures these differently, so a difference is expected and never
 * flagged: beta (Yahoo: monthly, other index), revenue growth (Yahoo: one
 * quarter vs a year before), payout (Yahoo: dividends paid ÷ trailing EPS).
 */
const DIFFERENT_MEASURE = new Set<CheckedRatio>(['beta', 'revenueGrowth', 'payoutRatio']);

/** Figures in percent: a difference under `ownRatios.checkPctFloor` points is never flagged. */
const PERCENT_KEYS = new Set<CheckedRatio>(['roe', 'operatingMargin', 'netProfitMargin', 'dividendYield', 'payoutRatio', 'revenueGrowth']);

export interface RatioCheck {
  key: CheckedRatio;
  /** Value used by the app: ours, or Yahoo's when we couldn't calculate it */
  used: number | null;
  ours: number | null;
  yahoo: number | null;
  /** Both known and more than `ownRatios.checkTolerance` apart (or opposite signs) */
  disagree: boolean;
}

/**
 * True when two figures disagree: opposite signs, or more than
 * `ownRatios.checkTolerance` apart relative to the larger (and, for percent
 * figures, more than `ownRatios.checkPctFloor` points apart).
 */
export function figuresDisagree(key: CheckedRatio, ours: number | null, yahoo: number | null): boolean {
  if (!isNum(ours) || !isNum(yahoo) || DIFFERENT_MEASURE.has(key)) {return false;}
  const { checkTolerance, checkPctFloor } = DEFAULT_ENGINE_PARAMS.ownRatios;
  if (ours !== 0 && yahoo !== 0 && Math.sign(ours) !== Math.sign(yahoo)) {return true;}
  const diff = Math.abs(ours - yahoo);
  if (PERCENT_KEYS.has(key) && diff <= checkPctFloor) {return false;}
  const scale = Math.max(Math.abs(ours), Math.abs(yahoo));
  return scale > 0 && diff / scale > checkTolerance;
}

export interface OwnRatioInputs {
  /** Financials after `completeFinancials` (EPS chosen, FCF and dividends from statements) */
  financials: FinancialMetrics;
  /** Yahoo's figures as delivered, for comparison */
  yahoo: FinancialMetrics;
  history: FinancialHistory | null | undefined;
  balanceSheet: Pick<BalanceSheet, 'shareholderEquity' | 'totalDebt' | 'totalCurrentAssets' | 'totalCurrentLiabilities'>;
  quote: { currentPrice: number; sharesOutstanding: number };
  /** Basis of the EPS `completeFinancials` chose */
  epsBasis: 'ttm' | 'annual' | 'yahoo';
  /** Daily closes of the stock and of its market index, for beta */
  prices?: ChartDataPoint[] | null;
  indexPrices?: ChartDataPoint[] | null;
}

/**
 * Calculates every ratio we can from raw figures and returns the financials
 * with our values, plus one check per ratio against Yahoo's. Formulas
 * (CALCULATIONS §2.1):
 *
 * - P/E = price ÷ EPS (none when EPS ≤ 0); P/B = price ÷ (equity ÷ shares)
 *   (none when equity ≤ 0); P/S = price × shares ÷ 12-month revenue
 * - ROE = 12-month net income ÷ average equity; margins = 12-month operating
 *   income or net income ÷ 12-month revenue, all on the same period basis as
 *   EPS (last four quarters, or the latest annual statement)
 * - D/E = total debt ÷ equity; current ratio = current assets ÷ current liabilities
 * - Dividend yield = annual dividend per share ÷ price; payout = dividend per share ÷ EPS
 * - Revenue growth = latest annual revenue ÷ the year before − 1
 * - Beta = `adjustedBeta(weeklyBeta(...))` against the market index
 *
 * Yahoo's value is used only where ours can't be calculated.
 */
export function withOwnRatios(input: OwnRatioInputs): { financials: FinancialMetrics; checks: RatioCheck[] } {
  const { financials, yahoo, history, balanceSheet, quote, epsBasis } = input;
  const price = quote.currentPrice;
  const shares = quote.sharesOutstanding;
  const eps = financials.eps;

  // Period basis for the income figures: the same as the EPS, so ROE and
  // margins never mix a one-off quarter with an annual EPS
  const income = (pick: (p: FinancialPeriod) => number | null | undefined) =>
    epsBasis === 'ttm'
      ? trailingTwelveMonths(history?.incomeQuarterly, pick) ?? latestAnnual(history?.incomeAnnual, pick)
      : latestAnnual(history?.incomeAnnual, pick);
  const revenue = income((p) => p.revenue)?.value ?? null;
  const operatingIncome = income((p) => p.operatingIncome)?.value ?? null;
  const netIncome = isNum(eps) && shares > 0 ? eps * shares : null;
  const equity = balanceSheet.shareholderEquity > 0 ? balanceSheet.shareholderEquity : null;
  const avgEquity = averageEquity(history) ?? equity;

  const pct = (num: number, den: number) => (den > 0 ? (num / den) * 100 : null);

  const annualRevenue = [...(history?.incomeAnnual ?? [])].filter((p) => isNum(p.revenue)).sort((a, b) => time(b) - time(a));
  const [rev0, rev1] = annualRevenue;
  const yearApart = rev0 && rev1 && Math.abs((time(rev0) - time(rev1)) / DAY - 365) <= 45;

  const dps = financials.dividendPerShare;
  const known = (v: unknown): v is number => isNum(v);
  // undefined = we can't calculate it (Yahoo's value is used); null = we
  // calculated it and there is no meaningful value (e.g. P/E with a loss)
  const ours: Record<(typeof CHECKED_RATIOS)[number], number | null | undefined> = {
    eps: epsBasis !== 'yahoo' && known(eps) ? eps : undefined,
    peRatio: known(eps) && price > 0 ? (eps > 0 ? price / eps : null) : undefined,
    pbRatio: balanceSheet.shareholderEquity !== 0 && shares > 0 && price > 0
      ? (balanceSheet.shareholderEquity > 0 ? price / (balanceSheet.shareholderEquity / shares) : null)
      : undefined,
    psRatio: known(revenue) && shares > 0 && price > 0 ? (revenue > 0 ? (price * shares) / revenue : null) : undefined,
    roe: known(netIncome) && known(avgEquity) ? pct(netIncome, avgEquity) : undefined,
    operatingMargin: known(operatingIncome) && known(revenue) ? pct(operatingIncome, revenue) : undefined,
    netProfitMargin: known(netIncome) && known(revenue) ? pct(netIncome, revenue) : undefined,
    // Negative equity: no meaningful D/E. Debt or equity unknown: Yahoo's ratio, if it has one
    debtToEquity: balanceSheet.shareholderEquity < 0
      ? null
      : equity !== null && isNum(balanceSheet.totalDebt) ? balanceSheet.totalDebt / equity : undefined,
    currentRatio:
      balanceSheet.totalCurrentAssets > 0 && balanceSheet.totalCurrentLiabilities > 0
        ? balanceSheet.totalCurrentAssets / balanceSheet.totalCurrentLiabilities
        : undefined,
    dividendYield: known(dps) && price > 0 ? (dps / price) * 100 : undefined,
    payoutRatio: known(dps) && known(eps) ? (eps > 0 ? (dps / eps) * 100 : null) : undefined,
    revenueGrowth: yearApart && rev1!.revenue! > 0 ? (rev0!.revenue! / rev1!.revenue! - 1) * 100 : undefined,
    beta: adjustedBeta(weeklyBeta(input.prices, input.indexPrices)) ?? undefined,
  };

  const result: FinancialMetrics = { ...financials };
  const checks: RatioCheck[] = [];
  for (const key of CHECKED_RATIOS) {
    const y = isNum(yahoo[key]) ? (yahoo[key] as number) : null;
    const mine = ours[key] ?? null;
    // EPS was already chosen by completeFinancials (ours, or Yahoo's when there are no quarters)
    const used = key === 'eps' ? (known(eps) ? eps : null) : ours[key] === undefined ? y : mine;
    if (key !== 'eps') {result[key] = used;}
    checks.push({ key, used, ours: mine, yahoo: y, disagree: figuresDisagree(key, mine, y) });
  }
  const stmtShares = statementShares(history);
  checks.push({
    key: 'sharesOutstanding',
    used: shares > 0 ? shares : null,
    ours: stmtShares,
    yahoo: shares > 0 ? shares : null,
    disagree: figuresDisagree('sharesOutstanding', stmtShares, shares > 0 ? shares : null),
  });
  return { financials: result, checks };
}
