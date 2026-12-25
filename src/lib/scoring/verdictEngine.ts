import type {
  DataWarning,
  ExitLevels,
  FinancialMetrics,
  BalanceSheet,
  Verdict,
  VerdictCap,
  VerdictRecommendation,
  VerdictScore,
} from '@/types';
import type { IndustryBenchmarks } from '@/lib/benchmarks/industries';
import type { TechnicalIndicators } from '@/types/technicals';
import type { GateResult } from '@/types/japanFilter';
import type { MacroRegime } from './macroRegime';
import { isFalling } from './trend';
import { classifyLynchCategory } from '@/lib/classifiers/lynchCategory';
import { dcfFairValue } from '@/lib/formulas/valuation';
import type { EngineParams } from './params';
import { DEFAULT_ENGINE_PARAMS } from './params';

export interface VerdictEngineParams {
  financials: FinancialMetrics;
  balanceSheet: BalanceSheet;
  price: number;
  industryBenchmarks: IndustryBenchmarks;
  sector?: string;
  macroScore?: number;          // 0–10, defaults to 5 (neutral) when not provided
  newsScore?: number;           // 0–10, defaults to 5 (neutral) when not provided
  technicalIndicators?: TechnicalIndicators | null; // RSI + SMA signals from price history
  /**
   * Fair value per share from estimateFairValue (DCF, earnings DCF or P/B–ROE).
   * When provided, the margin of safety is incorporated into the valuation score.
   * null means "no reliable fair value": nothing is shown and no fallback runs.
   * undefined (not given) lets the simple FCF fallback below estimate one.
   */
  dcfFairValuePerShare?: number | null;
  /**
   * Shares outstanding for the fallback DCF (used when dcfFairValuePerShare
   * is missing). Defaults to 1, which yields a whole-company value.
   */
  sharesOutstanding?: number;
  /**
   * True when financial statements and price use different currencies (ADRs).
   * Skips the fallback DCF, whose per-share value would be wrong.
   */
  currencyMismatch?: boolean;
  /**
   * Extra margin of safety (decimal, e.g. 0.05) the market regime requires.
   * It is subtracted from the DCF margin of safety before scoring and lowers
   * the suggested entry price by the same amount.
   */
  requiredMosBonus?: number;
  /**
   * True when the profit doesn't come from operations (see
   * hasNonOperatingEarnings): P/E and PEG are skipped, since they are built
   * on those earnings, and the missing fair value is explained.
   */
  nonOperatingEarnings?: boolean;
  /** True when the fair value is estimated from earnings or was capped: a BUY needs an extra discount (P14) */
  uncertainValue?: boolean;
  /** True when the DCF growth rests on inputs cut to the clip's maximum (growthEstimate): also less certain */
  growthCapped?: boolean;
  /**
   * Banks, insurers and other financials (isFinancialCompany): Health uses
   * capital strength (`equityToAssets`) instead of current ratio and
   * debt/equity, which don't fit a business built on deposits.
   */
  financialCompany?: boolean;
  /** Shareholder equity ÷ total assets (decimal), used for financials' Health */
  equityToAssets?: number | null;
  /**
   * Why the group's debt includes a bank or card arm (`financialArmOf`), or
   * null: split model only, a debt hard fail is then at most WAIT, not AVOID
   */
  financialArm?: string | null;
  /** Market regime (`macroRegime`): split model only, risk-off raises the Quality a BUY needs (gate 4) */
  marketRegime?: MacroRegime | null;
  /** Growth the price implies (reverse DCF, decimal) and the model's own starting growth */
  impliedGrowth?: number | null;
  modelGrowth?: number | null;
  /** Extra reasons from outside the engine (e.g. AI-researched company events), shown as given */
  extraReasons?: { bullish: string[]; bearish: string[] };
  /** Bear-case fair value per share (estimateFairValue().bear); the downside for the reward-to-risk check */
  bearFairValuePerShare?: number | null;
  /** Figures that look wrong (findDataWarnings): any of them turns a BUY into WAIT and lowers confidence */
  dataWarnings?: DataWarning[];
  /**
   * Five-year record from the annual report (Tokyo stocks with a saved filing,
   * CALCULATIONS §2.3.2). `passes: false` (net losses in 2 or more of the
   * years) keeps the verdict at WAIT at best. Null: not judged (neutral).
   */
  durability?: { passes: boolean; lossYears: number; judgedYears: number; medianRoe?: number | null } | null;
  /**
   * Japan 6-gate filter (runJapanFilter), used by gates 1 and 1b of the split
   * model (`split.enabled`, CALCULATIONS §6.8). Ignored otherwise.
   */
  japanGates?: Pick<GateResult, 'gate' | 'status' | 'name'>[] | null;
  /** Weights and thresholds; defaults to DEFAULT_ENGINE_PARAMS (override for backtests). */
  engineParams?: EngineParams;
}

/**
 * Expectations 0–10 (ENGINE_SPEC §2.2; CALCULATIONS §6.8): how much good news
 * the price already assumes. 5 = neutral; high = priced in, a risk for new
 * buying (not "bullish"). Missing inputs leave it unchanged.
 */
