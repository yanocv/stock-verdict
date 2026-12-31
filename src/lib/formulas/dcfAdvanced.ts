import type {
  BalanceSheet,
  DCFAnalysis,
  FinancialHistory,
  FinancialMetrics,
  MacroData,
  SensitivityCell,
  StockOverview,
} from '@/types';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';
import { isJapaneseTicker } from '@/lib/scoring/japanFilter';

const DCF_PARAMS = DEFAULT_ENGINE_PARAMS.dcf;

const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/**
 * Default equity risk premium (Damodaran global estimate).
 * Used when no custom ERP is provided.
 */
export const DEFAULT_EQUITY_RISK_PREMIUM = DCF_PARAMS.equityRiskPremium; // 5.5%

/**
 * Default risk-free rate fallback when no live 10Y treasury data is available.
 */
export const DEFAULT_RISK_FREE_RATE = DCF_PARAMS.riskFreeRate; // 4.5%

/**
 * Terminal growth rate for the Gordon Growth Model exit.
 */
export const DEFAULT_TERMINAL_GROWTH_RATE = DCF_PARAMS.terminalGrowth; // 3%

/** Growth clamp for the first projection year (growth then fades to terminal). */
export const MAX_GROWTH_RATE = DCF_PARAMS.maxGrowth;
export const MIN_GROWTH_RATE = DCF_PARAMS.minGrowth;

/** Growth assumed when no history or estimate is available. */
export const DEFAULT_GROWTH_RATE = DCF_PARAMS.defaultGrowth;

/**
 * Present value of projected FCF plus terminal value.
 *
 * Growth starts at `growthRate` in year 1 and fades linearly to
 * `terminalGrowthRate` by the final year, so a high near-term growth rate
 * isn't compounded for the full projection period.
 */
export function projectCashFlows(
  freeCashFlow: number,
  growthRate: number,
  wacc: number,
  terminalGrowthRate: number,
  projectionYears: number
): { pvProjected: number; pvTerminal: number } {
  let pvProjected = 0;
  let fcf = freeCashFlow;

  for (let year = 1; year <= projectionYears; year++) {
    const fade = projectionYears > 1 ? (year - 1) / (projectionYears - 1) : 0;
    const growth = growthRate + (terminalGrowthRate - growthRate) * fade;
    fcf = fcf * (1 + growth);
    pvProjected += fcf / Math.pow(1 + wacc, year);
  }

  // Terminal value (Gordon Growth Model)
  const terminalValue = (fcf * (1 + terminalGrowthRate)) / (wacc - terminalGrowthRate);
  const pvTerminal = terminalValue / Math.pow(1 + wacc, projectionYears);

  return { pvProjected, pvTerminal };
}

/**
 * Compound annual growth rate between two positive values `years` apart.
 * Returns null when either value is non-positive (CAGR is undefined).
 */
export function cagr(first: number, last: number, years: number): number | null {
  if (first <= 0 || last <= 0 || years <= 0) {return null;}
  return Math.pow(last / first, 1 / years) - 1;
}

/**
 * True when revenue moved more than `dcf.revenueJump`× (either way) from one
 * year to the next: an acquisition, a disposal or a change in what Yahoo
 * counts as revenue, not organic growth (MS&AD, Dec 2026: ¥6.3tn → ¥13.1tn in
 * one year, which counted as +25% growth). Its CAGR is then not used.
 */
export function revenueJumps(values: Array<number | null | undefined>): boolean {
  const v = values.filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0);
  const jump = DCF_PARAMS.revenueJump;
  return v.slice(1).some((x, i) => x / v[i]! > jump || v[i]! / x > jump);
}

function seriesCagr(values: Array<number | null | undefined>): number | null {
  const points = values
    .map((v, i) => ({ v, i }))
    .filter((p): p is { v: number; i: number } => typeof p.v === 'number' && Number.isFinite(p.v));
  const first = points[0];
  const last = points[points.length - 1];
  // Need at least two years between endpoints to say anything about a trend
  if (!first || !last || last.i - first.i < 2) {return null;}
  return cagr(first.v, last.v, last.i - first.i);
}

/**
 * Estimates the starting FCF growth rate (decimal) for the DCF.
 *
 * Takes the median of the estimates that are available:
 * - FCF CAGR over the annual history
 * - Revenue CAGR over the annual history
 * - Yahoo's earnings growth (latest quarter YoY — noisy on its own)
 * - Analysts' expected growth next year: next-year estimate ÷ this-year
 *   estimate − 1 (same analyst-count rule)
 * - Analysts' expected growth this year: estimate ÷ trailing EPS − 1, when at
 *   least `dcf.forecastMinAnalysts` cover the stock and trailing EPS > 0.
 *   The only forward-looking input: without it, a company whose profits are
 *   expected to fall (TDK, Oct 2026) was projected at the 15% maximum.
 *
 * Each input is first clipped to `dcf.growthInputClip` (a +97% rebound year
 * counts as +25%). The median keeps one outlier from setting the valuation.
 * The median is then pulled `dcf.growthShrink` of the way back toward
 * long-run growth: high growth rarely lasts (growth rates show little
 * persistence beyond chance), and a conservative value is the point (Graham).
 * Falls back to DEFAULT_GROWTH_RATE when nothing is available.
 */
