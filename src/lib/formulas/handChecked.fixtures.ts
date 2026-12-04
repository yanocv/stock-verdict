/**
 * Hand-checked figures (ENGINE_SPEC §10.3 step 5w, CALCULATIONS §2.2): taken
 * by hand from each company's own published annual results (決算短信), so our
 * formulas can be checked against the figures the company printed, and
 * Yahoo's raw inputs against the official ones (`npm run snapshot`).
 *
 * Amounts in yen (the documents print millions), shares in shares. Add a
 * company by copying its 決算短信 summary page and share-count note; never
 * fill a figure from a data site.
 */
export interface HandCheckedCompany {
  ticker: string;
  name: string;
  /** Document, date and where it was read */
  source: string;
  accounting: 'IFRS' | 'J-GAAP';
  /** Fiscal year end of the figures (and of the year before, for average equity) */
  fiscalYearEnd: string;
  priorYearEnd: string;
  /** Profit attributable to owners of the parent */
  netIncome: number;
  /** Equity attributable to owners of the parent (自己資本), this and last year end */
  equity: number;
  priorEquity: number;
  /** Shares issued incl. treasury, treasury shares (incl. trust-held), average during the year */
  sharesIssued: number;
  treasuryShares: number;
  averageShares: number;
  operatingCashFlow: number;
  /** As printed */
  printed: { eps: number; bps: number; roePct: number };
}

const M = 1_000_000;

export const HAND_CHECKED: HandCheckedCompany[] = [
  {
    ticker: '7203.T',
    name: 'Toyota Motor',
    source: '2026年3月期 決算短信〔IFRS〕(連結), 2026-05-08, global.toyota IR (2026_4q_summary_jp.pdf), p.1 and share-count note',
    accounting: 'IFRS',
    fiscalYearEnd: '2026-03-31',
    priorYearEnd: '2025-03-31',
    netIncome: 3_848_098 * M,
    equity: 39_918_854 * M,
    priorEquity: 35_924_826 * M,
    sharesIssued: 15_794_987_460,
    treasuryShares: 2_761_602_986,
    averageShares: 13_033_273_748,
    operatingCashFlow: 5_472_920 * M,
    printed: { eps: 295.25, bps: 3062.82, roePct: 10.1 },
  },
  {
    ticker: '1808.T',
    name: 'Haseko',
    source: 'Consolidated Financial Results for the Year Ended March 31, 2026 [Japanese GAAP], 2026-05-15, haseko.co.jp IR (20260515_1e.pdf, English translation of the 決算短信), p.1–2',
    accounting: 'J-GAAP',
    fiscalYearEnd: '2026-03-31',
    priorYearEnd: '2025-03-31',
    netIncome: 54_839 * M,
    equity: 562_735 * M,
    priorEquity: 532_033 * M,
    sharesIssued: 292_479_897,
    treasuryShares: 27_835_479,
    averageShares: 268_101_795,
    operatingCashFlow: 157_414 * M,
    printed: { eps: 204.54, bps: 2126.38, roePct: 10.0 },
  },
];

/** Shares outstanding at year end, excluding treasury shares */
export const yearEndShares = (c: HandCheckedCompany) => c.sharesIssued - c.treasuryShares;
