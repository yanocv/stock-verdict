import type { DCFAnalysis, FinancialHistory, FinancialMetrics, StockOverview } from '@/types';
import type { IndustryBenchmarks } from '@/lib/benchmarks/industries';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';
import {
  calculateWACC,
  clampBeta,
  currentEps,
  isInsurer,
  DEFAULT_EQUITY_RISK_PREMIUM,
  DEFAULT_RISK_FREE_RATE,
  DEFAULT_TERMINAL_GROWTH_RATE,
} from './dcfAdvanced';

const DCF_PARAMS = DEFAULT_ENGINE_PARAMS.dcf;

/**
 * How the fair value was reached:
 * - 'dcf-fcf': DCF on average free cash flow
 * - 'dcf-earnings': DCF on average earnings after reinvestment (FCF distorted)
 * - 'pb-roe': banks and insurers — book value × justified P/B from ROE
 */
export type FairValueMethod = 'dcf-fcf' | 'dcf-earnings' | 'pb-roe';

export interface FairValueEstimate {
  /** Fair value per share used by the verdict, or null when none is reliable */
  value: number | null;
  method: FairValueMethod | null;
  /** Per-share value from the method, before the sanity cap */
  modelValue: number | null;
  /** Current EPS (trailing blended with the analyst estimate; average FCF per share when FCF persistently exceeds earnings) × sector fair P/E: the reference for the sanity cap */
  multiplesValue: number | null;
  /** 'capped' when modelValue was above `dcf.sanityCap` × multiplesValue */
  adjustment: 'capped' | null;
  /**
   * Bear and bull values (§5.7 of docs/CALCULATIONS.md): DCF with the
   * discount rate 1 pt higher and growth 2 pt lower (bear), or the reverse
   * (bull); P/B–ROE with the cost of equity ±1 pt. Same sanity cap as `value`,
   * and bear ≤ value ≤ bull. A range, never a probability.
   */
  bear: number | null;
  bull: number | null;
  /** Why no value is given on purpose (null when there is one, or the method just had no data) */
  unavailableReason: 'currency-mismatch' | 'non-operating-earnings' | null;
  /**
   * Why `value` is null, for the card (CALCULATIONS §5.9); null when there is
   * a value. Covers `unavailableReason` and the cases where the method had
   * nothing to value.
   */
  noValueReason: NoValueReason | null;
}

/**
 * Why no fair value is shown:
 * - 'currency-mismatch': statements and price in different currencies (ADRs)
 * - 'non-operating-earnings': profit comes from outside operations (SoftBank)
 * - 'no-profit-or-cash': no positive earnings and no positive average free cash flow
 * - 'debt-exceeds-value': net debt is larger than the value of the cash flows
 * - 'roe-too-low': bank whose return on equity doesn't exceed long-run growth
 * - 'missing-data': shares, equity or ROE missing
 */
export type NoValueReason =
  | 'currency-mismatch'
  | 'non-operating-earnings'
  | 'no-profit-or-cash'
  | 'debt-exceeds-value'
  | 'roe-too-low'
  | 'missing-data';

/**
 * True when a company reports a profit but its operations lose money, so the
 * profit comes from investment gains, asset sales or other one-offs
 * (SoftBank Group, Oct 2026: operating margin −11.5%, net margin +62%).
 * Valuing those earnings would treat one-off gains as if they repeat.
 */
export function hasNonOperatingEarnings(
  financials: Pick<FinancialMetrics, 'operatingMargin' | 'netProfitMargin' | 'eps'>
): boolean {
  const { operatingMargin, netProfitMargin, eps } = financials;
  const profitable = (netProfitMargin !== null && netProfitMargin > 0) || (eps !== null && eps > 0);
  return operatingMargin !== null && operatingMargin <= 0 && profitable;
}

/** Banks, insurers and other financials: cash flow isn't meaningful, book value is. */
export function isFinancialCompany(overview: Pick<StockOverview, 'sector'>): boolean {
  return overview.sector === 'Financial Services';
}

