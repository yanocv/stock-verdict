import type { FinancialHistory, FinancialPeriod } from '@/types';
import type { EdinetFigures } from './xbrlCsv';
import { checkAgainstYahoo, type FigureCheck } from './sync';

/**
 * Official figures replace Yahoo's where they disagree (since 2026-12-10,
 * CALCULATIONS §2.3.1). The source is the latest consolidated annual
 * securities report saved by `npm run edinet-check`; nothing is downloaded
 * while a verdict is worked out.
 *
 * Replaced, on Yahoo's annual row for the same fiscal year (±20 days), when
 * the two differ by more than 1% or Yahoo has no value:
 * - net income (and that year's EPS),
 * - equity attributable to owners (also on the quarterly balance row for the
 *   same date, which Yahoo copies from the annual one),
 * - operating cash flow.
 *
 * Not replaced: revenue (banks, brokers, insurers and some retailers define it
 * differently), capex (carmakers: Yahoo counts vehicles leased to others) and
 * shares (a split after the year end).
 *
 * Yahoo works out the year's last quarter as the full year minus nine months,
 * so a wrong full year makes that quarter wrong too (JPX Jan–Mar 2026: ¥6bn
 * instead of about ¥24bn), and with it the 12-month EPS. The last quarter is
 * moved by the same amount as the full year, but only when the year's equity
 * agrees: then both sides use the same accounting standard. When the equity
 * also differs (a company that moved to IFRS, such as MS&AD), Yahoo's quarters
 * are on the old standard and are left alone.
 */

export type CorrectedField = 'netIncome' | 'equity' | 'operatingCashFlow';

export interface FilingCorrection {
  field: CorrectedField;
  /** EDINET annual report or SEC 10-K */
  source: 'EDINET' | 'SEC';
  /** Fiscal year end of the annual report */
  periodEnd: string;
  yahoo: number | null;
  filing: number;
  /** True when the year's last quarter was moved by the same amount */
  quarterAdjusted: boolean;
}

export interface SavedFiling {
  /** EDINET (Japan, default) or SEC (US 10-K, CALCULATIONS §2.4) */
  source?: 'EDINET' | 'SEC';
  docId: string;
  periodEnd: string;
  figures: EdinetFigures;
}

const DAY = 86_400_000;

function sameDate(p: FinancialPeriod, periodEnd: string): boolean {
  return Math.abs(Date.parse(p.endDate) - Date.parse(periodEnd)) <= 20 * DAY;
}

function replaceRow(rows: FinancialPeriod[], periodEnd: string, change: (p: FinancialPeriod) => FinancialPeriod): FinancialPeriod[] {
  return rows.map((p) => (sameDate(p, periodEnd) ? change(p) : p));
}

const needsFix = (c: FigureCheck | undefined) => c?.status === 'disagree' || c?.status === 'yahoo-missing';

/** History with the filing's figures where Yahoo's disagree, and the list of what changed. */
export function applyFiling(
  history: FinancialHistory,
  filing: SavedFiling | null,
  /** The statements' currency: a filing in another currency is not used */
  currency = 'JPY'
): { history: FinancialHistory; corrections: FilingCorrection[] } {
  if (!filing || !filing.figures.consolidated || filing.figures.currency !== currency) {
    return { history, corrections: [] };
  }
  const { figures, periodEnd } = filing;
  const source = filing.source ?? 'EDINET';
  const checks = new Map(checkAgainstYahoo(figures, periodEnd, history).map((c) => [c.field, c]));
  const corrections: FilingCorrection[] = [];
  let out = history;

  const income = history.incomeAnnual.find((p) => sameDate(p, periodEnd));
  const netIncome = figures.netIncome;
  if (income && netIncome != null && needsFix(checks.get('netIncome'))) {
    const yahoo = income.netIncome ?? null;
    const sameStandard = checks.get('equity')?.status === 'agree';
    const quarter = history.incomeQuarterly.find((p) => sameDate(p, periodEnd));
    const quarterAdjusted = sameStandard && yahoo != null && typeof quarter?.netIncome === 'number';
    const eps = figures.eps;
    out = {
      ...out,
      incomeAnnual: replaceRow(out.incomeAnnual, periodEnd, (p) => ({
        ...p,
        netIncome,
        ...(eps != null ? { eps, epsDiluted: eps } : {}),
      })),
      incomeQuarterly: quarterAdjusted
        ? replaceRow(out.incomeQuarterly, periodEnd, (p) => ({ ...p, netIncome: (p.netIncome ?? 0) + (netIncome - yahoo) }))
        : out.incomeQuarterly,
    };
    corrections.push({ field: 'netIncome', source, periodEnd, yahoo, filing: netIncome, quarterAdjusted });
  }

  const balance = history.balanceAnnual.find((p) => sameDate(p, periodEnd));
  const equity = figures.equity;
  if (balance && equity != null && needsFix(checks.get('equity'))) {
    out = {
      ...out,
      balanceAnnual: replaceRow(out.balanceAnnual, periodEnd, (p) => ({ ...p, shareholderEquity: equity })),
      balanceQuarterly: replaceRow(out.balanceQuarterly, periodEnd, (p) => ({ ...p, shareholderEquity: equity })),
    };
    corrections.push({ field: 'equity', source, periodEnd, yahoo: balance.shareholderEquity ?? null, filing: equity, quarterAdjusted: false });
  }

  const cash = history.cashFlowAnnual.find((p) => sameDate(p, periodEnd));
  const ocf = figures.operatingCashFlow;
  if (cash && ocf != null && needsFix(checks.get('operatingCashFlow'))) {
    out = {
      ...out,
      cashFlowAnnual: replaceRow(out.cashFlowAnnual, periodEnd, (p) => ({
        ...p,
        operatingCashFlow: ocf,
        // Free cash flow follows when Yahoo's row has one (capex is kept)
        ...(typeof p.freeCashFlow === 'number' && typeof p.capitalExpenditures === 'number'
          ? { freeCashFlow: ocf - Math.abs(p.capitalExpenditures) }
          : {}),
      })),
    };
    corrections.push({ field: 'operatingCashFlow', source, periodEnd, yahoo: cash.operatingCashFlow ?? null, filing: ocf, quarterAdjusted: false });
  }

  return { history: out, corrections };
}