export function estimateGrowthRate(
  financials: Pick<FinancialMetrics, 'epsGrowth'> &
    Partial<Pick<FinancialMetrics, 'eps' | 'forwardEps' | 'forwardEpsAnalysts' | 'nextYearEps'>>,
  history?: Pick<FinancialHistory, 'cashFlowAnnual' | 'incomeAnnual'> | null
): number {
  return growthEstimate(financials, history).rate;
}

/**
 * estimateGrowthRate with one more fact: `cappedMedian` is true when the
 * median itself is an input cut down to the clip's maximum. The growth then
 * rests on figures too large to take at face value (NEC, 2026-12: FCF +67% a
 * year from a weak start year and one quarter's +25% EPS jump outvoted
 * revenue +2.6%), so the fair value counts as less certain (verdict P14).
 */
export function growthEstimate(
  financials: Pick<FinancialMetrics, 'epsGrowth'> &
    Partial<Pick<FinancialMetrics, 'eps' | 'forwardEps' | 'forwardEpsAnalysts' | 'nextYearEps'>>,
  history?: Pick<FinancialHistory, 'cashFlowAnnual' | 'incomeAnnual'> | null
): { rate: number; cappedMedian: boolean } {
  const estimates: number[] = [];

  // A one-off gain in the analysts' estimate isn't growth; Yahoo's quarterly
  // growth then usually contains the same gain, so neither is used
  const oneOff = oneOffForecast(financials);
  const { eps, forwardEps, forwardEpsAnalysts } = financials;
  if (
    !oneOff &&
    eps !== null && eps !== undefined && eps > 0 &&
    isFiniteNumber(forwardEps) &&
    (forwardEpsAnalysts ?? 0) >= DCF_PARAMS.forecastMinAnalysts
  ) {
    estimates.push(forwardEps / eps - 1);
  }
  // Next year vs this year: catches expected declines a year out (e.g. a
  // patent expiry the analysts already model)
  const { nextYearEps } = financials;
  if (
    !oneOff &&
    isFiniteNumber(forwardEps) && forwardEps > 0 &&
    isFiniteNumber(nextYearEps) &&
    (forwardEpsAnalysts ?? 0) >= DCF_PARAMS.forecastMinAnalysts
  ) {
    estimates.push(nextYearEps / forwardEps - 1);
  }

  const fcfCagr = seriesCagr(history?.cashFlowAnnual.map((p) => p.freeCashFlow) ?? []);
  if (fcfCagr !== null) {estimates.push(fcfCagr);}

  const revenues = history?.incomeAnnual.map((p) => p.revenue) ?? [];
  const revenueCagr = revenueJumps(revenues) ? null : seriesCagr(revenues);
  if (revenueCagr !== null) {estimates.push(revenueCagr);}

  if (!oneOff && financials.epsGrowth !== null && financials.epsGrowth !== undefined) {
    estimates.push(financials.epsGrowth / 100);
  }

  if (estimates.length === 0) {return { rate: DEFAULT_GROWTH_RATE, cappedMedian: false };}

  const { min, max } = DCF_PARAMS.growthInputClip;
  const sorted = estimates.map((g) => Math.min(max, Math.max(min, g))).sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
  return {
    rate: DEFAULT_TERMINAL_GROWTH_RATE + DCF_PARAMS.growthShrink * (median - DEFAULT_TERMINAL_GROWTH_RATE),
    cappedMedian: median >= max,
  };
}

export interface AdvancedDCFParams {
  freeCashFlow: number;
  sharesOutstanding: number;
  /** Taken off the discounted cash flows: 0, or minus the net cash, which is added (`netDebtForValue`) */
  netDebt: number;
  beta: number;
  /** Annual FCF growth rate as decimal (e.g. 0.08 for 8%) */
  growthRate: number;
  /** 10Y Treasury yield as decimal. Falls back to DEFAULT_RISK_FREE_RATE if null. */
  riskFreeRate: number | null;
  /** Equity risk premium as decimal. Defaults to DEFAULT_EQUITY_RISK_PREMIUM. */
  equityRiskPremium?: number;
  /** Terminal growth rate. Defaults to DEFAULT_TERMINAL_GROWTH_RATE. */
  terminalGrowthRate?: number;
  /** Projection years. Default 10. */
  projectionYears?: number;
  /** Current price per share — used to calculate margin of safety. */
  currentPrice: number;
}