/**
 * Justified price-to-book: P/B = (ROE − g) ÷ (cost of equity − g), times book
 * value per share. ROE is the lower of the latest (financials) and the
 * average of recent years (net income ÷ equity), whichever exist. Null when equity is missing or ROE
 * doesn't beat long-run growth.
 */
export function pbRoeFairValue(input: {
  financials: Pick<FinancialMetrics, 'roe' | 'beta'>;
  history: Pick<FinancialHistory, 'incomeAnnual' | 'balanceAnnual'> | null | undefined;
  sharesOutstanding: number;
  riskFreeRate: number;
  /** Added to the cost of equity (bear +0.01, bull −0.01) */
  costOfEquityShift?: number;
}): number | null {
  return pbRoeValuation(input).value;
}

/** pbRoeFairValue with the reason when there is no value. */
function pbRoeValuation(input: Parameters<typeof pbRoeFairValue>[0]): {
  value: number | null;
  reason: 'roe-too-low' | 'missing-data' | null;
} {
  const { financials, history, sharesOutstanding, riskFreeRate, costOfEquityShift = 0 } = input;
  const equities = (history?.balanceAnnual ?? [])
    .map((p) => p.shareholderEquity)
    .filter((v): v is number => typeof v === 'number' && v > 0);
  const equity = equities[equities.length - 1];
  if (equity === undefined || sharesOutstanding <= 0) {return { value: null, reason: 'missing-data' };}

  // ROE: the lower of the latest (Yahoo, last 12 months) and the average of
  // recent annual statements, so a one-off gain can't inflate the value
  // (ORIX, Nov 2026: latest 19.7% vs 8.9% over 4 years)
  const latestRoe = financials.roe !== null ? financials.roe / 100 : null;
  const years = DCF_PARAMS.cashFlowYears;
  const incomes = (history?.incomeAnnual ?? [])
    .map((p) => p.netIncome)
    .filter((v): v is number => typeof v === 'number')
    .slice(-years);
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const averageRoe = incomes.length > 0 ? avg(incomes) / avg(equities.slice(-years)) : null;
  const roe =
    latestRoe !== null && averageRoe !== null ? Math.min(latestRoe, averageRoe) : latestRoe ?? averageRoe;
  if (roe === null) {return { value: null, reason: 'missing-data' };}

  const growth = Math.min(DEFAULT_TERMINAL_GROWTH_RATE, riskFreeRate);
  const costOfEquity =
    calculateWACC(riskFreeRate, clampBeta(financials.beta ?? 1), DEFAULT_EQUITY_RISK_PREMIUM) + costOfEquityShift;
  if (roe <= growth || costOfEquity <= growth) {return { value: null, reason: 'roe-too-low' };}

  return { value: (equity / sharesOutstanding) * ((roe - growth) / (costOfEquity - growth)), reason: null };
}

/**
 * The fair value the verdict uses. Picks the method by company type, then
 * caps the result at `dcf.sanityCap` × (EPS × sector fair P/E), so a model
 * fed with odd data can't claim a stock is worth several times what its
 * earnings support.
 */
