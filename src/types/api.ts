import type { Durability } from '@/lib/edinet/durability';
import type { FilingCorrection } from '@/lib/edinet/apply';
import type {
  StockOverview,
  FinancialMetrics,
  BalanceSheet,
  IncomeStatement,
  Verdict,
  InvestorVerdict,
  NewsArticle,
  MacroData,
  CalendarData,
  FinancialHistory,
  ChartDataPoint,
  AnalystConsensus,
  TechnicalIndicators,
  DCFAnalysis,
  JapanFilterResult,
} from './index';
import type { MacroRegimeResult } from '@/lib/scoring/macroRegime';
import type { FairValueEstimate } from '@/lib/formulas/fairValue';
import type { RatioCheck } from '@/lib/formulas/ownRatios';
import type { ResearchEvent, ResearchStatus } from '@/lib/research/types';
import type { CompanyDriver } from '@/lib/drivers/companyDrivers';
import type { YenSensitivity } from '@/lib/drivers/yenSensitivity';
import type { ValueMeasures } from '@/lib/formulas/valueMeasures';

/**
 * The full response shape from GET /api/stock/[ticker].
 */
export interface StockVerdictResponse {
  overview: StockOverview;
  /**
   * Price the verdict was judged on (CALCULATIONS §1.1): the last finished
   * close and its date; the live price (`live: true`, date null) only when
   * there is no price history. `overview.currentPrice` stays the live price.
   */
  decisionPrice: { price: number; date: string | null; live: boolean };
  /** What moves this company (CALCULATIONS §7.1): outside factors from a fixed table by industry; display only */
  /** `yen`: measured yen sensitivity (Tokyo stocks; missing in data saved before 2026-12-25) */
  drivers: { profile: string | null; drivers: CompanyDriver[]; yen?: YenSensitivity | null };
  financials: FinancialMetrics;
  /** Wider value measures (CALCULATIONS §7.4), display only; missing in data saved before 2026-12-25 */
  valueMeasures?: ValueMeasures | null;
  balanceSheet: BalanceSheet;
  incomeStatement: IncomeStatement;
  verdict: Verdict;
  investorVerdicts: {
    buffett: InvestorVerdict;
    graham: InvestorVerdict;
    lynch: InvestorVerdict;
  };
  news: NewsArticle[];
  macroData: MacroData;
  macroRegime: MacroRegimeResult;
  calendarData: CalendarData;
  financialHistory: FinancialHistory;
  priceHistory: ChartDataPoint[];
  aiNarrative: string | null;
  /** True when the AI summary was asked for (a Claude key is set) but didn't come back; the verdict doesn't depend on it */
  aiNarrativeFailed?: boolean;
  /** Phase 2: analyst consensus from Yahoo Finance recommendationTrend */
  analystConsensus: AnalystConsensus;
  /** Phase 2: RSI, SMA50, SMA200 derived from price history */
  technicalIndicators: TechnicalIndicators;
  /** Phase 2: full DCF with WACC + sensitivity table */
  dcfAnalysis: DCFAnalysis;
  /** The fair value the verdict uses: method (DCF on FCF or earnings, or P/B–ROE for financials) and sanity-band adjustment */
  fairValueEstimate: FairValueEstimate;
  /** Our ratios against Yahoo's (DATA_PLAN.md §3): the value used, both figures, and whether they disagree */
  dataChecks?: RatioCheck[];
  /** Yahoo figures replaced by the official annual report (EDINET), CALCULATIONS §2.3.1 */
  filingCorrections?: FilingCorrection[];
  /** Five-year record from the annual report (Tokyo stocks with a saved filing), CALCULATIONS §2.3.2; null when not judged */
  durability?: Durability | null;
  /** AI research on known company events (ENGINE_SPEC §11); status says whether it ran, was cached, or is off */
  research: {
    status: ResearchStatus;
    researchedAt: string | null;
    model: string | null;
    summary: string | null;
    events: ResearchEvent[];
    /** Titles of the events that lowered the fair value */
    appliedTitles: string[];
    /** Factor the fair value was multiplied by for those events (1 = unchanged) */
    valueFactor: number;
  };
  /** Phase 2: Japan 6-gate TOPIX filter (NOT_APPLICABLE for non-JP stocks) */
  japanFilter: JapanFilterResult;
  /** Set when live data failed and the saved analysis (data/demo/) is shown: when it was saved (ISO); CALCULATIONS §1.2 */
  savedAsOf?: string;
}
