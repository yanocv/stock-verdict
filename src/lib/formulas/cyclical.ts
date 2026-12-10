import type { FinancialHistory, FinancialMetrics } from '@/types';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';

/**
 * Cyclical companies (owner, 2026-12-03; ENGINE_SPEC §10.3 step 5r). Their
 * profits follow commodity prices and industry cycles, so at the top of a
 * cycle the trailing EPS and the analysts' forecasts are at their highest and
 * a valuation on them looks cheapest — Lynch's cyclical trap (Kioxia, Dec
 * 2026: forecast EPS ¥3,383 vs ¥347 a year earlier; Mitsui OSK and Inpex
 * +170–180% "upside"). Graham's answer: value them on average earnings over
 * the cycle, with no growth on top.
 *
 * Yahoo gives only 4–5 years of statements, less than a full cycle, and such
 * a short average can itself be a peak (shipping, Dec 2026: the 2022
 * container boom made the average ¥1,233 against ¥804 today for Mitsui OSK).
 * So the **lower** of trailing EPS and the average is used: no peak enters
 * either way. At the bottom of a cycle this gives little or no value, the
 * conservative side (Graham, Housel: survive first).
 *
 * Identified by Yahoo's industry name (not sector: "Basic Materials" also
 * holds specialty makers). Trading houses ("Conglomerates") are not included:
 * they are diversified across many businesses.
 */
export const CYCLICAL_INDUSTRIES: ReadonlySet<string> = new Set([
  // Memory and other chips, chip equipment and wafers
  'Semiconductors',
  'Semiconductor Equipment & Materials',
  // Shipping
  'Marine Shipping',
  // Oil, gas and coal
  'Oil & Gas E&P',
  'Oil & Gas Integrated',
  'Oil & Gas Refining & Marketing',
  'Oil & Gas Drilling',
  'Oil & Gas Equipment & Services',
  'Thermal Coal',
  'Coking Coal',
  // Metals
  'Steel',
  'Other Industrial Metals & Mining',
  'Copper',
  'Aluminum',
  // Commodity materials (Yahoo separates "Specialty Chemicals")
  'Chemicals',
  'Paper & Paper Products',
  'Building Materials',
  // Housing: condo and house builders follow mortgage rates, land and
  // construction costs (owner, 2026-12-03: Haseko, Sekisui House). General
  // contractors ("Engineering & Construction") are not included.
  'Residential Construction',
  // Airlines: travel demand, fuel prices and the yen swing profits, and a
  // shock (2020) wipes them out (owner, 2026-12-03, after ANA's fair value
  // came out at 2.1× the price on post-recovery earnings: ANA, JAL)
  'Airlines',
]);

/**
 * Cyclical companies Yahoo files under an industry that isn't on the list
 * (owner, 2026-12-09). Only where the business plainly is one of the
 * industries above; add the reason.
 */
export const CYCLICAL_TICKERS: ReadonlyMap<string, string> = new Map([
  // Non-ferrous metals: zinc and copper smelting, copper foil (TSE 非鉄金属).
  // Yahoo: "Conglomerates". Net profit ¥8.5bn → ¥91bn in three years, the
  // price ×10 and back in 2025–2026
  ['5706.T', 'Mitsui Kinzoku: non-ferrous metals (Yahoo: Conglomerates)'],
]);

export function isCyclical(overview: { industry?: string | null; ticker?: string | null }): boolean {
  return CYCLICAL_INDUSTRIES.has(overview.industry ?? '') || CYCLICAL_TICKERS.has(overview.ticker ?? '');
}

export interface NormalizedEarnings {
  /** Average annual net income ÷ today's shares outstanding */
  eps: number;
  /** Annual statements averaged */
  years: number;
}

/** What a cyclical company is valued on, for the DCF and the verdict card. */
export interface CyclicalEarnings {
  /** EPS used: the lower of trailing EPS and the cycle average (null when neither is known) */
  eps: number | null;
  /** Cycle average and the years behind it (null with too few years) */
  average: number | null;
  years: number | null;
  basis: 'average' | 'trailing';
}

/**
 * Earnings over the cycle: average net income of the latest
 * `cyclical.maxYears` fiscal years (at least `cyclical.minYears`), divided by
 * today's shares outstanding (so buybacks and splits don't distort it). Null
 * with too few years.
 *
 * `official`: the annual report's 5-year table (since 2026-12-10, CALCULATIONS
 * §2.3.2). Its years win over Yahoo's for the same fiscal year (±20 days);
 * Yahoo's rows fill the years it doesn't cover. Yahoo usually has 3–4 years,
 * the report 5, so a cycle peak weighs less.
 */
export function normalizedEarnings(
  history: Pick<FinancialHistory, 'incomeAnnual'> | null | undefined,
  sharesOutstanding: number,
  official: readonly { periodEnd: string; netIncome: number | null }[] = []
): NormalizedEarnings | null {
  const { minYears, maxYears } = DEFAULT_ENGINE_PARAMS.cyclical;
  if (!(sharesOutstanding > 0)) {return null;}
  const DAY = 86_400_000;
  const filed = official
    .filter((y) => typeof y.netIncome === 'number' && Number.isFinite(y.netIncome))
    .map((y) => ({ time: Date.parse(y.periodEnd), netIncome: y.netIncome as number }));
  const yahoo = (history?.incomeAnnual ?? [])
    .filter((p) => typeof p.netIncome === 'number' && Number.isFinite(p.netIncome))
    .map((p) => ({ time: new Date(p.endDate).getTime(), netIncome: p.netIncome as number }))
    .filter((p) => !filed.some((f) => Math.abs(f.time - p.time) <= 20 * DAY));
  const incomes = [...filed, ...yahoo]
    .sort((a, b) => b.time - a.time)
    .slice(0, maxYears)
    .map((p) => p.netIncome);
  if (incomes.length < minYears) {return null;}
  const average = incomes.reduce((s, v) => s + v, 0) / incomes.length;
  return { eps: average / sharesOutstanding, years: incomes.length };
}

/**
 * The EPS a cyclical company is valued on: the lower of trailing EPS and the
 * cycle average (the average alone without trailing EPS; trailing alone with
 * too few years for an average).
 */
export function cyclicalEarnings(trailingEps: number | null | undefined, normalized: NormalizedEarnings | null): CyclicalEarnings {
  const trailing = typeof trailingEps === 'number' && Number.isFinite(trailingEps) ? trailingEps : null;
  const average = normalized?.eps ?? null;
  const useAverage = average !== null && (trailing === null || average <= trailing);
  return {
    eps: useAverage ? average : trailing,
    average,
    years: normalized?.years ?? null,
    basis: useAverage ? 'average' : 'trailing',
  };
}

/**
 * The financials the fair value of a cyclical company is calculated from:
 * EPS = `cyclicalEarnings` (lower of trailing and cycle average),
 * no analysts' forecasts and no quarterly growth figure, so neither a peak
 * forecast nor a peak quarter enters the value. Other fields unchanged.
 */
export function cyclicalValuationFinancials(financials: FinancialMetrics, earnings: CyclicalEarnings): FinancialMetrics {
  return {
    ...financials,
    eps: earnings.eps,
    forwardEps: null,
    forwardEpsAnalysts: null,
    nextYearEps: null,
    epsGrowth: null,
  };
}