/**
 * Calculates WACC using the Capital Asset Pricing Model (CAPM).
 *
 * WACC (equity-only simplified) = riskFreeRate + beta × equityRiskPremium
 *
 * For simplicity we treat the company as all-equity financed here.
 * A full WACC would require cost-of-debt and capital structure weights,
 * which requires data not reliably available from Yahoo Finance for all tickers.
 */
export function calculateWACC(
  riskFreeRate: number,
  beta: number,
  equityRiskPremium: number
): number {
  const wacc = riskFreeRate + beta * equityRiskPremium;
  // Clamp between 5% and 25% to avoid nonsensical results from extreme betas
  return Math.min(0.25, Math.max(0.05, wacc));
}

/**
 * Beta for the cost of equity: at least `dcf.betaFloor` (low measured betas
 * understate equity risk), at most `dcf.betaCap` (high 2-year betas are
 * mostly noise from one big move).
 */
export function clampBeta(beta: number): number {
  return Math.min(DCF_PARAMS.betaCap, Math.max(DCF_PARAMS.betaFloor, beta));
}

/** Mean of the last `count` finite values (oldest first), or null when none. */
function averageLast(values: Array<number | null | undefined>, count: number): number | null {
  const recent = values
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
    .slice(-count);
  return recent.length > 0 ? recent.reduce((a, b) => a + b, 0) / recent.length : null;
}

export interface CashFlowBase {
  /** 'fcf': current earnings × usual cash conversion. 'earnings': current earnings × sustainable payout. */
  basis: 'fcf' | 'earnings';
  /** Yearly cash flow to discount, in statement currency */
  amount: number;
  /** True when the amount is average FCF because FCF persistently exceeds earnings (persistentFcf) */
  persistent?: boolean;
  /** True when growth investment was not charged (growthReinvestor): owner earnings */
  ownerEarnings?: boolean;
  /** Free cash flow ÷ net income over the last `dcf.cashFlowYears` years (null when unknown) */
  conversion?: number | null;
}

/**
 * A company whose free cash flow is low because it invests for growth, not
 * because its profit doesn't turn into cash (owner, 2026-12-03; McDonald's
 * Japan: capex ¥40.8B vs depreciation ¥18.2B, revenue +5.8% a year).
 * Over the latest `dcf.cashFlowYears` cash-flow years with both capex and
 * depreciation (at least `ownerEarnings.minYears`): total capex ≥
 * `minCapexToDepreciation` × total depreciation, and revenue grew at least
 * `minRevenueCagr` a year from the first to the latest of those years.
 * Buffett's owner earnings charge only upkeep, which depreciation
 * approximates; the growth part pays for the growth the model assumes.
 */
export function growthReinvestor(
  history: Pick<FinancialHistory, 'cashFlowAnnual' | 'incomeAnnual'> | null | undefined
): { capexToDepreciation: number; revenueCagr: number } | null {
  const { minCapexToDepreciation, minRevenueCagr, minYears } = DCF_PARAMS.ownerEarnings;
  const years = (history?.cashFlowAnnual ?? [])
    .filter((p) => isFiniteNumber(p.capitalExpenditures) && isFiniteNumber(p.depreciation) && p.depreciation! > 0)
    .sort((a, b) => new Date(a.endDate).getTime() - new Date(b.endDate).getTime())
    .slice(-DCF_PARAMS.cashFlowYears);
  if (years.length < minYears) {return null;}
  const capex = years.reduce((s, p) => s + Math.abs(p.capitalExpenditures!), 0);
  const dep = years.reduce((s, p) => s + p.depreciation!, 0);
  const revenue = new Map((history?.incomeAnnual ?? []).map((p) => [p.endDate.slice(0, 10), p.revenue]));
  const first = revenue.get(years[0]!.endDate.slice(0, 10));
  const last = revenue.get(years[years.length - 1]!.endDate.slice(0, 10));
  if (!isFiniteNumber(first) || !isFiniteNumber(last) || first <= 0 || last <= 0) {return null;}
  const span = (new Date(years[years.length - 1]!.endDate).getTime() - new Date(years[0]!.endDate).getTime()) / (365.25 * 86_400_000);
  if (span < 1.5) {return null;}
  const revenueCagr = (last / first) ** (1 / span) - 1;
  const capexToDepreciation = capex / dep;
  return capexToDepreciation >= minCapexToDepreciation && revenueCagr >= minRevenueCagr
    ? { capexToDepreciation, revenueCagr }
    : null;
}

