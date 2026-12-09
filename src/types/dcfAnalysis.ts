/**
 * Advanced DCF analysis with WACC and sensitivity table.
 */

/** A single cell in the sensitivity table */
export interface SensitivityCell {
  wacc: number;        // decimal, e.g. 0.09
  growthRate: number;  // decimal, e.g. 0.08
  fairValue: number;   // per-share fair value
}

/**
 * Full DCF analysis output including WACC breakdown and sensitivity table.
 */
export interface DCFAnalysis {
  /** Fair value per share at the base-case WACC and growth rate */
  baseCase: number | null;
  /** Cash flow the DCF discounted: average free cash flow, or earnings after reinvestment (see selectCashFlowBase) */
  cashFlowBasis?: 'fcf' | 'earnings' | null;
  /** Average FCF per share when FCF persistently exceeds earnings (amortisation-heavy companies); the sanity cap then uses it instead of EPS */
  persistentFcfPerShare?: number | null;
  /** True when only upkeep investment was charged, not growth investment (growthReinvestor: owner earnings) */
  ownerEarnings?: boolean;
  /** Free cash flow ÷ net income over the last few years (selectCashFlowBase); null when unknown */
  cashConversion?: number | null;
  /** True when the growth median is an input cut to the clip's maximum (growthEstimate): the fair value counts as less certain */
  growthCapped?: boolean;
  /**
   * Cyclical company (cyclical.ts): valued on the lower of trailing EPS and
   * the average over `years` annual statements, with zero growth. Null/absent
   * for other companies.
   */
  cyclical?: { eps: number | null; average: number | null; years: number | null; basis: 'average' | 'trailing' } | null;
  /** Set when financials and price use different currencies; no fair value is computed. */
  currencyMismatch?: { price: string; financial: string } | null;
  /** WACC used in the base-case calculation */
  wacc: number | null;
  /** Risk-free rate used (10Y Treasury yield) */
  riskFreeRate: number | null;
  /** Equity risk premium applied */
  equityRiskPremium: number;
  /** Beta used in WACC calculation */
  betaUsed: number;
  /** Base growth rate used (FCF growth for projection years) */
  growthRate: number | null;
  /** Terminal growth rate */
  terminalGrowthRate: number;
  /** Number of projection years */
  projectionYears: number;
  /** Present value of projected cash flows */
  pvProjected: number | null;
  /** Present value of terminal value */
  pvTerminal: number | null;
  /**
   * 5×5 sensitivity table: ±2 WACC steps × ±2 growth rate steps.
   * Rows vary WACC (low → high), columns vary growth (low → high).
   */
  sensitivityTable: SensitivityCell[][];
  /**
   * Reverse DCF: the starting growth rate at which this DCF equals today's
   * price (same cash flow, discount rate, fade and terminal value). Compare
   * with `growthRate` to see how far the market's expectations differ from
   * the model's. Null when there is no cash-flow base.
   */
  impliedGrowthRate?: number | null;
  /** 'below' / 'above' when the price lies outside what −30%…+60% growth can explain */
  impliedGrowthBound?: 'below' | 'above' | null;
  /** Margin of safety at base-case fair value vs. current price */
  marginOfSafety: number | null;
}