export function expectationsScore(
  input: {
    impliedGrowth: number | null;
    modelGrowth: number | null;
    technicalIndicators: TechnicalIndicators | null | undefined;
    price: number;
  },
  p: EngineParams = DEFAULT_ENGINE_PARAMS
): number {
  const e = p.split.expectations;
  let score = 5;
  const { impliedGrowth, modelGrowth, technicalIndicators: t, price } = input;
  if (impliedGrowth !== null && modelGrowth !== null) {
    // Positive: the market expects more growth than the model
    const gap = impliedGrowth - modelGrowth;
    if (gap >= e.gapBig) {score += e.bigPoints;}
    else if (gap >= e.gapSmall) {score += e.smallPoints;}
    else if (gap <= -e.gapBig) {score -= e.bigDown;}
    else if (gap <= -e.gapSmall) {score -= e.smallDown;}
  }
  if (t) {
    if (t.rsiSignal === 'overbought') {score += e.rsiPoints;}
    else if (t.rsiSignal === 'oversold') {score -= e.rsiPoints;}
    const pos = t.fiftyTwoWeekPosition;
    if (pos !== null) {
      if (pos > e.highPos) {score += e.rangePoints;}
      else if (pos < e.lowPos) {score -= e.rangePoints;}
    }
    if (t.sma200 !== null && t.sma200 > 0 && price > 0) {
      const vs = price / t.sma200 - 1;
      if (vs > e.overSma200) {score += e.overPoints;}
      else if (vs < -e.underSma200) {score -= e.underPoints;}
    }
  }
  return Math.round(Math.max(0, Math.min(10, score)) * 10) / 10;
}

/** A number that isn't finite (NaN, ±∞) is missing, not a value */
function finiteOrNull(v: number | null | undefined): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/** A copy with every number field that isn't finite set to null */
function withFiniteFields<T extends object>(obj: T): T {
  const out = { ...obj } as Record<string, unknown>;
  for (const [key, v] of Object.entries(out)) {
    if (typeof v === 'number' && !Number.isFinite(v)) {out[key] = null;}
  }
  return out as T;
}

/**
 * The inputs with every number that isn't finite (NaN, ±∞) made missing
 * (CALCULATIONS §6.4b): one bad division upstream then counts as missing data,
 * neutral and listed, instead of slipping past a gate. Inputs with a default
 * (macro and news scores, shares, the regime's extra discount) fall back to
 * it; the price has no missing value, so a broken one becomes 0, which no BUY passes.
 */
function finiteInputs(params: VerdictEngineParams): VerdictEngineParams {
  const orDefault = (v: number | undefined) => finiteOrNull(v) ?? undefined;
  return {
    ...params,
    financials: withFiniteFields(params.financials),
    price: Number.isFinite(params.price) ? params.price : 0,
    macroScore: orDefault(params.macroScore),
    newsScore: orDefault(params.newsScore),
    technicalIndicators: params.technicalIndicators ? withFiniteFields(params.technicalIndicators) : params.technicalIndicators,
    // Not given (undefined) lets the fallback run; given but broken is "no reliable fair value"
    dcfFairValuePerShare: params.dcfFairValuePerShare === undefined ? undefined : finiteOrNull(params.dcfFairValuePerShare),
    sharesOutstanding: orDefault(params.sharesOutstanding),
    requiredMosBonus: orDefault(params.requiredMosBonus),
    equityToAssets: finiteOrNull(params.equityToAssets),
    impliedGrowth: finiteOrNull(params.impliedGrowth),
    modelGrowth: finiteOrNull(params.modelGrowth),
    bearFairValuePerShare: finiteOrNull(params.bearFairValuePerShare),
    durability: params.durability ? { ...params.durability, medianRoe: finiteOrNull(params.durability.medianRoe) } : params.durability,
  };
}

/**
 * GARP-aligned weighted scoring (Mode 1 — Value Hunter):
 * - Valuation:  35%  ← highest priority for value investors
 * - Financials: 20%  ← quality check
 * - Health:     20%  ← survival check
 * - Technical:  12%  ← real RSI/SMA when available, beta-proxy fallback
 * - Macro:       7%
 * - News:        6%
 *
 * Score > 7 = BUY, 4–7 = WAIT, < 4 = AVOID (thresholds and weights in params.ts)
 *
 * Key fix: when dcfFairValuePerShare is provided, the margin of safety
 * is incorporated directly into the valuation score. A stock trading
 * 50%+ below its DCF fair value receives a major valuation boost.
 */
