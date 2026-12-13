import { DEFAULT_ENGINE_PARAMS, type EngineParams } from '@/lib/scoring/params';
import type { StockVerdictResponse } from '@/types';

/**
 * The BUY checks of CALCULATIONS §6.4, read back from a finished verdict.
 * The engine doesn't return a result per check, so each one is its own test
 * on the verdict's numbers and the engine params. Display only; client-safe
 * (params and types only), used by the stock check's How it works tab and
 * the How it works page.
 */

export type GateKey = 'quality' | 'valuation' | 'fairValue' | 'rewardToRisk' | 'buyBelow' | 'dataWarnings' | 'durability';

export interface GateResult {
  key: GateKey;
  passed: boolean;
}

/** The numbers each check looks at */
export interface BuyCheckFacts {
  price: number;
  fairValue: number | null;
  quality: number;
  valuationScore: number;
  rewardToRisk: number | null;
  buyBelow: number | null;
  warnings: number;
  /** Loss years / years judged in the 5-year record; null when not judged */
  lossYears: number | null;
  judgedYears: number | null;
  /** Five-year record passes; null when not judged (counts as passed) */
  durabilityPasses: boolean | null;
}

export function buyCheckFacts(a: Pick<StockVerdictResponse, 'verdict' | 'decisionPrice' | 'durability'>): BuyCheckFacts {
  const v = a.verdict;
  const fair = v.fairValue;
  const durability = a.durability ?? null;
  return {
    price: a.decisionPrice.price,
    fairValue: fair,
    // Older saved verdicts may lack these; the engine always sets them today
    quality: v.quality ?? Math.round(((v.scores.financials + v.scores.health) / 2) * 10) / 10,
    valuationScore: v.scores.valuation,
    rewardToRisk: v.rewardToRisk ?? null,
    buyBelow: fair !== null ? v.suggestedBuyPrice ?? null : null,
    warnings: v.dataWarnings?.length ?? 0,
    lossYears: durability ? durability.lossYears : null,
    judgedYears: durability ? durability.judgedYears : null,
    durabilityPasses: durability ? durability.passes : null,
  };
}

export function buyChecks(f: BuyCheckFacts, p: EngineParams = DEFAULT_ENGINE_PARAMS): GateResult[] {
  const g = p.verdict.gates;
  return [
    { key: 'quality', passed: f.quality >= g.qualityMin },
    { key: 'valuation', passed: f.valuationScore >= g.valueBuyMin },
    { key: 'fairValue', passed: f.fairValue !== null },
    { key: 'rewardToRisk', passed: f.rewardToRisk !== null && f.rewardToRisk >= p.verdict.minRewardToRisk },
    { key: 'buyBelow', passed: f.buyBelow !== null && f.price <= f.buyBelow },
    { key: 'dataWarnings', passed: f.warnings === 0 },
    { key: 'durability', passed: f.durabilityPasses !== false },
  ];
}

/**
 * BUY exactly when every check passes, AVOID only for a weak business
 * (CALCULATIONS §6.4). With the split model off, a verdict that breaks this
 * means the checks shown would explain something the engine didn't do.
 */
export function gatesMatchVerdict(
  v: { recommendation: StockVerdictResponse['verdict']['recommendation']; quality: number; gates: GateResult[] },
  p: EngineParams = DEFAULT_ENGINE_PARAMS
): boolean {
  const allPass = v.gates.every((gt) => gt.passed);
  if (v.recommendation === 'BUY') {return allPass;}
  if (v.recommendation === 'AVOID') {return !allPass;}
  return !allPass && v.quality >= p.verdict.gates.weakQualityMax;
}