export function estimateFairValue(input: {
  overview: Pick<StockOverview, 'sector' | 'sharesOutstanding'> & Partial<Pick<StockOverview, 'industry'>>;
  financials: Pick<
    FinancialMetrics,
    'roe' | 'beta' | 'eps' | 'forwardEps' | 'forwardEpsAnalysts' | 'operatingMargin' | 'netProfitMargin'
  > &
    Partial<Pick<FinancialMetrics, 'nextYearEps'>>;
  history: Pick<FinancialHistory, 'incomeAnnual' | 'balanceAnnual'> | null | undefined;
  dcf: Pick<DCFAnalysis, 'baseCase' | 'cashFlowBasis' | 'riskFreeRate' | 'currencyMismatch' | 'sensitivityTable'> &
    Partial<Pick<DCFAnalysis, 'persistentFcfPerShare'>>;
  benchmarks: Pick<IndustryBenchmarks, 'pe'>;
}): FairValueEstimate {
  const { overview, financials, history, dcf, benchmarks } = input;
  const none: FairValueEstimate = {
    value: null, method: null, modelValue: null, multiplesValue: null, adjustment: null,
    bear: null, bull: null, unavailableReason: null, noValueReason: 'missing-data',
  };
  if (dcf.currencyMismatch) {
    return { ...none, unavailableReason: 'currency-mismatch', noValueReason: 'currency-mismatch' };
  }

  const financial = isFinancialCompany(overview);
  // Banks are valued on book value, so their earnings mix doesn't matter here
  if (!financial && hasNonOperatingEarnings(financials)) {
    return { ...none, unavailableReason: 'non-operating-earnings', noValueReason: 'non-operating-earnings' };
  }

  let method: FairValueMethod | null;
  let modelValue: number | null;
  let bearModel: number | null;
  let bullModel: number | null;
  let noValueReason: NoValueReason;
  // Banks on book value; insurers on earnings like other companies (isInsurer)
  if (financial && !isInsurer(overview)) {
    method = 'pb-roe';
    const pbRoe = (costOfEquityShift: number) =>
      pbRoeValuation({
        financials,
        history,
        sharesOutstanding: overview.sharesOutstanding,
        riskFreeRate: dcf.riskFreeRate ?? DEFAULT_RISK_FREE_RATE,
        costOfEquityShift,
      });
    const base = pbRoe(0);
    modelValue = base.value;
    noValueReason = base.reason ?? 'missing-data';
    bearModel = pbRoe(SCENARIO_COE_SHIFT).value;
    bullModel = pbRoe(-SCENARIO_COE_SHIFT).value;
  } else {
    method = dcf.cashFlowBasis === 'earnings' ? 'dcf-earnings' : dcf.cashFlowBasis === 'fcf' ? 'dcf-fcf' : null;
    modelValue = dcf.baseCase;
    // No cash-flow base: loss-making and no positive average FCF. With a
    // base but no value: net debt is larger than the discounted cash flows.
    noValueReason =
      dcf.cashFlowBasis == null
        ? 'no-profit-or-cash'
        : overview.sharesOutstanding > 0
          ? 'debt-exceeds-value'
          : 'missing-data';
    bearModel = gridValue(dcf.sensitivityTable, BEAR_CELL);
    bullModel = gridValue(dcf.sensitivityTable, BULL_CELL);
  }

  // When FCF persistently exceeds earnings (amortisation), FCF per share is
  // the earning power the cap compares against, not depressed accounting EPS
  const accountingEps = currentEps(financials);
  const fcfPerShare = method === 'pb-roe' ? null : (dcf.persistentFcfPerShare ?? null);
  const eps =
    fcfPerShare !== null && fcfPerShare > (accountingEps ?? 0) ? fcfPerShare : accountingEps;
  const multiplesValue = eps !== null && eps > 0 ? eps * benchmarks.pe.fair : null;
  if (modelValue === null) {return { ...none, method, multiplesValue, noValueReason };}

  const cap = multiplesValue !== null ? multiplesValue * DCF_PARAMS.sanityCap : Infinity;
  const value = Math.min(modelValue, cap);
  return {
    value,
    method,
    modelValue,
    multiplesValue,
    adjustment: modelValue > cap ? 'capped' : null,
    bear: bearModel !== null ? Math.min(bearModel, cap, value) : null,
    bull: bullModel !== null ? Math.max(Math.min(bullModel, cap), value) : null,
    unavailableReason: null,
    noValueReason: null,
  };
}

/** Cost-of-equity shift for the P/B–ROE bear (+) and bull (−) values. */
const SCENARIO_COE_SHIFT = 0.01;

/**
 * Cells of the DCF sensitivity grid used as bear and bull: rows are the
 * discount rate −2…+2 pt, columns starting growth −2…+2 pt (buildSensitivityTable).
 */
const BEAR_CELL = { row: 3, col: 0 }; // discount rate +1 pt, growth −2 pt
const BULL_CELL = { row: 1, col: 4 }; // discount rate −1 pt, growth +2 pt

/** Fair value in a grid cell; null when missing or not positive (invalid inputs). */
function gridValue(table: DCFAnalysis['sensitivityTable'], cell: { row: number; col: number }): number | null {
  const v = table[cell.row]?.[cell.col]?.fairValue;
  return typeof v === 'number' && v > 0 ? v : null;
}