/**
 * True when analysts' current-year EPS estimate looks like a one-off gain
 * rather than growth: more than `dcf.oneOffForecast.ratio` × positive
 * trailing EPS, and next year's estimate doesn't confirm it (missing, or
 * below `confirm` × this year's). A recovery that analysts expect to hold
 * (Takeda: ¥23 → ¥140 → ¥205) still counts.
 */
export function oneOffForecast(
  financials: Partial<Pick<FinancialMetrics, 'eps' | 'forwardEps' | 'nextYearEps'>>
): boolean {
  const { eps, forwardEps, nextYearEps } = financials;
  const { ratio, confirm } = DCF_PARAMS.oneOffForecast;
  if (!isFiniteNumber(eps) || eps <= 0 || !isFiniteNumber(forwardEps) || forwardEps <= ratio * eps) {return false;}
  return !(isFiniteNumber(nextYearEps) && nextYearEps >= confirm * forwardEps);
}

/**
 * EPS the valuation starts from: trailing EPS, blended half-and-half with
 * analysts' current-year estimate when at least `dcf.forecastMinAnalysts`
 * cover the stock. Half backward, half forward, so neither a stale year nor
 * optimistic analysts decide alone.
 */
export function currentEps(
  financials: Pick<FinancialMetrics, 'eps' | 'forwardEps' | 'forwardEpsAnalysts'> & Partial<Pick<FinancialMetrics, 'nextYearEps'>>
): number | null {
  const { eps, forwardEps, forwardEpsAnalysts } = financials;
  const forecast =
    isFiniteNumber(forwardEps) &&
    (forwardEpsAnalysts ?? 0) >= DCF_PARAMS.forecastMinAnalysts &&
    !oneOffForecast(financials)
      ? forwardEps
      : null;
  if (eps !== null && forecast !== null) {return (eps + forecast) / 2;}
  return eps ?? forecast;
}

/**
 * How much of net income usually becomes free cash flow: sum of FCF ÷ sum of
 * net income over the last `dcf.cashFlowYears` years that have both (matched
 * by period, so the two never cover different years). Null when unknown or
 * when those earnings sum to ≤ 0.
 */
export function cashConversion(
  history: Pick<FinancialHistory, 'cashFlowAnnual' | 'incomeAnnual'>
): number | null {
  const netIncome = new Map(history.incomeAnnual.map((p) => [p.period, p.netIncome]));
  const pairs = history.cashFlowAnnual
    .map((p) => [p.freeCashFlow, netIncome.get(p.period)] as const)
    .filter((pair): pair is readonly [number, number] => isFiniteNumber(pair[0]) && isFiniteNumber(pair[1]))
    .slice(-DCF_PARAMS.cashFlowYears);
  const fcfSum = pairs.reduce((s, [fcf]) => s + fcf, 0);
  const niSum = pairs.reduce((s, [, ni]) => s + ni, 0);
  return pairs.length > 0 && niSum > 0 ? fcfSum / niSum : null;
}

/**
 * Average free cash flow over the last `dcf.cashFlowYears` matched years when
 * FCF was positive and at least net income in every one of them (at least
 * `dcf.persistentFcfYears` years), capped at the latest year; otherwise null.
 */
export function persistentFcf(
  history: Pick<FinancialHistory, 'cashFlowAnnual' | 'incomeAnnual'>
): number | null {
  const netIncome = new Map(history.incomeAnnual.map((p) => [p.period, p.netIncome]));
  const pairs = history.cashFlowAnnual
    .map((p) => [p.freeCashFlow, netIncome.get(p.period)] as const)
    .filter((pair): pair is readonly [number, number] => isFiniteNumber(pair[0]) && isFiniteNumber(pair[1]))
    .slice(-DCF_PARAMS.cashFlowYears);
  if (pairs.length < DCF_PARAMS.persistentFcfYears) {return null;}
  if (!pairs.every(([fcf, ni]) => fcf > 0 && fcf >= ni)) {return null;}
  const avg = pairs.reduce((s, [fcf]) => s + fcf, 0) / pairs.length;
  return Math.min(avg, pairs[pairs.length - 1]![0]);
}

/**
 * Picks the yearly cash flow the DCF discounts: **today's** earning power
 * (currentEps × shares), turned into cash at the company's usual rate.
 * Averaging past cash flows instead would undervalue a company whose profits
 * have just grown (MHI's 4-year average was half its latest year).
 *
 * When cash conversion is within `dcf.fcfToEarnings`, free cash flow tracks
 * earnings: amount = earnings × conversion. Otherwise it is distorted —
 * finance arms (Toyota), large advance payments, heavy investment years —
 * and earnings are used minus what growth needs reinvested:
 * payout = 1 − growth ÷ ROE, at least `dcf.minPayout`.
 *
 * Without history, conversion is latest FCF ÷ earnings. With no positive
 * earnings, average free cash flow is used if positive; otherwise null.
 */
