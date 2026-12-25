export type VerdictRecommendation = 'BUY' | 'WAIT' | 'AVOID';
export type InvestorLens = 'balanced' | 'buffett' | 'graham' | 'lynch';
export type LynchCategory = 'slow-grower' | 'stalwart' | 'fast-grower' | 'cyclical' | 'turnaround' | 'asset-play';

export interface VerdictScore {
  overall: number; // 0-10
  financials: number;
  valuation: number;
  health: number;
  technical: number;
  macro: number;
  news: number;
}

/**
 * A figure that looks wrong (dataWarnings.ts): shown on the card and the
 * screener, lowers confidence, and blocks a BUY (ENGINE_SPEC §10.3 step 5u).
 * `ours` / `yahoo`: the two figures, for the source comparisons.
 */
export type DataWarningCode =
  | 'eps-sources'
  | 'book-value-sources'
  | 'shares-sources'
  | 'one-off-profit'
  | 'fcf-unknown'
  /** Fair value above 2× the price (`ours` = fair value, `yahoo` = price) */
  | 'too-good';
export interface DataWarning {
  code: DataWarningCode;
  ours?: number | null;
  yahoo?: number | null;
}

export interface ExitLevels {
  takeProfit1: number;
  takeProfit2: number;
  stopLoss: number;
  /** Share sold at step 1, and share of the rest sold at step 2 (decimals) */
  firstShare: number;
  secondShareOfRest: number;
}

export interface Verdict {
  recommendation: VerdictRecommendation;
  confidence: number; // 0-100
  scores: VerdictScore;
  fairValue: number | null;
  suggestedBuyPrice: number | null;
  reasons: {
    bullish: string[];
    bearish: string[];
  };
  lynchCategory: LynchCategory;
  /** Core inputs that were unavailable (lowers confidence; not scored as zero). */
  missingData: string[];
  /** Upside to fair value ÷ downside to the bear value (or stop-loss), one decimal; null without a fair value */
  rewardToRisk?: number | null;
  /**
   * Exit plan as price levels (ENGINE_SPEC 5z option A): take-profit steps at
   * fair value and fair value + 10%, and the stop-loss 15% under today's price
   * (under the user's own entry once positions exist). Null without a fair value.
   */
  exitLevels?: ExitLevels | null;
  /** Business quality 0–10: average of the financials and health scores (gate input) */
  quality?: number;
  /** Growth a year the price implies (reverse DCF, decimal), when computed */
  impliedGrowth?: number | null;
  /** BUY while the price is still falling: show the "buy in steps or wait for the trend" warning */
  fallingKnife?: boolean;
  /** Figures that look wrong; any of them turns a BUY into WAIT */
  dataWarnings?: DataWarning[];
  /**
   * Quality / Value / Expectations split (ENGINE_SPEC §2.2, CALCULATIONS §6.8);
   * only when `split.enabled`. `overall` is the blended number shown, not the decision.
   */
  split?: { quality: number; value: number; expectations: number; overall: number } | null;
  /** Gates that held the verdict down, in gate order (split model only) */
  caps?: VerdictCap[];
}

/** One gate that capped the verdict (ENGINE_SPEC §3): "BUY → WAIT because …" */
export interface VerdictCap {
  /** Gate number from ENGINE_SPEC §3 ('1b' for the Japan valuation hard fail) */
  gate: '0' | '1' | '1b' | '2' | '3' | '4' | '5' | '6' | 'durability' | 'data';
  /** Highest verdict the gate allows */
  to: 'WAIT' | 'AVOID';
  reason: string;
}

export interface InvestorVerdict {
  lens: InvestorLens;
  recommendation: VerdictRecommendation;
  fairValue: number | null;
  buyBelow: number | null;
  /** Why fairValue is missing, when the lens's method doesn't apply */
  fairValueNote?: 'slow-grower' | null;
  checks: InvestorCheck[];
  summary: string;
}

export interface InvestorCheck {
  label: string;
  passed: boolean;
  value: string;
  threshold: string;
  explanation: string;
}
