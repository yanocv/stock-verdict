/* eslint-disable @typescript-eslint/no-explicit-any */
import { yf } from './yahooFinance';
import type { FinancialHistory, FinancialPeriod, ChartDataPoint } from '@/types';

/** Safely extract a nullable number. */
function n(value: unknown): number | null {
  return typeof value === 'number' && isFinite(value) ? value : null;
}

function quarterLabel(d: Date): string {
  const q = Math.floor(d.getMonth() / 3) + 1;
  return `Q${q} ${d.getFullYear()}`;
}

function yearLabel(d: Date): string {
  return String(d.getFullYear());
}

function toDateObj(v: unknown): Date {
  if (v instanceof Date) {return v;}
  return new Date(v as string);
}

/** Unusual items after tax: totalUnusualItems − taxEffectOfUnusualItems (null when Yahoo gives none) */
function unusualAfterTax(s: any): number | null {
  const total = n(s.totalUnusualItems);
  return total !== null ? total - (n(s.taxEffectOfUnusualItems) ?? 0) : null;
}

/** Maps a fundamentalsTimeSeries FINANCIALS row to FinancialPeriod */
export function mapIncome(s: any, label: string): FinancialPeriod {
  return {
    period: label,
    endDate: toDateObj(s.date).toISOString(),
    // Yahoo sometimes sends only operatingRevenue (from 2026-12-08 for every Tokyo stock checked)
    revenue: n(s.totalRevenue) ?? n(s.operatingRevenue),
    grossProfit: n(s.grossProfit),
    operatingIncome: n(s.operatingIncome) ?? n(s.totalOperatingIncomeAsReported),
    netIncome: n(s.netIncome) ?? n(s.netIncomeCommonStockholders),
    ebitda: n(s.EBITDA) ?? n(s.normalizedEBITDA),
    eps: n(s.basicEPS),
    epsDiluted: n(s.dilutedEPS),
    unusualItems: unusualAfterTax(s),
  };
}

/** Maps a fundamentalsTimeSeries BALANCE_SHEET row to FinancialPeriod */
function mapBalance(s: any, label: string): FinancialPeriod {
  return {
    period: label,
    endDate: toDateObj(s.date).toISOString(),
    cash: n(s.cashAndCashEquivalents) ?? n(s.cashCashEquivalentsAndShortTermInvestments),
    totalCurrentAssets: n(s.currentAssets),
    totalCurrentLiabilities: n(s.currentLiabilities),
    totalAssets: n(s.totalAssets),
    totalLiabilities: n(s.totalLiabilitiesNetMinorityInterest),
    shareholderEquity: n(s.stockholdersEquity) ?? n(s.commonStockEquity),
    longTermDebt: n(s.longTermDebt),
    totalDebt: n(s.totalDebt),
    retainedEarnings: n(s.retainedEarnings),
    sharesOutstanding: n(s.ordinarySharesNumber),
  };
}

/**
 * Maps a fundamentalsTimeSeries CASH_FLOW row to FinancialPeriod.
 *
 * Free cash flow = operating cash flow + capital expenditure (negative).
 * When Yahoo has no capital expenditure, its "free cash flow" equals
 * operating cash flow (JAL, JR West and 16 more Nikkei 225 stocks, Dec 2026:
 * JAL ¥395B "FCF" for an airline buying planes), so free cash flow is unknown
 * (null) rather than overstated. A Yahoo figure that differs from operating
 * cash flow is kept: it subtracted capex Yahoo didn't itemise.
 */
export function mapCashFlow(s: any, label: string): FinancialPeriod {
  const opCF = n(s.operatingCashFlow) ?? n(s.cashFlowFromContinuingOperatingActivities);
  const capex = n(s.capitalExpenditure) ?? n(s.purchaseOfPPE);
  const yahooFcf = n(s.freeCashFlow);
  const fcf =
    capex !== null
      ? (yahooFcf ?? (opCF !== null ? opCF + capex : null))
      : yahooFcf !== null && yahooFcf !== opCF ? yahooFcf : null;
  return {
    period: label,
    endDate: toDateObj(s.date).toISOString(),
    operatingCashFlow: opCF,
    capitalExpenditures: capex,
    freeCashFlow: fcf,
    depreciation: n(s.depreciationAndAmortization) ?? n(s.depreciationAmortizationDepletion) ?? n(s.depreciation),
    dividendsPaid: n(s.cashDividendsPaid) ?? n(s.commonStockDividendPaid),
  };
}