export function selectCashFlowBase(
  financials: Pick<FinancialMetrics, 'freeCashFlow' | 'eps' | 'roe' | 'forwardEps' | 'forwardEpsAnalysts'> &
    Partial<Pick<FinancialMetrics, 'nextYearEps'>>,
  history: Pick<FinancialHistory, 'cashFlowAnnual' | 'incomeAnnual'> | null | undefined,
  sharesOutstanding: number,
  longRunGrowth: number,
  /** Always use the earnings basis (insurers: cash flow follows premiums and claims) */
  forceEarnings = false,
  /**
   * Charge all investment, never owner earnings: cyclicals (investment beyond
   * upkeep is often peak-cycle capacity) and long-horizon investors
   * (chargesAllInvestment: railways, utilities)
   */
  chargeAllInvestment = false
): CashFlowBase | null {
  const eps = currentEps(financials);
  const earnings =
    eps !== null && sharesOutstanding > 0
      ? eps * sharesOutstanding
      : averageLast(history?.incomeAnnual.map((p) => p.netIncome) ?? [], 1);

  if (earnings !== null && earnings > 0) {
    const conversion =
      (history ? cashConversion(history) : null) ??
      (financials.freeCashFlow !== null ? financials.freeCashFlow / earnings : null);
    const { min, max } = DCF_PARAMS.fcfToEarnings;
    if (!forceEarnings && conversion !== null && conversion >= min && conversion <= max) {
      // FCF above earnings (working-capital swings, capex below depreciation)
      // doesn't last, so it is never credited above earnings
      return { basis: 'fcf', amount: earnings * Math.min(conversion, DCF_PARAMS.maxCashConversion), conversion };
    }
    // Free cash flow above earnings in every recent year (at least
    // `dcf.persistentFcfYears`) is not a one-off swing but non-cash charges,
    // mainly amortisation of acquired intangibles (Takeda after Shire). The
    // earnings basis would undervalue it, so average FCF is used, never
    // above the latest year.
    if (!forceEarnings && history && conversion !== null && conversion > max) {
      const persistent = persistentFcf(history);
      if (persistent !== null) {return { basis: 'fcf', amount: persistent, persistent: true, conversion };}
    }
    const roe = financials.roe !== null && financials.roe > 0 ? financials.roe / 100 : null;
    const reinvestPayout = roe !== null ? Math.min(1, Math.max(DCF_PARAMS.minPayout, 1 - longRunGrowth / roe)) : DCF_PARAMS.minPayout;
    // Conversion positive but below the band: the company keeps reinvesting
    // most of its profit (heavy capex every year, JX Advanced Metals 0.33).
    // Credit no more of earnings than actually became free cash — unless
    // that reinvestment is growth investment (growthReinvestor): then only
    // the reinvestment the assumed growth needs is charged (owner earnings).
    const belowBand = !forceEarnings && conversion !== null && conversion > 0 && conversion < min;
    const ownerEarnings = belowBand && !chargeAllInvestment && growthReinvestor(history) !== null;
    // Never below `dcf.minConversionCredit`: a conversion near zero is usually
    // swings that cancel out, not a real rate (Dai Nippon Printing, 2026-12:
    // FCF −24, −2, +60, −33 ¥bn summed to 0.2% of profit, a fair value of ¥10;
    // a negative conversion already gets the full payout)
    const payout =
      belowBand && !ownerEarnings
        ? Math.min(reinvestPayout, Math.max(conversion, DCF_PARAMS.minConversionCredit))
        : reinvestPayout;
    return { basis: 'earnings', amount: earnings * payout, conversion, ...(ownerEarnings ? { ownerEarnings: true } : {}) };
  }
  const fcf =
    averageLast(history?.cashFlowAnnual.map((p) => p.freeCashFlow) ?? [], DCF_PARAMS.cashFlowYears) ??
    financials.freeCashFlow;
  return fcf !== null && fcf > 0 ? { basis: 'fcf', amount: fcf } : null;
}

/**
 * Calculates DCF fair value per share for a given WACC and growth rate.
 * Includes: projection-period PV + terminal value PV, less `netDebt` (0, or
 * minus the net cash: `netDebtForValue`).
 *
 * Returns null if inputs are invalid.
 */
export function dcfWithWACC(
  freeCashFlow: number,
  growthRate: number,
  wacc: number,
  terminalGrowthRate: number,
  sharesOutstanding: number,
  netDebt: number,
  projectionYears: number
): number | null {
  if (freeCashFlow <= 0) {return null;}
  if (sharesOutstanding <= 0) {return null;}
  if (wacc <= terminalGrowthRate) {return null;}
  if (projectionYears <= 0) {return null;}

  const { pvProjected, pvTerminal } = projectCashFlows(
    freeCashFlow, growthRate, wacc, terminalGrowthRate, projectionYears
  );

  // Equity value: the cash flows are already after interest (netDebtForValue)
  const equityValue = pvProjected + pvTerminal - netDebt;
  if (equityValue <= 0) {return null;}

  return equityValue / sharesOutstanding;
}

