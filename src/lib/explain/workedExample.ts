import type { StockAnalysis } from '@/lib/analysis/analyzeStock';
import type { CorrectedField } from '@/lib/edinet/apply';
import { AGREE_WITHIN } from '@/lib/edinet/sync';
import { DEFAULT_USER_RULES } from '@/lib/portfolio/dailyCheck';
import { NIKKEI_UNIVERSE } from '@/lib/screener/nikkeiUniverse';
import { DEFAULT_ENGINE_PARAMS, type EngineParams } from '@/lib/scoring/params';
import type { VerdictRecommendation } from '@/types';
import { buyCheckFacts, buyChecks, type BuyCheckFacts, type GateResult } from './buyChecks';

export { gatesMatchVerdict } from './buyChecks';
export type { GateKey, GateResult } from './buyChecks';

/**
 * The worked example on How it works (#26): one saved check (data/demo/,
 * CALCULATIONS §1.2) laid out step by step. Every number comes from the saved
 * verdict; every rule, weight and threshold from the engine params. Nothing
 * is decided here: the gate results are the engine's own tests (CALCULATIONS
 * §6.4) read back from the verdict (`buyChecks.ts`), and `gatesMatchVerdict`
 * checks they agree.
 */

export type ScoreKey = keyof EngineParams['weights'];

export interface WorkedExample extends BuyCheckFacts {
  ticker: string;
  name: string;
  currency: string;
  /** Date of the decision price: the last finished close (CALCULATIONS §1.1) */
  closeDate: string | null;

  /** Step 1: the first figure replaced by the official annual report, if any */
  correction: { field: CorrectedField; source: 'EDINET' | 'SEC'; periodEnd: string; yahoo: number | null; filing: number } | null;

  /** Step 2 */
  scores: { key: ScoreKey; weight: number; score: number }[];
  overall: number;

  /** Step 3 (the check facts come from BuyCheckFacts) */
  recommendation: VerdictRecommendation;
  gates: GateResult[];
  /** For the one-line summary (same fixed rule as the verdict panel, CALCULATIONS §7.2) */
  financialsScore: number;
  healthScore: number;
  trendVsSma50: 'above' | 'below' | null;
  trendVsSma200: 'above' | 'below' | null;

  /** Step 4 */
  discountRate: number | null;
  growth: number | null;
  terminalGrowth: number | null;
  bear: number | null;
  bull: number | null;
  /** (fair − price) ÷ fair */
  marginOfSafety: number | null;
  /** Buy Below = fair × (fairValueFactor − market caution − uncertainty) */
  marketCaution: number;
  uncertainty: number;

  /** Step 5 */
  exit: { takeProfit1: number; takeProfit2: number; stopLoss: number } | null;

  /** Step 6 */
  distance: number;
  nearestLine: number;
  missing: number;
  confidence: number;

  /** Step 7 */
  lenses: { lens: 'buffett' | 'graham' | 'lynch'; passed: number; total: number; buyBelow: number | null; recommendation: VerdictRecommendation }[];
}

const SCORE_KEYS: ScoreKey[] = ['valuation', 'financials', 'health', 'technical', 'macro', 'news'];
const LENS_KEYS = ['buffett', 'graham', 'lynch'] as const;

/** Two decimals, so a bonus read back from a price doesn't show float noise */
const round2 = (x: number) => Math.round(x * 100) / 100;

