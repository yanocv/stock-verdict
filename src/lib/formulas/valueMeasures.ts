import type { BalanceSheet, ChartDataPoint, FinancialHistory } from '@/types';
import { twelveMonths } from './ownRatios';

/**
 * Wider value measures (ENGINE_SPEC §10.5 decision 3; CALCULATIONS §7.4).
 * Display only: none of them enters a score or the verdict until a backtest
 * supports it (§10.5 rules).
 */
export interface ValueMeasures {
  /** Free cash flow ÷ market value (decimal); null for financials, a currency mismatch or a missing figure */
  fcfYield: number | null;
  /** (market value + total debt − cash) ÷ operating profit over 12 months; null when operating profit ≤ 0 */
  evToEbit: number | null;
  /** P/E at each fiscal year end over the past years (market value at the year end ÷ that year's net income) */
  peHistory: { median: number; years: number } | null;
  /** Today's P/E vs that median (decimal, +0.2 = 20% above its own history) */
  peVsHistory: number | null;
  /** Tokyo stock trading under its book value: the TSE asks such companies to fix it (March 2023) */
  pbBelowOne: boolean;
}

export interface ValueMeasureInputs {
  ticker: string;
  price: number;
  sharesOutstanding: number;
  freeCashFlow: number | null;
  peRatio: number | null;
  pbRatio: number | null;
  balanceSheet: Pick<BalanceSheet, 'totalDebt' | 'cash'>;
  history: Pick<FinancialHistory, 'incomeAnnual' | 'incomeQuarterly'> | null | undefined;
  priceHistory: ChartDataPoint[];
  /** Banks and insurers: debt is their raw material, so EV/EBIT and FCF yield mean nothing */
  financialCompany: boolean;
  /** Statements in another currency than the price (ADRs): per-share and market-value ratios are skipped */
  currencyMismatch: boolean;
}

/** At least this many fiscal years with a profit and a price for the median P/E */
export const PE_HISTORY_MIN_YEARS = 3;
/** The year-end price is the last close at most this many days before the period end */
const PRICE_LOOKBACK_DAYS = 10;
const DAY = 24 * 60 * 60 * 1000;

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** Last close on or up to `PRICE_LOOKBACK_DAYS` before a date, or null. */
export function closeOn(prices: ChartDataPoint[], date: string): number | null {
  const end = new Date(date).getTime();
  let best: ChartDataPoint | null = null;
  for (const p of prices) {
    const t = new Date(p.date).getTime();
    if (t <= end && end - t <= PRICE_LOOKBACK_DAYS * DAY && (!best || t > new Date(best.date).getTime()) && p.close > 0) {
      best = p;
    }
  }
  return best ? best.close : null;
}

/**
 * P/E at each fiscal year end with a profit and a price; median when there are
 * enough years. Yahoo's annual rows carry net income but no EPS, so each year's
 * P/E is the split-adjusted close × today's shares ÷ that year's net income:
 * right across splits, a few percent off after large buybacks.
 */
export function peHistoryOf(
  history: Pick<FinancialHistory, 'incomeAnnual'> | null | undefined,
  prices: ChartDataPoint[],
  shares: number
): { median: number; years: number } | null {
  if (!(shares > 0)) {return null;}
  const pes = (history?.incomeAnnual ?? [])
    .map((row) => {
      const close = closeOn(prices, row.endDate);
      return row.netIncome != null && row.netIncome > 0 && close !== null ? (close * shares) / row.netIncome : null;
    })
    .filter((v): v is number => v !== null);
  return pes.length >= PE_HISTORY_MIN_YEARS ? { median: median(pes), years: pes.length } : null;
}

export function valueMeasures(input: ValueMeasureInputs): ValueMeasures {
  const { price, sharesOutstanding, balanceSheet: bs } = input;
  const marketValue = price > 0 && sharesOutstanding > 0 ? price * sharesOutstanding : null;
  const comparable = !input.currencyMismatch && marketValue !== null;
  const usable = comparable && !input.financialCompany;

  const fcfYield = usable && input.freeCashFlow !== null ? input.freeCashFlow / marketValue! : null;

  const ebit = twelveMonths(input.history, (p) => p.operatingIncome);
  const evToEbit =
    // Enterprise value needs the debt: unknown debt gives no ratio rather than one that reads as debt-free
    usable && ebit !== null && ebit.value > 0 && bs.totalDebt !== null
      ? (marketValue! + bs.totalDebt - bs.cash) / ebit.value
      : null;

  const peHistory = input.currencyMismatch ? null : peHistoryOf(input.history, input.priceHistory, sharesOutstanding);
  const peVsHistory =
    peHistory && input.peRatio !== null && input.peRatio > 0 ? input.peRatio / peHistory.median - 1 : null;

  const pbBelowOne = input.ticker.toUpperCase().endsWith('.T') && input.pbRatio !== null && input.pbRatio > 0 && input.pbRatio < 1;

  return { fcfYield, evToEbit, peHistory, peVsHistory, pbBelowOne };
}