/**
 * Builds a 5×5 sensitivity table varying WACC and growth rate.
 *
 * WACC axis: base ± [0.02, 0.01, 0, 0.01, 0.02]
 * Growth axis: base ± [0.02, 0.01, 0, 0.01, 0.02]
 *
 * Returns a 5×5 matrix where:
 *   rows = WACC from lowest (base-2%) to highest (base+2%)
 *   cols = growth rate from lowest (base-2%) to highest (base+2%)
 */
export function buildSensitivityTable(
  baseWACC: number,
  baseGrowth: number,
  freeCashFlow: number,
  terminalGrowthRate: number,
  sharesOutstanding: number,
  netDebt: number,
  projectionYears: number
): SensitivityCell[][] {
  const waccOffsets = [-0.02, -0.01, 0, 0.01, 0.02];
  const growthOffsets = [-0.02, -0.01, 0, 0.01, 0.02];

  return waccOffsets.map((wo) => {
    const wacc = Math.max(0.01, baseWACC + wo);
    return growthOffsets.map((go) => {
      const growth = Math.max(-0.05, baseGrowth + go);
      const fv = dcfWithWACC(
        freeCashFlow,
        growth,
        wacc,
        terminalGrowthRate,
        sharesOutstanding,
        netDebt,
        projectionYears
      );
      return {
        wacc,
        growthRate: growth,
        fairValue: fv !== null ? Math.round(fv * 100) / 100 : 0,
      };
    });
  });
}

/**
 * Full advanced DCF analysis: base case + WACC calculation + sensitivity table.
 */
export function runAdvancedDCF(params: AdvancedDCFParams): DCFAnalysis {
  const {
    freeCashFlow,
    sharesOutstanding,
    netDebt,
    beta,
    growthRate,
    riskFreeRate: rfRaw,
    equityRiskPremium = DEFAULT_EQUITY_RISK_PREMIUM,
    terminalGrowthRate: terminalGrowthInput = DEFAULT_TERMINAL_GROWTH_RATE,
    projectionYears = 10,
    currentPrice,
  } = params;

  const riskFreeRate = rfRaw ?? DEFAULT_RISK_FREE_RATE;
  // A business can't outgrow the economy forever; the risk-free rate is the
  // usual ceiling for long-run growth. Matters in Japan, where the JGB yield
  // can sit below the default, and keeps WACC − growth from getting tiny.
  const terminalGrowthRate = Math.min(terminalGrowthInput, riskFreeRate);

  const betaUsed = clampBeta(beta);
  const wacc = calculateWACC(riskFreeRate, betaUsed, equityRiskPremium);

  // Clamp growth rate
  const clampedGrowth = Math.min(MAX_GROWTH_RATE, Math.max(MIN_GROWTH_RATE, growthRate));

  // Base case DCF
  let pvProjected: number | null = null;
  let pvTerminal: number | null = null;
  let baseCase: number | null = null;

  if (freeCashFlow > 0 && sharesOutstanding > 0 && wacc > terminalGrowthRate) {
    const pv = projectCashFlows(freeCashFlow, clampedGrowth, wacc, terminalGrowthRate, projectionYears);

    pvProjected = Math.round(pv.pvProjected * 100) / 100;
    pvTerminal = Math.round(pv.pvTerminal * 100) / 100;

    const equityValue = pv.pvProjected + pv.pvTerminal - netDebt;
    baseCase = equityValue > 0 ? Math.round((equityValue / sharesOutstanding) * 100) / 100 : null;
  }

  const marginOfSafety =
    baseCase !== null && currentPrice > 0
      ? Math.round(((baseCase - currentPrice) / baseCase) * 100 * 10) / 10
      : null;

  const sensitivityTable = buildSensitivityTable(
    wacc,
    clampedGrowth,
    freeCashFlow,
    terminalGrowthRate,
    sharesOutstanding,
    netDebt,
    projectionYears
  );

  return {
    baseCase,
    wacc: Math.round(wacc * 10000) / 10000, // 4 decimal places
    riskFreeRate,
    equityRiskPremium,
    betaUsed,
    growthRate: clampedGrowth,
    terminalGrowthRate,
    projectionYears,
    pvProjected,
    pvTerminal,
    sensitivityTable,
    marginOfSafety,
  };
}
/**
 * Returns the two currencies when the financial statements are reported in a
 * different currency than the share price (e.g. ADRs), else null. Per-share
 * values from statement amounts are meaningless without conversion and an ADR
 * ratio, so callers should not show them.
 */