async function fetchSeries(ticker: string, type: string, module: string): Promise<any[]> {
  try {
    const period1 = new Date();
    period1.setFullYear(period1.getFullYear() - 5);
    return await (yf as any).fundamentalsTimeSeries(ticker, {
      period1,
      period2: new Date(),
      type,
      module,
    });
  } catch (err) {
    console.error(`[fundamentalsTimeSeries] ${type}/${module} failed for ${ticker}:`, err);
    return [];
  }
}

/**
 * Fetches multi-period financial history (annual + quarterly) for a ticker
 * using the fundamentalsTimeSeries API (the quoteSummary financial statement
 * modules were broken by Yahoo Finance in Nov 2024).
 */
export async function fetchFinancialHistory(ticker: string): Promise<FinancialHistory> {
  const empty: FinancialHistory = {
    incomeAnnual: [], incomeQuarterly: [],
    balanceAnnual: [], balanceQuarterly: [],
    cashFlowAnnual: [], cashFlowQuarterly: [],
  };

  const [
    incomeAnnualRaw,
    balanceAnnualRaw,
    cashFlowAnnualRaw,
    incomeQtrRaw,
    balanceQtrRaw,
    cashFlowQtrRaw,
  ] = await Promise.all([
    fetchSeries(ticker, 'annual', 'financials'),
    fetchSeries(ticker, 'annual', 'balance-sheet'),
    fetchSeries(ticker, 'annual', 'cash-flow'),
    fetchSeries(ticker, 'quarterly', 'financials'),
    fetchSeries(ticker, 'quarterly', 'balance-sheet'),
    fetchSeries(ticker, 'quarterly', 'cash-flow'),
  ]);

  const incomeAnnual = incomeAnnualRaw.map((s) => mapIncome(s, yearLabel(toDateObj(s.date))));
  const balanceAnnual = balanceAnnualRaw.map((s) => mapBalance(s, yearLabel(toDateObj(s.date))));
  const cashFlowAnnual = cashFlowAnnualRaw.map((s) => mapCashFlow(s, yearLabel(toDateObj(s.date))));

  const incomeQuarterly = incomeQtrRaw.map((s) => mapIncome(s, quarterLabel(toDateObj(s.date))));
  const balanceQuarterly = balanceQtrRaw.map((s) => mapBalance(s, quarterLabel(toDateObj(s.date))));
  const cashFlowQuarterly = cashFlowQtrRaw.map((s) => mapCashFlow(s, quarterLabel(toDateObj(s.date))));

  if (incomeAnnual.length === 0 && balanceAnnual.length === 0) {
    console.warn(`[financialHistory] No data returned for ${ticker}`);
    return empty;
  }

  // Sort oldest → newest so charts render left-to-right
  const byDate = (a: FinancialPeriod, b: FinancialPeriod) =>
    new Date(a.endDate).getTime() - new Date(b.endDate).getTime();

  return {
    incomeAnnual: incomeAnnual.sort(byDate),
    incomeQuarterly: incomeQuarterly.sort(byDate),
    balanceAnnual: balanceAnnual.sort(byDate),
    balanceQuarterly: balanceQuarterly.sort(byDate),
    cashFlowAnnual: cashFlowAnnual.sort(byDate),
    cashFlowQuarterly: cashFlowQuarterly.sort(byDate),
  };
}

/**
 * Fetches 5 years of daily price history for a ticker.
 * This covers all range tabs: 1D (most recent day), 5D, 1M, 6M, 1Y, 5Y, MAX.
 * Note: Yahoo Finance `historical` with interval '1d' returns one point per
 * trading day — so '1D' tab will show the single most recent day's close.
 */
export async function fetchPriceHistory(ticker: string): Promise<ChartDataPoint[]> {
  try {
    const period2 = new Date();
    const period1 = new Date();
    period1.setFullYear(period1.getFullYear() - 5);

    // chart(), not historical(): historical() throws when any bar has empty
    // values (Yahoo sends an empty bar for some US stocks, e.g. AAPL on
    // 2026-12-11), which left US stocks with no price history at all
    const chart = await yf.chart(ticker, {
      period1,
      period2,
      interval: '1d' as const,
    });
    const result: any[] = chart?.quotes ?? [];

    return (Array.isArray(result) ? result : [])
      .filter((d: any) => d.close != null)
      .map((d: any) => ({
        date: (d.date instanceof Date ? d.date : new Date(d.date)).toISOString().slice(0, 10),
        open: d.open ?? d.close,
        high: d.high ?? d.close,
        low: d.low ?? d.close,
        close: d.close,
        volume: d.volume ?? 0,
      }));
  } catch (err) {
    console.error(`[priceHistory] failed for ${ticker}:`, err);
    return [];
  }
}