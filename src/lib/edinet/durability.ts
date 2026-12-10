import { DEFAULT_ENGINE_PARAMS, type EngineParams } from '@/lib/scoring/params';
import type { SavedFiling } from './apply';

/**
 * Five-year record from the latest annual securities report's 経営指標等 table
 * (since 2026-12-10, CALCULATIONS §2.3.2; ENGINE_SPEC §10.5 item 4,
 * "survival first"). Group figures in yen only.
 */

export interface RecordYear {
  /** Fiscal year end: the report's, moved back by whole years */
  periodEnd: string;
  revenue: number | null;
  netIncome: number | null;
  operatingCashFlow: number | null;
  /** The company's own ROE (decimal) */
  roe: number | null;
}

export interface Durability {
  /** Where the figures come from: EDINET annual report or SEC 10-K */
  source: 'EDINET' | 'SEC';
  /** Newest first */
  years: RecordYear[];
  /** Years with a net income figure */
  judgedYears: number;
  /** Years with a net loss (net income attributable to owners < 0) */
  lossYears: number;
  /** Years with negative operating cash flow (shown, not judged: banks, insurers and builders swing with deposits and inventory) */
  negativeCashFlowYears: number;
  /** Median of the company's own ROE over the years reported */
  medianRoe: number | null;
  /** False: losses in `durability.maxLossYears` or more of the years, so the verdict is at most WAIT */
  passes: boolean;
}

/** "2026-03-31" moved back `n` years; a 29 February becomes the 28th. */
export function yearsBefore(periodEnd: string, n: number): string {
  const [y, m, d] = periodEnd.slice(0, 10).split('-').map(Number) as [number, number, number];
  const lastDay = new Date(Date.UTC(y - n, m, 0)).getUTCDate();
  return `${y - n}-${String(m).padStart(2, '0')}-${String(Math.min(d, lastDay)).padStart(2, '0')}`;
}

/** The report's 5-year table with dates, newest first; empty for parent-only or non-yen filings. */
export function filingYears(filing: SavedFiling | null | undefined, currency = 'JPY'): RecordYear[] {
  if (!filing?.figures.history || !filing.figures.consolidated || filing.figures.currency !== currency) {
    return [];
  }
  return [...filing.figures.history]
    .sort((a, b) => a.yearsBack - b.yearsBack)
    .map((y) => ({
      periodEnd: y.periodEnd ?? yearsBefore(filing.periodEnd, y.yearsBack),
      revenue: y.revenue,
      netIncome: y.netIncome,
      operatingCashFlow: y.operatingCashFlow,
      roe: y.roe,
    }));
}

function median(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

/** The five-year record and whether it passes; null when the filing has fewer than `durability.minYears` years of profit figures. */
export function durabilityOf(
  filing: SavedFiling | null | undefined,
  params: EngineParams = DEFAULT_ENGINE_PARAMS,
  currency = 'JPY'
): Durability | null {
  const years = filingYears(filing, currency);
  const incomes = years.map((y) => y.netIncome).filter((v): v is number => v != null);
  if (incomes.length < params.durability.minYears) {
    return null;
  }
  const lossYears = incomes.filter((v) => v < 0).length;
  return {
    source: filing?.source ?? 'EDINET',
    years,
    judgedYears: incomes.length,
    lossYears,
    negativeCashFlowYears: years.filter((y) => y.operatingCashFlow != null && y.operatingCashFlow < 0).length,
    medianRoe: median(years.map((y) => y.roe).filter((v): v is number => v != null)),
    passes: lossYears < params.durability.maxLossYears,
  };
}