export function getCurrencyMismatch(
  overview: Pick<StockOverview, 'currency' | 'financialCurrency'>
): { price: string; financial: string } | null {
  const financial = overview.financialCurrency || overview.currency;
  return financial !== overview.currency ? { price: overview.currency, financial } : null;
}

/**
 * Insurers (Yahoo industries "Insurance - …", "Insurance Brokers"). Valued on
 * earnings: their book value is swollen by unrealized gains on shareholdings
 * and their cash flow follows premiums and claims (Tokio Marine, Nov 2026).
 */
export function isInsurer(overview: { industry?: string }): boolean {
  return /^Insurance/i.test(overview.industry ?? '');
}

/**
 * Railways and utilities (Yahoo industries "Railroads", "Utilities - …"):
 * owner earnings never apply (owner, 2026-12-04). Their investment is
 * dominated by long, regulated projects that earn nothing for years (JR
 * Central's Chuo maglev, power plants and grids), and their revenue growth
 * after 2022 was mostly the post-COVID recovery, so their low free cash flow
 * is real, not growth spending (JR Central's value had jumped ¥5,494 → ¥9,406).
 */
export function chargesAllInvestment(overview: { industry?: string }): boolean {
  const industry = overview.industry ?? '';
  return industry === 'Railroads' || /^Utilities/.test(industry);
}

/**
 * Housebuilders (Yahoo industry "Residential Construction": Haseko, Sekisui
 * House). Valued on earnings (owner, 2026-12-03): their free cash flow stays
 * far below profit for as long as they buy land and build homes for sale
 * (inventory, not capex), so a cash-flow value would undervalue them.
 */
export function isHousebuilder(overview: { industry?: string }): boolean {
  return overview.industry === 'Residential Construction';
}

/**
 * Risk-free rate (decimal) for discounting a stock's cash flows: the live
 * 10-year government yield of its home market — JGB for Tokyo tickers, US
 * Treasury otherwise — or that market's fallback when the yield is missing.
 * Rate moves (Fed, BoJ, hikes) reach fair values through this.
 */
export function riskFreeRateFor(
  ticker: string,
  macro?: Pick<MacroData, 'usTenYearYield' | 'jgbTenYearYield'> | null
): number {
  if (isJapaneseTicker(ticker)) {
    return macro?.jgbTenYearYield != null ? macro.jgbTenYearYield / 100 : DCF_PARAMS.riskFreeRateJp;
  }
  return macro?.usTenYearYield != null ? macro.usTenYearYield / 100 : DCF_PARAMS.riskFreeRate;
}

/**
 * Debt minus cash (negative: net cash). Unknown debt (null) counts as no net
 * debt: cash can't be netted against a debt we don't know, so it isn't added
 * either. Lower than reading it as "no debt" (which would add all the cash),
 * so the fair value errs on the safe side.
 */
export function netDebtOf(balanceSheet: Pick<BalanceSheet, 'totalDebt' | 'cash'>): number {
  return balanceSheet.totalDebt === null ? 0 : balanceSheet.totalDebt - balanceSheet.cash;
}

/**
 * What the equity value takes off the discounted cash flows (CALCULATIONS
 * §5.4): never debt, only net cash, as a negative amount (added). Every base
 * the DCF discounts is cash after interest (net income × cash conversion, or
 * free cash flow, whose operating cash flow is after interest) and the rate is
 * the shareholders' own required return, so the cost of the debt is already
 * in the value. Taking the debt off as well counted it twice (until
 * 2026-12-31; ENEOS ¥526 instead of ¥1,127). Cash above all debt earns almost
 * nothing in profit, so it is added on the cash-flow basis. On the earnings
 * basis (insurers, housebuilders, finance arms) the cash belongs to the
 * business and nothing is added. Unknown debt: nothing either way.
 */
export function netDebtForValue(
  basis: CashFlowBase['basis'] | null | undefined,
  balanceSheet: Pick<BalanceSheet, 'totalDebt' | 'cash'>
): number {
  return basis === 'earnings' ? 0 : Math.min(0, netDebtOf(balanceSheet));
}

/**
 * Runs the advanced DCF from fetched stock data, so every caller (full
 * analysis, screener) values a stock with the same inputs.
 */