export function buildWorkedExample(a: StockAnalysis, p: EngineParams = DEFAULT_ENGINE_PARAMS): WorkedExample {
  const v = a.verdict;
  const facts = buyCheckFacts(a);
  const { price, fairValue: fair, buyBelow } = facts;

  const marketCaution = (a.macroRegime?.marginOfSafetyBonus ?? 0) / 100;
  const factor = fair !== null && fair > 0 && buyBelow !== null ? buyBelow / fair : p.suggestedBuy.fairValueFactor - marketCaution;
  const uncertainty = Math.max(0, round2(p.suggestedBuy.fairValueFactor - marketCaution - factor));

  const overall = v.scores.overall;
  const toAvoid = Math.abs(overall - p.verdict.avoidMax);
  const toBuy = Math.abs(overall - p.verdict.buyMin);
  const dcf = a.dcfAnalysis;
  const usesDcf = a.fairValueEstimate?.method != null && a.fairValueEstimate.method !== 'pb-roe';
  const c = a.filingCorrections?.[0];

  return {
    ticker: a.overview.ticker,
    // The Nikkei list's name ("Mitsubishi Heavy Industries"), not Yahoo's capitals
    name: NIKKEI_UNIVERSE.find((u) => u.ticker === a.overview.ticker)?.name ?? a.overview.name,
    currency: a.overview.currency,
    ...facts,
    closeDate: a.decisionPrice.date,
    correction: c ? { field: c.field, source: c.source, periodEnd: c.periodEnd, yahoo: c.yahoo, filing: c.filing } : null,
    scores: SCORE_KEYS.map((key) => ({ key, weight: p.weights[key], score: v.scores[key] })),
    overall,
    recommendation: v.recommendation,
    gates: buyChecks(facts, p),
    financialsScore: v.scores.financials,
    healthScore: v.scores.health,
    trendVsSma50: a.technicalIndicators?.trendVsSma50 ?? null,
    trendVsSma200: a.technicalIndicators?.trendVsSma200 ?? null,
    discountRate: usesDcf ? dcf?.wacc ?? null : null,
    growth: usesDcf ? dcf?.growthRate ?? null : null,
    terminalGrowth: usesDcf ? dcf?.terminalGrowthRate ?? null : null,
    bear: a.fairValueEstimate?.bear ?? null,
    bull: a.fairValueEstimate?.bull ?? null,
    marginOfSafety: fair !== null && fair > 0 ? (fair - price) / fair : null,
    marketCaution,
    uncertainty,
    exit: v.exitLevels ? { takeProfit1: v.exitLevels.takeProfit1, takeProfit2: v.exitLevels.takeProfit2, stopLoss: v.exitLevels.stopLoss } : null,
    distance: Math.min(toAvoid, toBuy),
    nearestLine: toAvoid <= toBuy ? p.verdict.avoidMax : p.verdict.buyMin,
    missing: v.missingData.length,
    confidence: v.confidence,
    lenses: LENS_KEYS.map((lens) => {
      const iv = a.investorVerdicts[lens];
      return {
        lens,
        passed: iv.checks.filter((ch) => ch.passed).length,
        total: iv.checks.length,
        buyBelow: iv.buyBelow ?? null,
        recommendation: iv.recommendation,
      };
    }),
  };
}

/** The rules each step quotes: all from the engine params and the default user rules */
export function explainedRules(p: EngineParams = DEFAULT_ENGINE_PARAMS) {
  return {
    weights: SCORE_KEYS.map((key) => ({ key, weight: p.weights[key] })),
    gates: p.verdict.gates,
    minRewardToRisk: p.verdict.minRewardToRisk,
    stopLossPct: p.verdict.stopLossPct,
    stopBasis: p.verdict.stopBasis,
    exitPlan: p.verdict.exitPlan,
    fairValueFactor: p.suggestedBuy.fairValueFactor,
    regimeBonus: p.regime.mosBonus,
    uncertaintyBonus: p.marginOfSafety.uncertaintyBonus,
    maxLossYears: p.durability.maxLossYears,
    correctionTolerance: AGREE_WITHIN,
    lines: { avoid: p.verdict.avoidMax, buy: p.verdict.buyMin },
    confidence: { ...p.confidence, warningPenalty: p.dataWarnings.confidencePenalty },
    lenses: { strongFitShare: p.lenses.strongFitShare, weakFitShare: p.lenses.weakFitShare },
    userRules: {
      stopLossPct: DEFAULT_USER_RULES.stopLossPct,
      trailingStopPct: DEFAULT_USER_RULES.trailingStopPct,
      riskPerTradePct: DEFAULT_USER_RULES.riskPerTradePct,
      maxStockPct: DEFAULT_USER_RULES.maxStockPct,
      maxSectorPct: DEFAULT_USER_RULES.maxSectorPct,
      takeProfit: DEFAULT_USER_RULES.takeProfit,
      /** "Your size" is worked out on the stop plus a buffer when the stop is checked weekly (CALCULATIONS §11.2) */
      sizingStopPct: DEFAULT_USER_RULES.stopLossPct + (p.verdict.stopBasis === 'weekly' ? p.verdict.weeklyStopSizingBuffer : 0),
    },
  };
}

export type ExplainedRules = ReturnType<typeof explainedRules>;