export function generateVerdict(input: VerdictEngineParams): Verdict {
  const params = finiteInputs(input);
  const {
    financials,
    price,
    industryBenchmarks,
    sector = '',
    macroScore: macroScoreInput,
    newsScore: newsScoreInput,
    technicalIndicators,
    dcfFairValuePerShare,
    sharesOutstanding = 1,
    currencyMismatch = false,
    requiredMosBonus = 0,
    nonOperatingEarnings = false,
    uncertainValue = false,
    growthCapped = false,
    bearFairValuePerShare = null,
    financialCompany = false,
    financialArm = null,
    marketRegime = null,
    impliedGrowth = null,
    modelGrowth = null,
    extraReasons,
    equityToAssets = null,
    dataWarnings = [],
    durability = null,
    japanGates = null,
    engineParams: p = DEFAULT_ENGINE_PARAMS,
  } = params;
  const splitOn = p.split.enabled;

  // Core inputs whose absence makes the verdict less certain.
  // P/E is absent by definition for loss-makers, so only count it when EPS > 0.
  const coreInputs: Array<[string, number | null]> = [
    ['ROE', financials.roe],
    ['net margin', financials.netProfitMargin],
    ['operating margin', financials.operatingMargin],
    ...(financialCompany ? [] : ([['free cash flow', financials.freeCashFlow]] as Array<[string, number | null]>)),
    // Current ratio and D/E don't apply to financials; their capital ratio does
    ...(financialCompany
      ? ([['equity/assets', equityToAssets]] as Array<[string, number | null]>)
      : ([
          ['current ratio', financials.currentRatio],
          ['debt/equity', financials.debtToEquity],
        ] as Array<[string, number | null]>)),
    ['revenue growth', financials.revenueGrowth],
    ['EPS growth', financials.epsGrowth],
  ];
  if (financials.eps === null || financials.eps > 0) {coreInputs.push(['P/E', financials.peRatio]);}
  const missingData = coreInputs.filter(([, v]) => v === null).map(([name]) => name);

  // Discount a BUY needs on top of the base steps: the market regime's bonus,
  // plus more when the fair value itself is shaky (P14)
  // The market disagrees when the growth the price implies is far from the model's
  const expectationGap =
    impliedGrowth !== null && modelGrowth !== null ? modelGrowth - impliedGrowth : null;
  const marketMorePessimistic = expectationGap !== null && expectationGap >= p.expectations.gapPts;
  const marketMoreOptimistic = expectationGap !== null && expectationGap <= -p.expectations.gapPts;
  const valueUncertain =
    uncertainValue || growthCapped || marketMorePessimistic || missingData.length >= p.marginOfSafety.uncertainMissingInputs;
  const mosBonus = requiredMosBonus + (valueUncertain ? p.marginOfSafety.uncertaintyBonus : 0);

  // Missing fields (null) leave a score unchanged instead of counting as zero:
  // "no data" is not the same as "bad data". They lower confidence instead.

  // --- Financials Score (0-10) ---
  let financialsScore = 5; // start neutral
  const roe = financials.roe;
  const npm = financials.netProfitMargin;
  // ROE and net margin are built on net income: skip them when it's one-off gains
  const earningsReliable = !nonOperatingEarnings;
  const opMargin = financials.operatingMargin;
  // A bank's cash flow swings with deposits and lending: not a quality signal
  const fcf = financialCompany ? null : financials.freeCashFlow;

  if (roe !== null && earningsReliable) {
    if (roe > industryBenchmarks.roe.good) {financialsScore += 1.5;}
    else if (roe > industryBenchmarks.roe.average) {financialsScore += 0.5;}
    else if (roe < industryBenchmarks.roe.poor) {financialsScore -= 2;}
  }

  if (npm !== null && earningsReliable) {
    if (npm > industryBenchmarks.operatingMargin.good) {financialsScore += 1;}
    else if (npm < industryBenchmarks.operatingMargin.poor) {financialsScore -= 1.5;}
  }

  if (opMargin !== null && opMargin > industryBenchmarks.operatingMargin.good) {financialsScore += 0.5;}

  if (fcf !== null) {
    if (fcf > 0) {financialsScore += 1;}
    else {financialsScore -= 1.5;}
  }

  financialsScore = Math.max(0, Math.min(10, financialsScore));

  // --- Valuation Score (0-10) ---
  let valuationScore = 5;
  // P/E and PEG rest on earnings; when those are one-off gains they say nothing
  const pe = nonOperatingEarnings ? Infinity : financials.peRatio ?? Infinity;
  const ps = financials.psRatio ?? Infinity;
  const peg = nonOperatingEarnings ? Infinity : financials.pegRatio ?? Infinity;

  if (pe !== Infinity && pe < industryBenchmarks.pe.cheap) {valuationScore += 2;}
  else if (pe !== Infinity && pe < industryBenchmarks.pe.fair) {valuationScore += 0.5;}
  else if (pe !== Infinity && pe > industryBenchmarks.pe.expensive) {valuationScore -= 2;}

  if (ps !== Infinity && ps < industryBenchmarks.ps.cheap) {valuationScore += 1.5;}
  else if (ps !== Infinity && ps > industryBenchmarks.ps.expensive) {valuationScore -= 1.5;}

  if (peg !== Infinity && peg < 1) {valuationScore += 1.5;}
  else if (peg !== Infinity && peg > 2) {valuationScore -= 1;}

  // --- DCF Margin of Safety (most important valuation signal) ---
  // If a real per-share fair value is available, incorporate the MoS.
  // This is the primary driver for catching stocks trading far below intrinsic value.
  let mosPercent: number | null = null;
  if (dcfFairValuePerShare !== null && dcfFairValuePerShare !== undefined && dcfFairValuePerShare > 0 && price > 0) {
    mosPercent = (dcfFairValuePerShare - price) / dcfFairValuePerShare;
    // A cautious market asks for a bigger discount before the same points apply
    const mos = mosPercent - mosBonus;
    const step =
      p.marginOfSafety.above.find((s) => mos > s.mos) ??
      p.marginOfSafety.below.find((s) => mos < s.mos);
    if (step) {valuationScore += step.points;}
  }

  valuationScore = Math.max(0, Math.min(10, valuationScore));

  // --- Health Score (0-10) ---
  let healthScore = 5;
  // Financials: current ratio and D/E are skipped (null / Infinity) and
  // replaced by capital strength below
  const cr = financialCompany ? null : financials.currentRatio;
  const de = financialCompany ? Infinity : financials.debtToEquity ?? Infinity;

  if (financialCompany && equityToAssets !== null) {
    const b = p.health.bankEquityToAssets;
    if (equityToAssets >= b.strong) {healthScore += 2;}
    else if (equityToAssets >= b.adequate) {healthScore += 1;}
    else if (equityToAssets < b.weak) {healthScore -= 2;}
  }

  if (cr !== null) {
    if (cr > 2) {healthScore += 1.5;}
    else if (cr > 1) {healthScore += 0.5;}
    else {healthScore -= 2;}
  }

  if (de !== Infinity && de < industryBenchmarks.debtToEquity.low) {healthScore += 2;}
  else if (de !== Infinity && de < industryBenchmarks.debtToEquity.moderate) {healthScore += 0.5;}
  else if (de !== Infinity && de > industryBenchmarks.debtToEquity.high) {healthScore -= 2;}

  healthScore = Math.max(0, Math.min(10, healthScore));

  // --- Technical Score (0-10) ---
  // Uses real RSI/SMA data when available; falls back to fundamental proxies.
  const epsGrowth = financials.epsGrowth;
  const revenueGrowth = financials.revenueGrowth;
  let technicalScore = 5;

  if (technicalIndicators) {
    // RSI signal
    if (technicalIndicators.rsiSignal === 'oversold')      {technicalScore += 2;}    // potential bounce
    else if (technicalIndicators.rsiSignal === 'overbought') {technicalScore -= 1.5;} // extended, risk of pullback

    // Trend: price vs SMA200 (primary trend direction)
    if (technicalIndicators.trendVsSma200 === 'above')      {technicalScore += 1.5;}  // uptrend confirmed
    else if (technicalIndicators.trendVsSma200 === 'below') {technicalScore -= 1.5;}  // downtrend

    // Trend: price vs SMA50 (near-term momentum)
    if (technicalIndicators.trendVsSma50 === 'above')       {technicalScore += 1;}    // near-term bullish
    else if (technicalIndicators.trendVsSma50 === 'below')  {technicalScore -= 0.5;}

    // 52-week position
    const pos = technicalIndicators.fiftyTwoWeekPosition;
    if (pos !== null) {
      if (pos < 20)  {technicalScore += 1;}   // near 52wk low — potential value entry
      else if (pos > 90) {technicalScore -= 1;} // near 52wk high — limited upside
    }
  } else {
    // Fallback: fundamental proxies when no price history is available
    const beta = financials.beta ?? 1;
    if (beta > 0 && beta < 1.2) {technicalScore += 1;}
    else if (beta > 2)           {technicalScore -= 1.5;}

    if (epsGrowth !== null) {
      if (epsGrowth > 15)      {technicalScore += 2;}
      else if (epsGrowth > 5)  {technicalScore += 0.5;}
      else if (epsGrowth < 0)  {technicalScore -= 2;}
    }

    if (revenueGrowth !== null) {
      if (revenueGrowth > 10)  {technicalScore += 1;}
      else if (revenueGrowth < 0) {technicalScore -= 1;}
    }
  }

  technicalScore = Math.max(0, Math.min(10, technicalScore));

  // --- Macro / News Scores (0-10) ---
  const macroScore = macroScoreInput ?? 5;
  const newsScore = newsScoreInput ?? 5;

  // --- Weighted Overall Score ---
  // GARP Mode 1 (Value Hunter): valuation is the highest priority (weights in params.ts)
  const w = p.weights;
  const quality = Math.round(((financialsScore + healthScore) / 2) * 10) / 10;
  // Split model (step 7): Expectations replaces the technical score's role,
  // macro and news are no longer averaged in (macro acts through the regime
  // discount only), and the overall is a display number, not the decision
  const expectations = splitOn
    ? expectationsScore({ impliedGrowth, modelGrowth, technicalIndicators, price }, p)
    : null;
  const sw = p.split.weights;
  const overall =
    expectations !== null
      ? quality * sw.quality + valuationScore * sw.value + (10 - expectations) * sw.expectations
      : financialsScore * w.financials +
        valuationScore  * w.valuation +
        healthScore     * w.health +
        technicalScore  * w.technical +
        macroScore      * w.macro +
        newsScore       * w.news;

  const scores: VerdictScore = {
    overall: Math.round(overall * 10) / 10,
    financials: Math.round(financialsScore * 10) / 10,
    valuation: Math.round(valuationScore * 10) / 10,
    health: Math.round(healthScore * 10) / 10,
    technical: Math.round(technicalScore * 10) / 10,
    macro: macroScore,
    news: newsScore,
  };

  if (currencyMismatch) {missingData.push('fair value (financials in a different currency)');}
  if (nonOperatingEarnings) {missingData.push('fair value (profit not from operations)');}

  // Fallback fair value via simple DCF (display only, when no advanced DCF is given)
  const f = p.fallbackDcf;
  let fairValue: number | null = null;
  if (!currencyMismatch && fcf !== null && fcf > 0) {
    fairValue = dcfFairValue({
      freeCashFlow: fcf,
      growthRate: Math.min(
        Math.max((financials.epsGrowth ?? f.defaultEpsGrowthPct) / 100, f.minGrowth),
        f.maxGrowth
      ),
      discountRate: f.discountRate,
      terminalGrowthRate: f.terminalGrowth,
      sharesOutstanding: sharesOutstanding > 0 ? sharesOutstanding : 1,
      projectionYears: f.projectionYears,
    });
  }

  // A given fair value wins, including null ("no reliable fair value"):
  // the simple fallback above only serves callers that don't estimate one.
  const displayFairValue = dcfFairValuePerShare !== undefined ? dcfFairValuePerShare : fairValue;

  // Too good to be true (step 5v): a fair value more than 2× the price is far
  // more often a data or model error than a real bargain (JAL +400%, Kioxia
  // +142%), so it is treated as a data warning: no BUY until checked
  // Every BUY check below is written "passes only if", so a value that can't
  // be compared (NaN) fails it instead of passing (CALCULATIONS §6.4b)
  const allWarnings: DataWarning[] =
    displayFairValue !== null && price > 0 && !(displayFairValue <= price * p.dataWarnings.maxFairValueToPrice)
      ? [...dataWarnings, { code: 'too-good', ours: displayFairValue, yahoo: price }]
      : dataWarnings;

  // Confidence: how far from the thresholds we are (50-95%),
  // minus a penalty per missing core input (floor 20%).
  const c = p.confidence;
  const distanceFromWait = Math.abs(overall - p.verdict.avoidMax);
  const distanceFromBuy = Math.abs(overall - p.verdict.buyMin);
  const minDistance = Math.min(distanceFromWait, distanceFromBuy);
  const distanceConfidence = Math.min(c.base + minDistance * c.perScorePoint, c.max);
  // Gate 0 (split model): too little data to judge. FCF is not used for
  // financials, and current ratio and D/E don't apply to them either
  const gate0Inputs: Array<[string, number | null]> = [
    ['ROE', financials.roe],
    ['revenue growth', financials.revenueGrowth],
    ...(financials.eps === null || financials.eps > 0 ? ([['P/E', financials.peRatio]] as Array<[string, number | null]>) : []),
    ...(financialCompany
      ? []
      : ([
          ['debt/equity', financials.debtToEquity],
          ['current ratio', financials.currentRatio],
        ] as Array<[string, number | null]>)),
  ];
  const gate0Missing = gate0Inputs.filter(([, v]) => v === null).map(([n]) => n);
  const gate0FcfMissing = !financialCompany && financials.freeCashFlow === null;
  // Gate 5 (step 8, split model only): the price already assumes good news → at most WAIT
  const failsExpectations = expectations !== null && !(expectations < p.split.expectationsCap);
  const failsDataGate = splitOn && (gate0FcfMissing || gate0Missing.length >= p.split.dataMaxMissing);
  const rawConfidence = Math.round(
    Math.max(
      c.floor,
      distanceConfidence - missingData.length * c.missingInputPenalty - allWarnings.length * p.dataWarnings.confidencePenalty
    )
  );
  const confidence = failsDataGate ? Math.min(rawConfidence, p.split.dataConfidenceCap) : rawConfidence;


  // Reward-to-risk (P13): upside to fair value vs the downside, which is the
  // larger of the drop to the bear value and the stop-loss (you risk at least
  // your stop, even when the bear value is just under or above the price)
  let rewardToRisk: number | null = null;
  if (displayFairValue !== null && price > 0) {
    const stopPrice = price * (1 - p.verdict.stopLossPct);
    const downsideTo = bearFairValuePerShare !== null ? Math.min(bearFairValuePerShare, stopPrice) : stopPrice;
    rewardToRisk = Math.round(((displayFairValue - price) / (price - downsideTo)) * 10) / 10;
  }
  const failsRewardToRisk = rewardToRisk !== null && !(rewardToRisk >= p.verdict.minRewardToRisk);

  // Verdict by gates, not by the average (owner, 2026-11-23; ENGINE_SPEC §3).
  // The average squeezes scores toward 5, and a cheap stock usually has a
  // falling trend, so BUY was practically unreachable. Now: a weak business is
  // AVOID; BUY needs a sound business, a good price, a fair value and 2 : 1.
  // The trend no longer blocks a BUY; a falling price adds a warning instead.
  const g = p.verdict.gates;
  const qualityOk = quality >= g.qualityMin;
  // Gate 4 (step 8, split model only): in a risk-off market only a strong business is a BUY
  const failsRiskOff = splitOn && marketRegime === 'risk-off' && !(quality >= p.split.riskOffQualityMin);
  const priceOk = scores.valuation >= g.valueBuyMin;
  // AVOID is for a weak business only (owner, 2026-11-23; §8.2): a sound
  // business at a high price is WAIT, however low the average gets
  // The price must also be at or under the card's Buy Below (owner, 2026-12-09,
  // step 5ac): the score steps alone let NEC be BUY 29% under fair value while
  // its Buy Below (fair value × 0.60) was well under the price
  const entryFactor = p.suggestedBuy.fairValueFactor - mosBonus;
  const aboveBuyBelow = displayFairValue !== null && !(price <= displayFairValue * entryFactor);
  // Survival first (since 2026-12-10, ENGINE_SPEC §10.5 item 4): a company
  // that lost money in 2 or more of the last 5 years is not a BUY, however cheap
  const failsDurability = durability !== null && !durability.passes;
  // A BUY also needs a real price: 0 or below (or a broken one, made 0 above) never passes
  const passesBuyGates =
    price > 0 && qualityOk && priceOk && displayFairValue !== null && !failsRewardToRisk && !aboveBuyBelow && !failsDurability;
  // A figure that looks wrong blocks a BUY until it is confirmed (step 5u)
  const blockedByData = passesBuyGates && allWarnings.length > 0;
  // Split model gates 0, 1 and 1b (ENGINE_SPEC §3; CALCULATIONS §6.8)
  const caps: VerdictCap[] = [];
  const hardFailed = (nums: number[]) =>
    (japanGates ?? []).filter((jg) => nums.includes(jg.gate) && jg.status === 'HARD_FAIL');
  // Gate 1 is for lasting weakness only (owner, 2026-12-10): debt far over
  // the sector ceiling, or ROE under 3% that the five-year record confirms
  // (median ROE from the annual reports under `split.lowRoeMedian`). A one-year
  // ROE, falling revenue or no dividend is not proof of a weak business: at most WAIT
  const lowRoeConfirmed =
    durability?.medianRoe != null && durability.medianRoe < p.split.lowRoeMedian;
  // A debt figure swollen by a consolidated bank or card arm is not proof of
  // a weak business either (Aeon, 2026-12-25): its gate 3 fail stays a WAIT
  const japanBusinessFails = splitOn
    ? hardFailed([3, 4]).filter((jg) => (jg.gate === 3 && financialArm === null) || (jg.gate === 4 && lowRoeConfirmed))
    : [];
  const japanPriceFails = splitOn
    ? hardFailed([1, 2, 3, 4, 5, 6]).filter((jg) => !japanBusinessFails.includes(jg))
    : [];
  const cashBurnWithDebt =
    splitOn && financialArm === null && fcf !== null && fcf < 0 && de !== Infinity && de > industryBenchmarks.debtToEquity.high;
  if (failsDataGate) {
    caps.push({
      gate: '0',
      to: 'WAIT',
      reason: `Not enough data to judge (missing: ${[...(gate0FcfMissing ? ['free cash flow'] : []), ...gate0Missing].join(', ')})`,
    });
  }
  for (const jg of japanBusinessFails) {
    caps.push({
      gate: '1',
      to: 'AVOID',
      reason:
        jg.gate === 4
          ? `Japan gate 4 (${jg.name}) failed hard, and the five-year median ROE is ${((durability?.medianRoe ?? 0) * 100).toFixed(1)}%`
          : `Japan gate ${jg.gate} (${jg.name}) failed hard`,
    });
  }
  if (cashBurnWithDebt) {
    caps.push({ gate: '1', to: 'AVOID', reason: `Burning cash (negative free cash flow) with high debt/equity of ${de.toFixed(2)}` });
  }
  for (const jg of japanPriceFails) {
    caps.push({
      gate: '1b',
      to: 'WAIT',
      reason:
        jg.gate <= 2
          ? `Japan gate ${jg.gate} (${jg.name}) failed hard: the price can still fall`
          : jg.gate === 3 && financialArm !== null
            ? `Japan gate 3 (${jg.name}) failed hard, but the debt includes a financial arm: ${financialArm}`
            : `Japan gate ${jg.gate} (${jg.name}) failed hard this year`,
    });
  }
  if (splitOn) {
    if (quality < g.weakQualityMax) {caps.push({ gate: '2', to: 'AVOID', reason: `Weak business: quality ${quality.toFixed(1)} of 10` });}
    else if (!qualityOk) {caps.push({ gate: '2', to: 'WAIT', reason: `Business quality ${quality.toFixed(1)} is below ${g.qualityMin}` });}
    if (!priceOk) {caps.push({ gate: '3', to: 'WAIT', reason: `Value ${scores.valuation.toFixed(1)} is below ${g.valueBuyMin}` });}
    else if (displayFairValue === null) {caps.push({ gate: '3', to: 'WAIT', reason: 'No reliable fair value' });}
    else if (aboveBuyBelow) {caps.push({ gate: '3', to: 'WAIT', reason: 'Price is above Buy Below' });}
    if (failsRiskOff) {caps.push({ gate: '4', to: 'WAIT', reason: `Market in risk-off: a BUY needs quality ${p.split.riskOffQualityMin.toFixed(1)}, this is ${quality.toFixed(1)}` });}
    if (failsExpectations) {caps.push({ gate: '5', to: 'WAIT', reason: `Expectations ${expectations?.toFixed(1)} of 10: the price already assumes good news` });}
    if (failsRewardToRisk) {caps.push({ gate: '6', to: 'WAIT', reason: `Upside vs downside ${rewardToRisk?.toFixed(1)} : 1 is below ${p.verdict.minRewardToRisk} : 1` });}
    if (failsDurability) {caps.push({ gate: 'durability', to: 'WAIT', reason: `Lost money in ${durability.lossYears} of the last ${durability.judgedYears} years` });}
    if (allWarnings.length > 0) {caps.push({ gate: 'data', to: 'WAIT', reason: 'A figure looks wrong and needs checking' });}
  }
  const hardAvoid = japanBusinessFails.length > 0 || cashBurnWithDebt;
  const recommendation: VerdictRecommendation =
    quality < g.weakQualityMax || hardAvoid
      ? 'AVOID'
      : passesBuyGates && !blockedByData && !failsDataGate && !failsRiskOff && !failsExpectations && japanPriceFails.length === 0
        ? 'BUY'
        : 'WAIT';
  // Falling knife (5c step 3): price under both its 50- and 200-day averages.
  // Read from the trend itself, not the technical score, where an oversold
  // RSI (+2) could hide a steep fall. Display only: the verdict stays BUY.
  const fallingKnife = recommendation === 'BUY' && isFalling(technicalIndicators ?? null);
  const suggestedBuyPrice =
    displayFairValue !== null
      ? displayFairValue * entryFactor
      : price * p.suggestedBuy.noFairValuePriceFactor;

  // Exit plan as levels (step 5z option A): the plan already approved in
  // §10.4.2, shown as prices; the last part rides the user's trailing stop
  const xp = p.verdict.exitPlan;
  const exitLevels: ExitLevels | null =
    displayFairValue !== null && price > 0
      ? {
          takeProfit1: displayFairValue,
          takeProfit2: displayFairValue * (1 + xp.secondStepAbove),
          stopLoss: price * (1 - p.verdict.stopLossPct),
          firstShare: xp.firstShare,
          secondShareOfRest: xp.secondShareOfRest,
        }
      : null;

  // Reasons
  const bullish: string[] = [];
  const bearish: string[] = [];

  if (rewardToRisk !== null) {
    const min = p.verdict.minRewardToRisk;
    if (qualityOk && priceOk && failsRewardToRisk) {
      bearish.push(`Upside vs downside is ${rewardToRisk.toFixed(1)} : 1, below ${min} : 1 — WAIT instead of BUY`);
    } else if (rewardToRisk >= min) {
      bullish.push(`Upside vs downside is ${rewardToRisk.toFixed(1)} : 1`);
    }
  }
  if (qualityOk && priceOk && !failsRewardToRisk && aboveBuyBelow && displayFairValue !== null) {
    bearish.push(
      `Price is above the Buy Below of ${Math.round(displayFairValue * entryFactor).toLocaleString('en-US')} — WAIT instead of BUY`
    );
  }
  if (failsDurability) {
    bearish.push(
      `Lost money in ${durability.lossYears} of the last ${durability.judgedYears} years (annual reports)` +
        (qualityOk && priceOk && quality >= g.weakQualityMax ? ' — WAIT instead of BUY' : '')
    );
  } else if (durability !== null && durability.lossYears === 0) {
    bullish.push(`Profitable in each of the last ${durability.judgedYears} years (annual reports)`);
  }
  if (quality < g.weakQualityMax) {
    bearish.push(`Weak business: quality ${quality.toFixed(1)} of 10 (financials and health) — AVOID`);
  } else if (priceOk && !qualityOk) {
    bearish.push(`Good price, but business quality ${quality.toFixed(1)} is below ${g.qualityMin} — WAIT instead of BUY`);
  }
  if (impliedGrowth !== null && modelGrowth !== null) {
    const pct = (g: number) => `${g >= 0 ? '+' : ''}${(g * 100).toFixed(1)}%`;
    if (marketMorePessimistic) {
      bearish.push(
        `The price implies ${pct(impliedGrowth)} growth a year; the model assumes ${pct(modelGrowth)}. ` +
          "The market may know something the numbers don't show (patents, guidance, regulation)"
      );
    } else if (marketMoreOptimistic) {
      bearish.push(
        `The price already assumes ${pct(impliedGrowth)} growth a year (model: ${pct(modelGrowth)}): high expectations are priced in`
      );
    }
  }
  if (extraReasons) {
    bullish.push(...extraReasons.bullish);
    bearish.push(...extraReasons.bearish);
  }
  if (blockedByData) {
    bearish.push('Passes every BUY check, but the data check found something to confirm (see data warnings) — WAIT instead of BUY until it is checked');
  }
  if (fallingKnife) {
    bearish.push('Good price, but still falling — consider buying in steps or waiting for the trend to turn');
  }

  if (roe !== null && earningsReliable && roe > industryBenchmarks.roe.good) {bullish.push(`Strong ROE of ${roe.toFixed(1)}%`);}
  if (fcf !== null && fcf > 0) {bullish.push('Positive free cash flow');}
  if (peg !== Infinity && peg < 1) {bullish.push(`PEG ratio of ${peg.toFixed(2)} indicates undervaluation`);}
  if (cr !== null && cr > 2) {bullish.push(`Strong liquidity with current ratio of ${cr.toFixed(2)}`);}
  if (epsGrowth !== null && epsGrowth > 10) {bullish.push(`Expected EPS growth of ${epsGrowth.toFixed(1)}% a year`);}

  // DCF margin of safety reasons
  if (mosPercent !== null) {
    if (mosPercent > 0.40) {
      bullish.push(`Significant undervaluation: trading ${(mosPercent * 100).toFixed(0)}% below DCF fair value`);
    } else if (mosPercent > 0.20) {
      bullish.push(`Trading ${(mosPercent * 100).toFixed(0)}% below DCF fair value — meaningful margin of safety`);
    } else if (mosPercent < -0.20) {
      bearish.push(`Appears ${(Math.abs(mosPercent) * 100).toFixed(0)}% above DCF fair value — potential overvaluation`);
    }
  }

  // Price vs suggested buy price
  if (displayFairValue !== null && price < displayFairValue * entryFactor) {
    bullish.push('Current price already below our suggested entry level');
  }
  if (requiredMosBonus > 0 && displayFairValue !== null) {
    bearish.push(
      `Market caution: Buy Below is set an extra ${Math.round(requiredMosBonus * 100)}% lower (already included)`
    );
  }
  if (valueUncertain && displayFairValue !== null) {
    const why = [
      uncertainValue ? 'estimated from earnings or capped' : null,
      growthCapped ? 'growth rests on figures too large to take at face value' : null,
      marketMorePessimistic ? 'the market is far more pessimistic than the model' : null,
      missingData.length >= p.marginOfSafety.uncertainMissingInputs ? 'key data missing' : null,
    ].filter(Boolean).join('; ');
    bearish.push(
      `Fair value is less certain (${why}): Buy Below is set an extra ${Math.round(p.marginOfSafety.uncertaintyBonus * 100)}% lower (already included)`
    );
  }

  if (nonOperatingEarnings) {
    bearish.push(
      `Profit comes from outside its operations (operating margin ${opMargin?.toFixed(1)}%), ` +
        'e.g. investment gains — no fair value, and P/E is not used'
    );
  }
  if (fcf !== null && fcf <= 0) {bearish.push('Negative or zero free cash flow');}
  if (de !== Infinity && de > industryBenchmarks.debtToEquity.high) {bearish.push(`High debt/equity ratio of ${de.toFixed(2)}`);}
  if (cr !== null && cr < 1) {bearish.push(`Low current ratio of ${cr.toFixed(2)} — liquidity risk`);}
  if (financialCompany && equityToAssets !== null) {
    const pct = `${(equityToAssets * 100).toFixed(1)}%`;
    const b = p.health.bankEquityToAssets;
    if (equityToAssets >= b.strong) {bullish.push(`Strong capital: equity is ${pct} of assets`);}
    else if (equityToAssets < b.weak) {bearish.push(`Thin capital: equity is only ${pct} of assets`);}
  }
  if (pe !== Infinity && pe > industryBenchmarks.pe.expensive) {bearish.push(`P/E of ${pe.toFixed(1)} may be overvalued`);}
  if (epsGrowth !== null && epsGrowth < 0) {bearish.push(`Expected EPS decline of ${epsGrowth.toFixed(1)}% a year`);}

  // The split model's new gates explain themselves (gates 2, 3 and 6 already have reasons above)
  for (const cap of caps) {
    if (cap.gate === '0' || cap.gate === '1' || cap.gate === '1b') {
      bearish.push(`${cap.reason} — ${cap.to === 'AVOID' ? 'AVOID' : 'WAIT at best'}`);
    }
  }

  const lynchCategory = classifyLynchCategory({
    epsGrowthRate: epsGrowth ?? 0,
    sector,
    recentLoss: (financials.eps ?? 0) < 0,
    improvingEarnings: (epsGrowth ?? 0) > 0,
  });

  return {
    recommendation,
    confidence,
    scores,
    fairValue: displayFairValue,
    suggestedBuyPrice,
    reasons: { bullish, bearish },
    lynchCategory,
    missingData,
    rewardToRisk,
    exitLevels,
    quality,
    fallingKnife,
    impliedGrowth,
    ...(splitOn
      ? {
          split: { quality, value: scores.valuation, expectations: expectations ?? 5, overall: scores.overall },
          caps,
        }
      : {}),
    dataWarnings: allWarnings,
  };
}