export function runAdvancedDCFForStock(
  overview: StockOverview,
  financials: FinancialMetrics,
  balanceSheet: BalanceSheet,
  history?: FinancialHistory | null,
  macro?: Pick<MacroData, 'usTenYearYield' | 'jgbTenYearYield'> | null,
  /**
   * Cyclical company: `financials` already carry earnings over the cycle
   * (cyclicalValuationFinancials); growth is zero, in the projection and in
   * the terminal value
   */
  opts?: { cyclical?: NonNullable<DCFAnalysis['cyclical']> }
): DCFAnalysis {
  const currencyMismatch = getCurrencyMismatch(overview);
  const riskFreeRate = riskFreeRateFor(overview.ticker, macro);
  // No cash flow → no base case when currencies differ
  const base = currencyMismatch
    ? null
    : selectCashFlowBase(
        financials, history, overview.sharesOutstanding,
        Math.min(DEFAULT_TERMINAL_GROWTH_RATE, riskFreeRate), isInsurer(overview) || isHousebuilder(overview),
        Boolean(opts?.cyclical) || chargesAllInvestment(overview)
      );
  const growth = opts?.cyclical ? null : growthEstimate(financials, history);
  const analysis = runAdvancedDCF({
    freeCashFlow: base?.amount ?? 0,
    sharesOutstanding: overview.sharesOutstanding,
    // The cash flow is after interest, so debt isn't subtracted again; this
    // also keeps finance-arm debt (Toyota) out. Only net cash is added
    netDebt: netDebtForValue(base?.basis, balanceSheet),
    beta: financials.beta ?? 1.0,
    // Cyclicals: no growth of their own on cycle-average earnings, since
    // today's profits may be a peak (Graham's no-growth case); after year 10
    // only `dcf.cyclicalTerminalGrowth` (1%), growth with the economy
    growthRate: growth?.rate ?? 0,
    ...(opts?.cyclical ? { terminalGrowthRate: DCF_PARAMS.cyclicalTerminalGrowth } : {}),
    riskFreeRate,
    currentPrice: overview.currentPrice,
  });
  const cashFlowBasis = base?.basis ?? null;
  const persistentFcfPerShare =
    base?.persistent && overview.sharesOutstanding > 0 ? base.amount / overview.sharesOutstanding : null;
  const implied =
    base && !currencyMismatch && analysis.wacc !== null
      ? solveImpliedGrowth({
          cashFlow: base.amount,
          netDebt: netDebtForValue(base.basis, balanceSheet),
          sharesOutstanding: overview.sharesOutstanding,
          wacc: analysis.wacc,
          terminalGrowthRate: analysis.terminalGrowthRate,
          projectionYears: analysis.projectionYears,
          price: overview.currentPrice,
        })
      : null;
  Object.assign(analysis, {
    cyclical: opts?.cyclical ?? null,
    ownerEarnings: Boolean(base?.ownerEarnings),
    cashConversion: base?.conversion ?? null,
    growthCapped: growth?.cappedMedian ?? false,
    impliedGrowthRate: implied?.growth ?? null,
    impliedGrowthBound: implied?.bound ?? null,
  });
  return currencyMismatch
    ? { ...analysis, sensitivityTable: [], currencyMismatch, cashFlowBasis, persistentFcfPerShare }
    : { ...analysis, currencyMismatch, cashFlowBasis, persistentFcfPerShare };
}

/** Range searched by the reverse DCF; prices outside it are reported as a bound. */
const IMPLIED_GROWTH_RANGE = { min: -0.3, max: 0.6 } as const;

/**
 * Reverse DCF: finds the starting growth rate at which the DCF value per
 * share equals the price, by bisection (value rises with growth). Uses the
 * same projection as the fair value (growth fading to the terminal rate over
 * the projection years). Returns null when the inputs can't produce a value.
 */
export function solveImpliedGrowth(input: {
  cashFlow: number;
  netDebt: number;
  sharesOutstanding: number;
  wacc: number;
  terminalGrowthRate: number;
  projectionYears: number;
  price: number;
}): { growth: number; bound: 'below' | 'above' | null } | null {
  const { cashFlow, netDebt, sharesOutstanding, wacc, terminalGrowthRate, projectionYears, price } = input;
  if (cashFlow <= 0 || sharesOutstanding <= 0 || price <= 0 || wacc <= terminalGrowthRate) {return null;}

  const valueAt = (g: number) => {
    const { pvProjected, pvTerminal } = projectCashFlows(cashFlow, g, wacc, terminalGrowthRate, projectionYears);
    return (pvProjected + pvTerminal - netDebt) / sharesOutstanding;
  };
  let lo: number = IMPLIED_GROWTH_RANGE.min;
  let hi: number = IMPLIED_GROWTH_RANGE.max;
  if (valueAt(lo) >= price) {return { growth: lo, bound: 'below' };}
  if (valueAt(hi) <= price) {return { growth: hi, bound: 'above' };}
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (valueAt(mid) < price) {lo = mid;} else {hi = mid;}
  }
  return { growth: Math.round(((lo + hi) / 2) * 10000) / 10000, bound: null };
}
