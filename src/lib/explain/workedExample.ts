import type { StockAnalysis } from '@/lib/analysis/analyzeStock';
import type { CorrectedField } from '@/lib/edinet/apply';
import { AGREE_WITHIN } from '@/lib/edinet/sync';
import { DEFAULT_USER_RULES } from '@/lib/portfolio/dailyCheck';
import { NIKKEI_UNIVERSE } from '@/lib/screener/nikkeiUniverse';
import { DEFAULT_ENGINE_PARAMS, type EngineParams } from '@/lib/scoring/params';
import type { VerdictRecommendation } from '@/types';

/**
 * The worked example on How it works (#26): one saved check (data/demo/,
 * CALCULATIONS §1.2) laid out step by step. Every number comes from the saved
 * verdict; every rule, weight and threshold from the engine params. Nothing
 * is decided here: the gate results are the engine's own tests (CALCULATIONS
 * §6.4) read back from the verdict, and `gatesMatchVerdict` checks they agree.
 */

export type GateKey = 'quality' | 'valuation' | 'fairValue' | 'rewardToRisk' | 'buyBelow' | 'dataWarnings' | 'durability';

export interface GateResult {
  key: GateKey;
  passed: boolean;
}

export type ScoreKey = keyof EngineParams['weights'];

export interface WorkedExample {
  ticker: string;
  name: string;
  currency: string;
  /** Decision price: the last finished close (CALCULATIONS §1.1) */
  price: number;
  closeDate: string | null;

  /** Step 1: the first figure replaced by the official annual report, if any */
  correction: { field: CorrectedField; source: 'EDINET' | 'SEC'; periodEnd: string; yahoo: number | null; filing: number } | null;

  /** Step 2 */
  scores: { key: ScoreKey; weight: number; score: number }[];
  overall: number;

  /** Step 3 */
  recommendation: VerdictRecommendation;
  quality: number;
  valuationScore: number;
  fairValue: number | null;
  rewardToRisk: number | null;
  buyBelow: number | null;
  warnings: number;
  /** Loss years / years judged in the 5-year record; null when not judged */
  lossYears: number | null;
  judgedYears: number | null;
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
  const price = a.decisionPrice.price;
  const fair = v.fairValue;
  const g = p.verdict.gates;
  const warnings = v.dataWarnings?.length ?? 0;
  // Older saved verdicts may lack these; the engine always sets them today
  const quality = v.quality ?? Math.round(((v.scores.financials + v.scores.health) / 2) * 10) / 10;
  const rewardToRisk = v.rewardToRisk ?? null;
  const buyBelow = fair !== null ? v.suggestedBuyPrice ?? null : null;
  const durability = a.durability ?? null;

  const gates: GateResult[] = [
    { key: 'quality', passed: quality >= g.qualityMin },
    { key: 'valuation', passed: v.scores.valuation >= g.valueBuyMin },
    { key: 'fairValue', passed: fair !== null },
    { key: 'rewardToRisk', passed: rewardToRisk !== null && rewardToRisk >= p.verdict.minRewardToRisk },
    { key: 'buyBelow', passed: buyBelow !== null && price <= buyBelow },
    { key: 'dataWarnings', passed: warnings === 0 },
    { key: 'durability', passed: durability === null || durability.passes },
  ];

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
    price,
    closeDate: a.decisionPrice.date,
    correction: c ? { field: c.field, source: c.source, periodEnd: c.periodEnd, yahoo: c.yahoo, filing: c.filing } : null,
    scores: SCORE_KEYS.map((key) => ({ key, weight: p.weights[key], score: v.scores[key] })),
    overall,
    recommendation: v.recommendation,
    quality,
    valuationScore: v.scores.valuation,
    fairValue: fair,
    rewardToRisk,
    buyBelow,
    warnings,
    lossYears: durability ? durability.lossYears : null,
    judgedYears: durability ? durability.judgedYears : null,
    gates,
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

/**
 * BUY exactly when every gate passes, AVOID only for a weak business
 * (CALCULATIONS §6.4). With the split model off, a saved verdict that breaks
 * this means the page would explain something the engine didn't do.
 */
export function gatesMatchVerdict(w: WorkedExample, p: EngineParams = DEFAULT_ENGINE_PARAMS): boolean {
  const allPass = w.gates.every((gt) => gt.passed);
  if (w.recommendation === 'BUY') {return allPass;}
  if (w.recommendation === 'AVOID') {return !allPass;}
  return !allPass && w.quality >= p.verdict.gates.weakQualityMax;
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
