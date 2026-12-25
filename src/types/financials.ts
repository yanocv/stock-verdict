export interface FinancialMetrics {
  eps: number | null;
  roe: number | null;
  netProfitMargin: number | null;
  peRatio: number | null;
  psRatio: number | null;
  pegRatio: number | null;
  pbRatio: number | null;
  debtToEquity: number | null;
  currentRatio: number | null;
  freeCashFlow: number | null;
  operatingMargin: number | null;
  revenueGrowth: number | null;
  /**
   * Sustainable EPS growth a year, percent. Set by withSustainableGrowth to the
   * DCF's conservative growth estimate; before that, Yahoo's earningsGrowth.
   */
  epsGrowth: number | null;
  /** Yahoo's earningsGrowth: latest quarter vs the same quarter a year ago (percent); shown, not scored */
  quarterlyEpsGrowth?: number | null;
  dividendYield: number | null;
  /**
   * Total dividend per share for a full year, in the price currency: Yahoo's
   * annual dividend rate (interim + year-end), or the last 12 months' total
   * when there's no rate. 0 = pays no dividend; null = unknown.
   */
  dividendPerShare?: number | null;
  /** Cross-check: dividends paid in the latest annual cash-flow statement ÷ shares outstanding */
  dividendPerSharePaid?: number | null;
  /**
   * Yahoo's rate vs the paid figure (reconcileDividend): agree, raised (paid
   * lags a rising dividend), replaced (more than 2× apart: the lower paid
   * figure is used), disagree (shown with a warning)
   */
  dividendStatus?: 'agree' | 'raised' | 'replaced' | 'disagree';
  /** Yahoo's rate when the paid figure replaced it */
  dividendPerShareYahoo?: number | null;
  payoutRatio: number | null;
  beta: number | null;
  /** Analysts' average EPS estimate for the current fiscal year (Yahoo earningsTrend "0y") */
  forwardEps?: number | null;
  /**
   * Where `eps` came from: 'ttm' = our sum of the last four quarters' net
   * income ÷ shares; 'annual' = latest annual statement (the 12-month figure
   * contradicted it); 'yahoo' = Yahoo's trailing EPS (no quarterly data)
   */
  epsBasis?: 'ttm' | 'annual' | 'yahoo';
  /** Number of analysts behind forwardEps */
  forwardEpsAnalysts?: number | null;
  /** Analysts' average EPS estimate for the next fiscal year (Yahoo earningsTrend "+1y") */
  nextYearEps?: number | null;
}

export interface BalanceSheet {
  totalCurrentAssets: number;
  totalCurrentLiabilities: number;
  totalAssets: number;
  totalLiabilities: number;
  shareholderEquity: number;
  longTermDebt: number;
  /** null = unknown, never read as "no debt" (CALCULATIONS §2) */
  totalDebt: number | null;
  cash: number;
  retainedEarnings: number;
}

export interface IncomeStatement {
  revenue: number;
  operatingIncome: number;
  netIncome: number;
  eps: number;
  ebitda: number;
}
