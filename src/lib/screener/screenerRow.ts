import type { StockAnalysis } from '@/lib/analysis/analyzeStock';
import type { KeyField } from './fieldCoverage';

/** One row of the Nikkei screener (live scan or the saved scan, CALCULATIONS §1.2) */
export interface ScreenerResult {
  ticker: string;
  name: string;
  sector: string;
  /** Yahoo's industry ("Auto Manufacturers"); the screener shows its short name (industryNameId). Missing in rows saved before #39 */
  industry?: string;
  recommendation: 'BUY' | 'WAIT' | 'AVOID';
  score: number;
  currentPrice: number;
  currency: string;
  fairValue: number | null;
  upside: number | null;
  /** Data warnings (CALCULATIONS §6.4a); any of them blocks a BUY */
  dataWarnings: number;
  /** Which key inputs Yahoo sent for this stock (live scan only; the missing-field warning, CALCULATIONS §1.2) */
  fields?: Record<KeyField, boolean>;
  error?: string;
}

/** The screener row for an analysed stock */
export function screenerRow(ticker: string, name: string, sector: string, analysis: StockAnalysis): ScreenerResult {
  const { overview, verdict } = analysis;
  const upside =
    verdict.fairValue !== null && overview.currentPrice > 0
      ? Math.round(((verdict.fairValue - overview.currentPrice) / overview.currentPrice) * 100)
      : null;
  return {
    ticker,
    name: overview.name || name,
    sector: overview.sector || sector,
    ...(overview.industry ? { industry: overview.industry } : {}),
    recommendation: verdict.recommendation,
    score: verdict.scores.overall,
    currentPrice: overview.currentPrice,
    currency: overview.currency,
    fairValue: verdict.fairValue,
    upside,
    dataWarnings: verdict.dataWarnings?.length ?? 0,
  };
}

/** The row shown when a stock's data could not be fetched */
export function failedRow(meta: { ticker: string; name: string; sector: string }): ScreenerResult {
  return {
    ticker: meta.ticker,
    name: meta.name,
    sector: meta.sector,
    recommendation: 'AVOID',
    score: 0,
    currentPrice: 0,
    currency: 'JPY',
    fairValue: null,
    upside: null,
    dataWarnings: 0,
    error: 'Failed to fetch data',
  };
}
