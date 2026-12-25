import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { StockAnalysis } from '@/lib/analysis/analyzeStock';
import type { ScreenerResult } from '@/lib/screener/screenerRow';
import { valueMeasures } from '@/lib/formulas/valueMeasures';
import { isFinancialCompany } from '@/lib/formulas/fairValue';

/**
 * Saved demo data (CALCULATIONS §1.2): the last full Nikkei scan and the full
 * analysis of a few stocks, committed in data/demo/ and refreshed with
 * `npm run demo-snapshot`. The live site falls back to it when Yahoo fails or
 * is too slow, and its screener shows the saved scan instead of running ~900
 * requests.
 */
export const DEMO_DIR = path.join(process.cwd(), 'data', 'demo');

/** Stocks whose full analysis is saved (7011.T is the worked example on How it works) */
export const DEMO_TICKERS = ['7203.T', '6762.T', '4751.T', 'AAPL', '7011.T'] as const;

/** Live Yahoo data slower than this counts as failed, and the saved data is used */
export const LIVE_TIMEOUT_MS = 10_000;

export interface SavedScan {
  /** When the scan was taken (ISO) */
  takenAt: string;
  results: ScreenerResult[];
}

export interface SavedStock {
  /** When the analysis was saved (ISO) */
  savedAt: string;
  analysis: StockAnalysis;
}

/** File name for a ticker; null for anything that isn't a plain ticker (no paths) */
export function demoStockFile(ticker: string): string | null {
  const t = ticker.trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9.-]{0,14}$/.test(t) && !t.includes('..') ? `${t}.json` : null;
}

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(file, 'utf-8')) as T;
  } catch {
    return null;
  }
}

export async function readSavedScan(dir: string = DEMO_DIR): Promise<SavedScan | null> {
  const scan = await readJson<SavedScan>(path.join(dir, 'screener.json'));
  return scan && Array.isArray(scan.results) && scan.results.length > 0 ? scan : null;
}

/**
 * Fills in the value measures (CALCULATIONS §7.4) for an analysis saved before
 * they existed (2026-12-25), from the figures saved with it. Display only, so
 * the saved verdict is unchanged; a newer file keeps its own.
 */
export function withValueMeasures(analysis: StockAnalysis): StockAnalysis {
  const { overview, financials, balanceSheet } = analysis;
  if (analysis.valueMeasures !== undefined || !overview || !financials || !balanceSheet) {return analysis;}
  return {
    ...analysis,
    valueMeasures: valueMeasures({
      ticker: overview.ticker,
      price: analysis.decisionPrice?.price ?? overview.currentPrice,
      sharesOutstanding: overview.sharesOutstanding,
      freeCashFlow: financials.freeCashFlow,
      peRatio: financials.peRatio,
      pbRatio: financials.pbRatio,
      balanceSheet,
      history: analysis.financialHistory,
      priceHistory: analysis.priceHistory ?? [],
      financialCompany: isFinancialCompany(overview),
      currencyMismatch: analysis.dcfAnalysis?.currencyMismatch != null,
    }),
  };
}

export async function readSavedStock(ticker: string, dir: string = DEMO_DIR): Promise<SavedStock | null> {
  const file = demoStockFile(ticker);
  if (!file) {return null;}
  const saved = await readJson<SavedStock>(path.join(dir, 'stocks', file));
  return saved?.analysis ? { ...saved, analysis: withValueMeasures(saved.analysis) } : null;
}

export class LiveTimeoutError extends Error {
  constructor(ms: number) {
    super(`Live data took longer than ${ms / 1000} s`);
    this.name = 'LiveTimeoutError';
  }
}

/** Rejects with LiveTimeoutError when `promise` takes longer than `ms` */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new LiveTimeoutError(ms)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Whether the screener offers only the saved scan (no Run a new scan). Off by default,
 * also on the live site (owner, 2026-12-24); SCREENER_SOURCE=saved turns live scans off,
 * e.g. if Yahoo starts refusing the live site's requests
 */
export function screenerUsesSavedScan(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.SCREENER_SOURCE === 'saved';
}
