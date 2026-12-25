import { describe, it, expect } from 'vitest';
import { expectationsScore, generateVerdict } from './verdictEngine';
import { DEFAULT_ENGINE_PARAMS } from './params';
import { DEFAULT_BENCHMARKS } from '@/lib/benchmarks/industries';
import type { FinancialMetrics, BalanceSheet } from '@/types';
import type { TechnicalIndicators } from '@/types/technicals';

const strongMetrics: FinancialMetrics = {
  eps: 10,
  roe: 25,
  netProfitMargin: 20,
  peRatio: 14,
  psRatio: 1.5,
  pegRatio: 0.8,
  pbRatio: 2,
  debtToEquity: 0.2,
  currentRatio: 3.0,
  freeCashFlow: 1_000_000,
  operatingMargin: 22,
  revenueGrowth: 15,
  epsGrowth: 18,
  dividendYield: 2,
  payoutRatio: 25,
  beta: 0.8,
};

const weakMetrics: FinancialMetrics = {
  eps: -5,
  roe: 3,
  netProfitMargin: -8,
  peRatio: 60,
  psRatio: 10,
  pegRatio: null,
  pbRatio: 8,
  debtToEquity: 3.5,
  currentRatio: 0.6,
  freeCashFlow: -500_000,
  operatingMargin: -5,
  revenueGrowth: -10,
  epsGrowth: -20,
  dividendYield: 0,
  payoutRatio: null,
  beta: 2.5,
};

const balanceSheet: BalanceSheet = {
  totalCurrentAssets: 3_000_000,
  totalCurrentLiabilities: 1_000_000,
  totalAssets: 8_000_000,
  totalLiabilities: 3_000_000,
  shareholderEquity: 5_000_000,
  longTermDebt: 1_000_000,
  totalDebt: 1_000_000,
  cash: 1_000_000,
  retainedEarnings: 2_000_000,
};

describe('generateVerdict', () => {
  it('returns BUY for a financially strong company at a good price', () => {
    const result = generateVerdict({
      financials: strongMetrics,
      balanceSheet,
      price: 150,
      industryBenchmarks: DEFAULT_BENCHMARKS,
      dcfFairValuePerShare: 300, // 50% below fair value
    });
    expect(result.recommendation).toBe('BUY');
  });

  it('returns AVOID for a financially weak company', () => {
    const result = generateVerdict({
      financials: weakMetrics,
      balanceSheet,
      price: 50,
      industryBenchmarks: DEFAULT_BENCHMARKS,
    });
    expect(result.recommendation).toBe('AVOID');
  });

  it('returns scores with all required fields', () => {
    const result = generateVerdict({
      financials: strongMetrics,
      balanceSheet,
      price: 150,
      industryBenchmarks: DEFAULT_BENCHMARKS,
    });
    expect(result.scores).toHaveProperty('overall');
    expect(result.scores).toHaveProperty('financials');
    expect(result.scores).toHaveProperty('valuation');
    expect(result.scores).toHaveProperty('health');
    expect(result.scores).toHaveProperty('technical');
    expect(result.scores).toHaveProperty('macro');
    expect(result.scores).toHaveProperty('news');
  });

  it('returns overall score between 0 and 10', () => {
    const result = generateVerdict({
      financials: strongMetrics,
      balanceSheet,
      price: 150,
      industryBenchmarks: DEFAULT_BENCHMARKS,
    });
    expect(result.scores.overall).toBeGreaterThanOrEqual(0);
    expect(result.scores.overall).toBeLessThanOrEqual(10);
  });

  it('returns confidence between 50 and 95', () => {
    const result = generateVerdict({
      financials: strongMetrics,
      balanceSheet,
      price: 150,
      industryBenchmarks: DEFAULT_BENCHMARKS,
      dcfFairValuePerShare: 200, // within 2× (step 5v would lower confidence)
    });
    expect(result.confidence).toBeGreaterThanOrEqual(50);
    expect(result.confidence).toBeLessThanOrEqual(95);
  });

  it('returns bullish and bearish reasons', () => {
    const result = generateVerdict({
      financials: strongMetrics,
      balanceSheet,
      price: 150,
      industryBenchmarks: DEFAULT_BENCHMARKS,
    });
    expect(Array.isArray(result.reasons.bullish)).toBe(true);
    expect(Array.isArray(result.reasons.bearish)).toBe(true);
  });

  // --- DCF margin of safety branches (lines 94–99, 205–210) ---

  it('boosts valuation score and adds bullish reason when price is >40% below DCF fair value', () => {
    const result = generateVerdict({
      financials: strongMetrics,
      balanceSheet,
      price: 50,
      industryBenchmarks: DEFAULT_BENCHMARKS,
      dcfFairValuePerShare: 100, // price is 50% below → mosPercent = 0.50
    });
    expect(result.scores.valuation).toBeGreaterThan(7);
    expect(result.reasons.bullish.some((r) => r.includes('below DCF fair value'))).toBe(true);
  });

  it('adds moderate bullish reason when price is 20–40% below DCF fair value', () => {
    const result = generateVerdict({
      financials: strongMetrics,
      balanceSheet,
      price: 75,
      industryBenchmarks: DEFAULT_BENCHMARKS,
      dcfFairValuePerShare: 100, // price is 25% below → mosPercent = 0.25
    });
    expect(result.reasons.bullish.some((r) => r.includes('below DCF fair value'))).toBe(true);
  });

  it('adds bearish reason when price is >20% above DCF fair value', () => {
    const result = generateVerdict({
      financials: weakMetrics,
      balanceSheet,
      price: 130,
      industryBenchmarks: DEFAULT_BENCHMARKS,
      dcfFairValuePerShare: 100, // price is 30% above → mosPercent = -0.30
    });
    expect(result.reasons.bearish.some((r) => r.includes('above DCF fair value'))).toBe(true);
  });

  it('penalises valuation score when price is >30% above DCF fair value', () => {
    const baseResult = generateVerdict({
      financials: weakMetrics,
      balanceSheet,
      price: 50,
      industryBenchmarks: DEFAULT_BENCHMARKS,
    });
    const overvaluedResult = generateVerdict({
      financials: weakMetrics,
      balanceSheet,
      price: 50,
      industryBenchmarks: DEFAULT_BENCHMARKS,
      dcfFairValuePerShare: 30, // price is ~67% above → mosPercent = -0.67
    });
    expect(overvaluedResult.scores.valuation).toBeLessThan(baseResult.scores.valuation);
  });

  it('divides the fallback DCF fair value by sharesOutstanding', () => {
    const whole = generateVerdict({
      financials: strongMetrics,
      balanceSheet,
      price: 150,
      industryBenchmarks: DEFAULT_BENCHMARKS,
    });
    const perShare = generateVerdict({
      financials: strongMetrics,
      balanceSheet,
      price: 150,
      industryBenchmarks: DEFAULT_BENCHMARKS,
      sharesOutstanding: 1_000,
    });
    expect(whole.fairValue).not.toBeNull();
    expect(perShare.fairValue).toBeCloseTo(whole.fairValue! / 1_000, 2);
    expect(perShare.suggestedBuyPrice).toBeCloseTo(perShare.fairValue! * 0.75, 2);
  });

  it('ignores sharesOutstanding when dcfFairValuePerShare is provided', () => {
    const result = generateVerdict({
      financials: strongMetrics,
      balanceSheet,
      price: 50,
      industryBenchmarks: DEFAULT_BENCHMARKS,
      dcfFairValuePerShare: 100,
      sharesOutstanding: 1_000,
    });
    expect(result.fairValue).toBe(100);
  });

  it('skips DCF margin of safety when dcfFairValuePerShare is null', () => {
    const withNull = generateVerdict({
      financials: strongMetrics,
      balanceSheet,
      price: 150,
      industryBenchmarks: DEFAULT_BENCHMARKS,
      dcfFairValuePerShare: null,
    });
    const withUndefined = generateVerdict({
      financials: strongMetrics,
      balanceSheet,
      price: 150,
      industryBenchmarks: DEFAULT_BENCHMARKS,
    });
    expect(withNull.scores.valuation).toBe(withUndefined.scores.valuation);
  });

  it('uses dcfFairValuePerShare as the displayed fair value when provided', () => {
    const result = generateVerdict({
      financials: strongMetrics,
      balanceSheet,
      price: 150,
      industryBenchmarks: DEFAULT_BENCHMARKS,
      dcfFairValuePerShare: 200,
    });
    expect(result.fairValue).toBe(200);
    expect(result.suggestedBuyPrice).toBeCloseTo(200 * 0.75, 1);
  });

  it('uses macroScore and newsScore when provided', () => {
    const bullishMacro = generateVerdict({
      financials: strongMetrics,
      balanceSheet,
      price: 150,
      industryBenchmarks: DEFAULT_BENCHMARKS,
      macroScore: 9,
      newsScore: 9,
    });
    const bearishMacro = generateVerdict({
      financials: strongMetrics,
      balanceSheet,
      price: 150,
      industryBenchmarks: DEFAULT_BENCHMARKS,
      macroScore: 1,
      newsScore: 1,
    });
    expect(bullishMacro.scores.overall).toBeGreaterThan(bearishMacro.scores.overall);
  });

  it('provides a suggestedBuyPrice', () => {
    const result = generateVerdict({
      financials: strongMetrics,
      balanceSheet,
      price: 150,
      industryBenchmarks: DEFAULT_BENCHMARKS,
    });
    expect(result.suggestedBuyPrice).not.toBeNull();
    expect(result.suggestedBuyPrice).toBeGreaterThan(0);
  });
});

// ── Group A: Arithmetic integrity ─────────────────────────────────────────
describe('arithmetic integrity', () => {
  it('scores.overall equals the weighted sum of component scores', () => {
    const r = generateVerdict({ financials: strongMetrics, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS });
    const expected =
      r.scores.financials * 0.20 +
      r.scores.valuation  * 0.35 +
      r.scores.health     * 0.20 +
      r.scores.technical  * 0.12 +
      r.scores.macro      * 0.07 +
      r.scores.news       * 0.06;
    expect(r.scores.overall).toBeCloseTo(expected, 1);
  });

  it('all component scores are within 0–10', () => {
    const r = generateVerdict({ financials: weakMetrics, balanceSheet, price: 50, industryBenchmarks: DEFAULT_BENCHMARKS });
    for (const [key, val] of Object.entries(r.scores)) {
      expect(val, `${key} out of range`).toBeGreaterThanOrEqual(0);
      expect(val, `${key} out of range`).toBeLessThanOrEqual(10);
    }
  });
});

// ── Group B: Verdict boundary exactness ───────────────────────────────────
describe('verdict boundaries', () => {
  it('score > 7.0 is BUY', () => {
    const r = generateVerdict({
      financials: strongMetrics, balanceSheet, price: 100,
      industryBenchmarks: DEFAULT_BENCHMARKS,
      dcfFairValuePerShare: 200, macroScore: 9, newsScore: 9,
    });
    expect(r.recommendation).toBe('BUY');
    expect(r.scores.overall).toBeGreaterThan(7);
  });

  it('score < 4.0 is AVOID', () => {
    const r = generateVerdict({
      financials: weakMetrics, balanceSheet, price: 500,
      industryBenchmarks: DEFAULT_BENCHMARKS,
      macroScore: 1, newsScore: 1, dcfFairValuePerShare: 10,
    });
    expect(r.recommendation).toBe('AVOID');
    expect(r.scores.overall).toBeLessThan(4);
  });
});

// ── Group C: Monotonicity ─────────────────────────────────────────────────
describe('monotonicity — improving a single metric must not lower the score', () => {
  it('lower PE improves or maintains the overall score', () => {
    const base   = generateVerdict({ financials: { ...strongMetrics, peRatio: 30 }, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS });
    const better = generateVerdict({ financials: { ...strongMetrics, peRatio: 10 }, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS });
    expect(better.scores.overall).toBeGreaterThanOrEqual(base.scores.overall);
  });

  it('higher ROE improves or maintains the overall score', () => {
    const base   = generateVerdict({ financials: { ...strongMetrics, roe: 10 }, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS });
    const better = generateVerdict({ financials: { ...strongMetrics, roe: 30 }, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS });
    expect(better.scores.overall).toBeGreaterThanOrEqual(base.scores.overall);
  });

  it('positive FCF beats negative FCF', () => {
    const base   = generateVerdict({ financials: { ...strongMetrics, freeCashFlow: -1 }, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS });
    const better = generateVerdict({ financials: { ...strongMetrics, freeCashFlow: 1_000_000 }, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS });
    expect(better.scores.overall).toBeGreaterThan(base.scores.overall);
  });

  it('lower debt/equity improves or maintains the overall score', () => {
    const base   = generateVerdict({ financials: { ...strongMetrics, debtToEquity: 3 }, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS });
    const better = generateVerdict({ financials: { ...strongMetrics, debtToEquity: 0.1 }, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS });
    expect(better.scores.overall).toBeGreaterThanOrEqual(base.scores.overall);
  });

  it('higher current ratio improves or maintains the overall score', () => {
    const base   = generateVerdict({ financials: { ...strongMetrics, currentRatio: 0.8 }, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS });
    const better = generateVerdict({ financials: { ...strongMetrics, currentRatio: 2.5 }, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS });
    expect(better.scores.overall).toBeGreaterThanOrEqual(base.scores.overall);
  });
});

// ── Group D: newsScore actually affects the outcome ───────────────────────
describe('newsScore influence', () => {
  it('high news sentiment produces a higher score than low news sentiment', () => {
    const bullish = generateVerdict({ financials: strongMetrics, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS, newsScore: 9 });
    const bearish  = generateVerdict({ financials: strongMetrics, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS, newsScore: 1 });
    expect(bullish.scores.overall).toBeGreaterThan(bearish.scores.overall);
  });

  it('newsScore delta matches the 6% weight', () => {
    const high = generateVerdict({ financials: strongMetrics, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS, newsScore: 10 });
    const low  = generateVerdict({ financials: strongMetrics, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS, newsScore: 0 });
    // 10-point swing × 6% weight = 0.6 point overall difference
    expect(high.scores.overall - low.scores.overall).toBeCloseTo(0.6, 1);
  });
});

// ── Group E: Real technical signals ──────────────────────────────────────
describe('technical indicators wiring', () => {
  const oversoldUptrend: TechnicalIndicators = {
    rsi: 25, rsiSignal: 'oversold', fiftyTwoWeekPosition: 15,
    sma50: 140, sma200: 130, trendVsSma50: 'above', trendVsSma200: 'above',
  };
  const overboughtDowntrend: TechnicalIndicators = {
    rsi: 78, rsiSignal: 'overbought', fiftyTwoWeekPosition: 95,
    sma50: 160, sma200: 170, trendVsSma50: 'below', trendVsSma200: 'below',
  };

  it('oversold + uptrend gives a higher technical score than overbought + downtrend', () => {
    const bull = generateVerdict({ financials: strongMetrics, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS, technicalIndicators: oversoldUptrend });
    const bear = generateVerdict({ financials: strongMetrics, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS, technicalIndicators: overboughtDowntrend });
    expect(bull.scores.technical).toBeGreaterThan(bear.scores.technical);
  });

  it('real technical signals produce a valid score within 0–10', () => {
    const r = generateVerdict({ financials: strongMetrics, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS, technicalIndicators: oversoldUptrend });
    expect(r.scores.technical).toBeGreaterThanOrEqual(0);
    expect(r.scores.technical).toBeLessThanOrEqual(10);
  });

  it('null technicalIndicators falls back to proxy without crashing', () => {
    expect(() => generateVerdict({
      financials: strongMetrics, balanceSheet, price: 150,
      industryBenchmarks: DEFAULT_BENCHMARKS, technicalIndicators: null,
    })).not.toThrow();
  });
});

// ── Group F: Archetype scenarios ──────────────────────────────────────────
describe('archetype scenarios', () => {
  const nullMetrics: FinancialMetrics = {
    eps: null, roe: null, netProfitMargin: null, peRatio: null,
    psRatio: null, pegRatio: null, pbRatio: null, debtToEquity: null,
    currentRatio: null, freeCashFlow: null, operatingMargin: null,
    revenueGrowth: null, epsGrowth: null, dividendYield: null,
    payoutRatio: null, beta: null,
  };

  it('quality compounder (high ROE, FCF+, fair PE, 40%+ DCF MoS) is BUY', () => {
    const r = generateVerdict({
      financials: { ...strongMetrics, roe: 30, peRatio: 18, freeCashFlow: 2_000_000 },
      balanceSheet, price: 100,
      industryBenchmarks: DEFAULT_BENCHMARKS,
      dcfFairValuePerShare: 170,
      macroScore: 6, newsScore: 6,
    });
    expect(r.recommendation).toBe('BUY');
  });

  it('value trap (low PE but negative FCF, declining revenue) is WAIT or AVOID', () => {
    const r = generateVerdict({
      financials: { ...weakMetrics, peRatio: 8, freeCashFlow: -200_000, revenueGrowth: -15 },
      balanceSheet, price: 30,
      industryBenchmarks: DEFAULT_BENCHMARKS,
      macroScore: 5, newsScore: 5,
    });
    expect(['WAIT', 'AVOID']).toContain(r.recommendation);
  });

  it('overpriced growth stock (high PE/PS, price above DCF) is WAIT or AVOID', () => {
    const r = generateVerdict({
      financials: { ...strongMetrics, peRatio: 80, psRatio: 15, pegRatio: 3 },
      balanceSheet, price: 500,
      industryBenchmarks: DEFAULT_BENCHMARKS,
      dcfFairValuePerShare: 200,
      macroScore: 5, newsScore: 5,
    });
    expect(['WAIT', 'AVOID']).toContain(r.recommendation);
  });

  it('zombie company (negative FCF, high debt, low current ratio) is AVOID', () => {
    const r = generateVerdict({
      financials: { ...weakMetrics, freeCashFlow: -1_000_000, debtToEquity: 5, currentRatio: 0.4 },
      balanceSheet, price: 5,
      industryBenchmarks: DEFAULT_BENCHMARKS,
      macroScore: 3, newsScore: 2,
    });
    expect(r.recommendation).toBe('AVOID');
  });

  it('all-null metrics does not crash and returns a valid verdict', () => {
    expect(() => generateVerdict({
      financials: nullMetrics, balanceSheet, price: 50,
      industryBenchmarks: DEFAULT_BENCHMARKS,
    })).not.toThrow();
  });
});

describe('generateVerdict — missing data', () => {
  const base = { balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS };

  it('leaves scores unchanged for missing fields instead of scoring them as zero', () => {
    const neutralRoe = { ...strongMetrics, roe: 12 }; // between poor and average → no adjustment
    const missing = generateVerdict({
      ...base,
      financials: { ...strongMetrics, roe: null, currentRatio: null },
    });
    const zero = generateVerdict({
      ...base,
      financials: { ...strongMetrics, roe: 0, currentRatio: 0 },
    });
    expect(missing.scores.financials).toBeGreaterThan(zero.scores.financials);
    expect(missing.scores.health).toBeGreaterThan(zero.scores.health);
    const missingRoeOnly = generateVerdict({ ...base, financials: { ...strongMetrics, roe: null } });
    expect(missingRoeOnly.scores.financials)
      .toBe(generateVerdict({ ...base, financials: neutralRoe }).scores.financials);
  });

  it('does not report negative FCF when FCF is missing', () => {
    const result = generateVerdict({ ...base, financials: { ...strongMetrics, freeCashFlow: null } });
    expect(result.reasons.bearish).not.toContain('Negative or zero free cash flow');
    expect(result.missingData).toContain('free cash flow');
  });

  it('lowers confidence by 5 points per missing core input', () => {
    // ROE 12 scores no adjustment, so both verdicts have the same overall score
    const full = generateVerdict({ ...base, financials: { ...strongMetrics, roe: 12 } });
    const gap = generateVerdict({ ...base, financials: { ...strongMetrics, roe: null } });
    expect(gap.scores.overall).toBe(full.scores.overall);
    expect(full.missingData).toEqual([]);
    expect(gap.missingData).toEqual(['ROE']);
    expect(gap.confidence).toBe(full.confidence - 5);
  });

  it('never drops confidence below 20%', () => {
    const empty: FinancialMetrics = Object.fromEntries(
      Object.keys(strongMetrics).map((k) => [k, null])
    ) as unknown as FinancialMetrics;
    const result = generateVerdict({ ...base, financials: empty });
    expect(result.confidence).toBeGreaterThanOrEqual(20);
    expect(result.missingData.length).toBeGreaterThanOrEqual(8);
  });

  it('does not count P/E as missing for a loss-making company', () => {
    const result = generateVerdict({ ...base, financials: { ...weakMetrics, peRatio: null } });
    expect(result.missingData).not.toContain('P/E');
  });
});

describe('generateVerdict — currency mismatch', () => {
  it('skips the fallback fair value and flags it as missing', () => {
    const result = generateVerdict({
      financials: strongMetrics,
      balanceSheet,
      price: 150,
      industryBenchmarks: DEFAULT_BENCHMARKS,
      sharesOutstanding: 1_000,
      currencyMismatch: true,
    });
    expect(result.fairValue).toBeNull();
    expect(result.suggestedBuyPrice).toBeCloseTo(150 * 0.85, 6);
    expect(result.missingData).toContain('fair value (financials in a different currency)');
  });
});

describe('requiredMosBonus (market regime)', () => {
  const base = {
    financials: strongMetrics,
    balanceSheet,
    price: 72, // 28% below fair value
    industryBenchmarks: DEFAULT_BENCHMARKS,
    dcfFairValuePerShare: 100,
  };

  it('needs a bigger discount for the same valuation points', () => {
    const calm = generateVerdict(base);
    const cautious = generateVerdict({ ...base, requiredMosBonus: 0.05 });
    // 28% clears the 25% step on its own, but not 25% + 5%
    expect(cautious.scores.valuation).toBeLessThan(calm.scores.valuation);
  });

  it('lowers the suggested entry price by the bonus', () => {
    const calm = generateVerdict(base);
    const cautious = generateVerdict({ ...base, requiredMosBonus: 0.10 });
    expect(calm.suggestedBuyPrice).toBeCloseTo(75, 6);
    expect(cautious.suggestedBuyPrice).toBeCloseTo(65, 6);
    expect(cautious.reasons.bearish.some((r) => r.includes('Buy Below is set an extra 10% lower (already included)'))).toBe(true);
  });

  it('changes nothing when there is no fair value', () => {
    const noFv = { ...base, dcfFairValuePerShare: null, financials: { ...strongMetrics, freeCashFlow: null } };
    expect(generateVerdict({ ...noFv, requiredMosBonus: 0.10 }).scores).toEqual(generateVerdict(noFv).scores);
  });
});

describe('fair value given as null', () => {
  it('shows no fair value instead of falling back to the simple FCF DCF', () => {
    const base = { financials: strongMetrics, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS };
    expect(generateVerdict(base).fairValue).not.toBeNull(); // not given → fallback estimates one
    const result = generateVerdict({ ...base, dcfFairValuePerShare: null });
    expect(result.fairValue).toBeNull();
    expect(result.suggestedBuyPrice).toBeCloseTo(150 * 0.85, 6); // price-based entry when no fair value
  });
});

describe('verdict uses the displayed score', () => {
  it('a score shown as 4.0 is WAIT, never AVOID', () => {
    // Every sub-score 3.98 → overall 3.98, displayed 4.0
    const p = { ...DEFAULT_ENGINE_PARAMS };
    const r = generateVerdict({
      financials: strongMetrics, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS,
      engineParams: { ...p, weights: { valuation: 0, financials: 0, health: 0, technical: 0, macro: 1, news: 0 } },
      macroScore: 3.98,
    });
    expect(r.scores.overall).toBe(4);
    expect(r.recommendation).toBe('WAIT');
  });
});

describe('nonOperatingEarnings (P15)', () => {
  const holding: FinancialMetrics = { ...strongMetrics, roe: 32, netProfitMargin: 62, operatingMargin: -11.5, peRatio: 5, pegRatio: 0.5 };
  const base = { financials: holding, balanceSheet, price: 4276, industryBenchmarks: DEFAULT_BENCHMARKS, dcfFairValuePerShare: null };

  it('does not score P/E, PEG, ROE or net margin built on one-off gains', () => {
    const naive = generateVerdict(base);
    const flagged = generateVerdict({ ...base, nonOperatingEarnings: true });
    expect(flagged.scores.valuation).toBeLessThan(naive.scores.valuation);
    expect(flagged.scores.financials).toBeLessThan(naive.scores.financials);
    expect(flagged.reasons.bullish.some((r) => r.includes('ROE'))).toBe(false);
  });

  it('explains the missing fair value', () => {
    const r = generateVerdict({ ...base, nonOperatingEarnings: true });
    expect(r.fairValue).toBeNull();
    expect(r.missingData).toContain('fair value (profit not from operations)');
    expect(r.reasons.bearish.some((x) => x.includes('outside its operations'))).toBe(true);
  });
});

describe('reward-to-risk gate (P13)', () => {
  // strongMetrics at price 150 scores BUY on its own
  const base = { financials: strongMetrics, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS };

  it('keeps BUY when upside is at least twice the downside to the bear value', () => {
    // Reward 230 − 150 = 80; risk 150 − 110 = 40 (bear under the 20% stop at 120) → 2.0 : 1
    const r = generateVerdict({ ...base, dcfFairValuePerShare: 230, bearFairValuePerShare: 110 });
    expect(r.rewardToRisk).toBe(2);
    expect(r.recommendation).toBe('BUY');
    expect(r.reasons.bullish).toContain('Upside vs downside is 2.0 : 1');
  });

  it('turns BUY into WAIT below 2 : 1', () => {
    // Reward 50; risk 150 − 100 = 50 → 1.0 : 1
    const r = generateVerdict({ ...base, dcfFairValuePerShare: 200, bearFairValuePerShare: 100 });
    expect(r.rewardToRisk).toBe(1);
    expect(r.recommendation).toBe('WAIT');
    expect(r.reasons.bearish.some((x) => x.includes('below 2 : 1'))).toBe(true);
  });

  it('uses the 20% stop-loss as the downside when the bear value is above or just under the price', () => {
    // Reward 200 − 150 = 50; risk 20% × 150 = 30 → 1.7 : 1
    const r = generateVerdict({ ...base, dcfFairValuePerShare: 200, bearFairValuePerShare: 160 });
    expect(r.rewardToRisk).toBe(1.7);
    // Bear ¥146 is only ¥4 under the price: risk is still the ¥30 stop, not ¥4
    expect(generateVerdict({ ...base, dcfFairValuePerShare: 200, bearFairValuePerShare: 146 }).rewardToRisk).toBe(1.7);
  });

  it('is skipped without a fair value (missing data stays neutral)', () => {
    const r = generateVerdict({ ...base, dcfFairValuePerShare: null });
    expect(r.rewardToRisk).toBeNull();
  });
});

describe('uncertainty-scaled margin of safety (P14)', () => {
  const base = { financials: strongMetrics, balanceSheet, price: 72, industryBenchmarks: DEFAULT_BENCHMARKS, dcfFairValuePerShare: 100 };

  it('asks for an extra 5% discount when the fair value is uncertain', () => {
    const sure = generateVerdict(base);
    const unsure = generateVerdict({ ...base, uncertainValue: true });
    // 28% discount clears the 25% step, but not 25% + 5%
    expect(unsure.scores.valuation).toBeLessThan(sure.scores.valuation);
    expect(unsure.suggestedBuyPrice).toBeCloseTo(70, 6); // 100 × (0.75 − 0.05)
    expect(unsure.reasons.bearish.some((r) => r.includes('estimated from earnings or capped'))).toBe(true);
  });

  it('also applies when 2+ core inputs are missing', () => {
    const r = generateVerdict({ ...base, financials: { ...strongMetrics, roe: null, currentRatio: null } });
    expect(r.suggestedBuyPrice).toBeCloseTo(70, 6);
    expect(r.reasons.bearish.some((x) => x.includes('key data missing'))).toBe(true);
  });

  it('adds to the market regime bonus', () => {
    const r = generateVerdict({ ...base, uncertainValue: true, requiredMosBonus: 0.05 });
    expect(r.suggestedBuyPrice).toBeCloseTo(65, 6); // 100 × (0.75 − 0.05 − 0.05)
  });
});

describe('verdict gates (owner, 2026-11-23)', () => {
  const base = { balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS };
  const cheap = { dcfFairValuePerShare: 300, bearFairValuePerShare: 240 };

  it('BUY needs quality, a good price, a fair value and 2 : 1 — not a high average', () => {
    const r = generateVerdict({ ...base, ...cheap, financials: strongMetrics });
    expect(r.recommendation).toBe('BUY');
    expect(r.quality).toBeGreaterThanOrEqual(DEFAULT_ENGINE_PARAMS.verdict.gates.qualityMin);
  });

  it('a strong business at a fair-ish price is WAIT, however high the average', () => {
    const r = generateVerdict({ ...base, financials: strongMetrics, dcfFairValuePerShare: 160 });
    expect(r.recommendation).toBe('WAIT');
  });

  it('no fair value → no BUY', () => {
    const r = generateVerdict({ ...base, financials: strongMetrics, dcfFairValuePerShare: null });
    expect(r.recommendation).not.toBe('BUY');
  });

  it('a weak business is AVOID, even when cheap', () => {
    const r = generateVerdict({ ...base, ...cheap, financials: weakMetrics });
    expect(r.quality).toBeLessThan(DEFAULT_ENGINE_PARAMS.verdict.gates.weakQualityMax);
    expect(r.recommendation).toBe('AVOID');
  });

  it('a falling price no longer blocks BUY but adds the warning', () => {
    const falling: TechnicalIndicators = {
      rsi: 45, rsiSignal: 'neutral', fiftyTwoWeekPosition: 50, sma50: 200, sma200: 220,
      trendVsSma50: 'below', trendVsSma200: 'below',
    };
    const r = generateVerdict({ ...base, ...cheap, financials: strongMetrics, technicalIndicators: falling });
    expect(r.recommendation).toBe('BUY');
    expect(r.fallingKnife).toBe(true);
    expect(r.reasons.bearish.some((x) => x.includes('still falling'))).toBe(true);
  });

  it('an oversold fall still gets the warning (trend, not the technical score, decides)', () => {
    const oversold: TechnicalIndicators = {
      rsi: 22, rsiSignal: 'oversold', fiftyTwoWeekPosition: 5, sma50: 200, sma200: 220,
      trendVsSma50: 'below', trendVsSma200: 'below',
    };
    const r = generateVerdict({ ...base, ...cheap, financials: strongMetrics, technicalIndicators: oversold });
    expect(r.scores.technical).toBeGreaterThan(4);
    expect(r.recommendation).toBe('BUY');
    expect(r.fallingKnife).toBe(true);
  });

  it('no warning above the 50-day average', () => {
    const turning: TechnicalIndicators = {
      rsi: 45, rsiSignal: 'neutral', fiftyTwoWeekPosition: 30, sma50: 90, sma200: 220,
      trendVsSma50: 'above', trendVsSma200: 'below',
    };
    const r = generateVerdict({ ...base, ...cheap, financials: strongMetrics, technicalIndicators: turning });
    expect(r.fallingKnife).toBe(false);
  });
});

describe('Health for banks and other financials', () => {
  // A bank: deposits make D/E huge and the current ratio meaningless
  const bank: FinancialMetrics = { ...strongMetrics, debtToEquity: 4.8, currentRatio: 0.3 };
  const base = { financials: bank, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS };

  it('ignores current ratio and D/E and uses equity ÷ assets instead', () => {
    const asCompany = generateVerdict(base);
    const asBank = generateVerdict({ ...base, financialCompany: true, equityToAssets: 0.052 });
    expect(asBank.scores.health).toBe(6); // 5 + 1 (≥ 5% adequate)
    expect(asBank.scores.health).toBeGreaterThan(asCompany.scores.health);
    expect(asBank.reasons.bearish.some((r) => r.includes('current ratio') || r.includes('debt/equity'))).toBe(false);
  });

  it('scores strong and thin capital', () => {
    expect(generateVerdict({ ...base, financialCompany: true, equityToAssets: 0.10 }).scores.health).toBe(7);
    const thin = generateVerdict({ ...base, financialCompany: true, equityToAssets: 0.02 });
    expect(thin.scores.health).toBe(3);
    expect(thin.reasons.bearish.some((r) => r.includes('Thin capital'))).toBe(true);
  });

  it('does not count current ratio and D/E as missing for financials', () => {
    const r = generateVerdict({ ...base, financials: { ...bank, currentRatio: null, debtToEquity: null }, financialCompany: true, equityToAssets: 0.05 });
    expect(r.missingData).not.toContain('current ratio');
    expect(r.missingData).not.toContain('debt/equity');
  });
});

describe('free cash flow for financials', () => {
  it('is neither scored nor counted as missing for banks', () => {
    const bank: FinancialMetrics = { ...strongMetrics, freeCashFlow: -5_000_000 };
    const base = { financials: bank, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS, equityToAssets: 0.05 };
    const asCompany = generateVerdict(base);
    const asBank = generateVerdict({ ...base, financialCompany: true });
    expect(asBank.scores.financials).toBeGreaterThan(asCompany.scores.financials);
    expect(asBank.reasons.bearish).not.toContain('Negative or zero free cash flow');
    expect(generateVerdict({ ...base, financials: { ...bank, freeCashFlow: null }, financialCompany: true }).missingData).not.toContain('free cash flow');
  });
});

describe('AVOID is for a weak business only', () => {
  it('a sound business at a very high price is WAIT, even with a low overall score', () => {
    const r = generateVerdict({
      financials: strongMetrics, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS,
      dcfFairValuePerShare: 60, macroScore: 0, newsScore: 0, // far above fair value, gloomy market
      // Raise the old AVOID line above the score: it must no longer matter
      engineParams: { ...DEFAULT_ENGINE_PARAMS, verdict: { ...DEFAULT_ENGINE_PARAMS.verdict, avoidMax: 8 } },
    });
    expect(r.scores.overall).toBeLessThan(8);
    expect(r.recommendation).toBe('WAIT');
  });
});

describe('market expectations gap (reverse DCF)', () => {
  const base = { financials: strongMetrics, balanceSheet, price: 72, industryBenchmarks: DEFAULT_BENCHMARKS, dcfFairValuePerShare: 100 };

  it('treats the value as uncertain when the market is far more pessimistic than the model', () => {
    const agree = generateVerdict({ ...base, impliedGrowth: 0.05, modelGrowth: 0.07 });
    const disagree = generateVerdict({ ...base, impliedGrowth: -0.04, modelGrowth: 0.07 });
    expect(disagree.suggestedBuyPrice).toBeLessThan(agree.suggestedBuyPrice!); // extra 5% discount
    expect(disagree.reasons.bearish.some((r) => r.includes('may know something'))).toBe(true);
    // The reason names the real cause, not "key data missing" (Canon, 2026-12-08)
    expect(disagree.reasons.bearish.some((r) => r.includes('(the market is far more pessimistic than the model)'))).toBe(true);
    expect(disagree.impliedGrowth).toBe(-0.04);
  });

  it('treats the value as uncertain when the growth rests on capped inputs (NEC, 2026-12-09)', () => {
    const plain = generateVerdict({ ...base });
    const capped = generateVerdict({ ...base, growthCapped: true });
    expect(capped.suggestedBuyPrice).toBeLessThan(plain.suggestedBuyPrice!); // extra 5% discount
    expect(capped.reasons.bearish.some((r) => r.includes('(growth rests on figures too large to take at face value)'))).toBe(true);
  });

  it('warns when the price already assumes far more growth than the model', () => {
    const r = generateVerdict({ ...base, impliedGrowth: 0.2, modelGrowth: 0.05 });
    expect(r.reasons.bearish.some((x) => x.includes('priced in'))).toBe(true);
  });

  it('shows extra reasons from outside the engine', () => {
    const r = generateVerdict({ ...base, extraReasons: { bullish: [], bearish: ['Known event: X'] } });
    expect(r.reasons.bearish).toContain('Known event: X');
  });
});

describe('data warnings block a BUY (step 5u)', () => {
  const base = { financials: strongMetrics, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS, dcfFairValuePerShare: 300 };

  it('turns a BUY into WAIT, lowers confidence and says why', () => {
    const clean = generateVerdict(base);
    const r = generateVerdict({ ...base, dataWarnings: [{ code: 'eps-sources', ours: 40, yahoo: 100 }] });
    expect(clean.recommendation).toBe('BUY');
    expect(r.recommendation).toBe('WAIT');
    expect(r.confidence).toBeLessThan(clean.confidence);
    expect(r.reasons.bearish.some((s) => s.includes('the data check found something'))).toBe(true);
    expect(r.dataWarnings).toHaveLength(1);
  });

  it('never moves a stock up', () => {
    const weak = generateVerdict({ ...base, dcfFairValuePerShare: 100 });
    const warned = generateVerdict({ ...base, dcfFairValuePerShare: 100, dataWarnings: [{ code: 'fcf-unknown' }] });
    expect(warned.recommendation).toBe(weak.recommendation);
  });
});

describe('five-year record from the annual report (CALCULATIONS §2.3.2)', () => {
  const base = { financials: strongMetrics, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS, dcfFairValuePerShare: 300 };

  it('losses in 2 of 5 years turn a BUY into WAIT and say why', () => {
    const r = generateVerdict({ ...base, durability: { passes: false, lossYears: 2, judgedYears: 5 } });
    expect(generateVerdict(base).recommendation).toBe('BUY');
    expect(r.recommendation).toBe('WAIT');
    expect(r.reasons.bearish).toContain('Lost money in 2 of the last 5 years (annual reports) — WAIT instead of BUY');
  });

  it('a passing record keeps the BUY; five profitable years are a reason for', () => {
    const r = generateVerdict({ ...base, durability: { passes: true, lossYears: 0, judgedYears: 5 } });
    expect(r.recommendation).toBe('BUY');
    expect(r.reasons.bullish).toContain('Profitable in each of the last 5 years (annual reports)');
    expect(generateVerdict({ ...base, durability: { passes: true, lossYears: 1, judgedYears: 5 } }).recommendation).toBe('BUY');
  });

  it('no record (US stocks, no saved filing) is neutral', () => {
    const r = generateVerdict({ ...base, durability: null });
    expect(r.recommendation).toBe('BUY');
    expect(r.reasons.bearish.concat(r.reasons.bullish).some((x) => x.includes('annual reports'))).toBe(false);
  });
});

describe('too good to be true (step 5v)', () => {
  const base = { financials: strongMetrics, balanceSheet, price: 150, industryBenchmarks: DEFAULT_BENCHMARKS };

  it('blocks a BUY when the fair value is more than 2× the price', () => {
    const r = generateVerdict({ ...base, dcfFairValuePerShare: 301 });
    expect(r.recommendation).toBe('WAIT');
    expect(r.dataWarnings).toEqual([{ code: 'too-good', ours: 301, yahoo: 150 }]);
  });

  it('allows exactly 2×', () => {
    const r = generateVerdict({ ...base, dcfFairValuePerShare: 300 });
    expect(r.recommendation).toBe('BUY');
    expect(r.dataWarnings).toEqual([]);
  });
});

describe('BUY needs the price at or under Buy Below (step 5ac)', () => {
  const base = { financials: strongMetrics, balanceSheet, industryBenchmarks: DEFAULT_BENCHMARKS, dcfFairValuePerShare: 300 };

  it('is WAIT when the score steps pass but the price is above Buy Below (NEC, 2026-12-09)', () => {
    // 50% under fair value passes every step; a 10% market caution puts Buy Below at 300 × 0.65 = 195
    const under = generateVerdict({ ...base, price: 150, requiredMosBonus: 0.1 });
    expect(under.recommendation).toBe('BUY');
    expect(under.suggestedBuyPrice).toBeCloseTo(195, 6);
    // 200 is still 33% under fair value, but above 195
    const above = generateVerdict({ ...base, price: 200, requiredMosBonus: 0.1, bearFairValuePerShare: 250 });
    expect(above.scores.valuation).toBeGreaterThanOrEqual(8);
    expect(above.recommendation).toBe('WAIT');
    expect(above.reasons.bearish).toContain('Price is above the Buy Below of 195 — WAIT instead of BUY');
  });
});

describe('exit plan as levels (step 5z option A)', () => {
  const base = { financials: strongMetrics, balanceSheet, industryBenchmarks: DEFAULT_BENCHMARKS };

  it('take-profit at fair value and +10%, stop-loss 20% under today\'s price', () => {
    const r = generateVerdict({ ...base, price: 150, dcfFairValuePerShare: 300 });
    expect(r.exitLevels).toEqual({ takeProfit1: 300, takeProfit2: 330, stopLoss: 120, firstShare: 0.25, secondShareOfRest: 0.5 });
  });

  it('none without a fair value', () => {
    expect(generateVerdict({ ...base, price: 150, dcfFairValuePerShare: null }).exitLevels).toBeNull();
  });
});

describe('split model (step 7, behind split.enabled)', () => {
  const SPLIT = { ...DEFAULT_ENGINE_PARAMS, split: { ...DEFAULT_ENGINE_PARAMS.split, enabled: true } };
  const base = {
    financials: strongMetrics,
    balanceSheet,
    price: 150,
    industryBenchmarks: DEFAULT_BENCHMARKS,
    dcfFairValuePerShare: 300,
  };
  const pass = (gate: number) => ({ gate, name: `g${gate}`, status: 'PASS' as const });
  const hard = (gate: number) => ({ gate, name: `g${gate}`, status: 'HARD_FAIL' as const });

  it('is off by default: no split scores, no caps, Japan gates ignored', () => {
    const r = generateVerdict({ ...base, japanGates: [hard(4)] });
    expect(r.recommendation).toBe('BUY');
    expect(r.split).toBeUndefined();
    expect(r.caps).toBeUndefined();
  });

  it('keeps a clean BUY and shows Quality / Value / Expectations with the blended overall', () => {
    const r = generateVerdict({ ...base, japanGates: [1, 2, 3, 4, 5, 6].map(pass), engineParams: SPLIT });
    expect(r.recommendation).toBe('BUY');
    expect(r.caps).toEqual([]);
    const s = r.split!;
    expect(s.expectations).toBe(5);
    expect(s.overall).toBeCloseTo(Math.round((s.quality * 0.4 + s.value * 0.4 + (10 - 5) * 0.2) * 10) / 10, 5);
    expect(r.scores.overall).toBe(s.overall);
  });

  it('gate 5: Expectations at or above split.expectationsCap → WAIT ("already assumes good news")', () => {
    // The clean stock scores Expectations 5: a cap of 5 trips, the default 8.5 doesn't
    const capAt5 = { ...SPLIT, split: { ...SPLIT.split, expectationsCap: 5 } };
    const r = generateVerdict({ ...base, japanGates: [1, 2, 3, 4, 5, 6].map(pass), engineParams: capAt5 });
    expect(r.recommendation).toBe('WAIT');
    expect(r.caps).toEqual([{ gate: '5', to: 'WAIT', reason: 'Expectations 5.0 of 10: the price already assumes good news' }]);
    expect(DEFAULT_ENGINE_PARAMS.split.expectationsCap).toBe(8.5);
    // Off by default: the same cap does nothing while split.enabled is false
    const off = { ...capAt5, split: { ...capAt5.split, enabled: false } };
    expect(generateVerdict({ ...base, engineParams: off }).recommendation).toBe('BUY');
  });

  it('gate 4: in a risk-off market a BUY needs Quality ≥ split.riskOffQualityMin', () => {
    const clean = { ...base, japanGates: [1, 2, 3, 4, 5, 6].map(pass), engineParams: SPLIT };
    expect(generateVerdict({ ...clean, marketRegime: 'neutral' }).recommendation).toBe('BUY');
    const quality = generateVerdict(clean).split!.quality;
    // A floor above the clean stock's Quality trips only in risk-off
    const high = { ...SPLIT, split: { ...SPLIT.split, riskOffQualityMin: quality + 0.5 } };
    const r = generateVerdict({ ...clean, marketRegime: 'risk-off', engineParams: high });
    expect(r.recommendation).toBe('WAIT');
    expect(r.caps).toEqual([
      { gate: '4', to: 'WAIT', reason: `Market in risk-off: a BUY needs quality ${(quality + 0.5).toFixed(1)}, this is ${quality.toFixed(1)}` },
    ]);
    expect(generateVerdict({ ...clean, marketRegime: 'neutral', engineParams: high }).recommendation).toBe('BUY');
    // A floor at or under it lets the BUY through
    const low = { ...SPLIT, split: { ...SPLIT.split, riskOffQualityMin: quality } };
    expect(generateVerdict({ ...clean, marketRegime: 'risk-off', engineParams: low }).recommendation).toBe('BUY');
    expect(DEFAULT_ENGINE_PARAMS.split.riskOffQualityMin).toBe(7);
    // Off by default: risk-off changes nothing while split.enabled is false
    const off = { ...high, split: { ...high.split, enabled: false } };
    expect(generateVerdict({ ...base, marketRegime: 'risk-off', engineParams: off }).recommendation).toBe('BUY');
  });

  it('gate 0: missing free cash flow → WAIT at best, confidence ≤ 50', () => {
    const r = generateVerdict({ ...base, financials: { ...strongMetrics, freeCashFlow: null }, engineParams: SPLIT });
    expect(r.recommendation).toBe('WAIT');
    expect(r.confidence).toBeLessThanOrEqual(50);
    expect(r.caps?.[0]).toMatchObject({ gate: '0', to: 'WAIT' });
    expect(r.reasons.bearish.some((b) => b.startsWith('Not enough data'))).toBe(true);
  });

  it('gate 0: three of P/E, ROE, D/E, current ratio, revenue growth missing', () => {
    const financials = { ...strongMetrics, roe: null, debtToEquity: null, currentRatio: null };
    expect(generateVerdict({ ...base, financials, engineParams: SPLIT }).recommendation).toBe('WAIT');
    const two = { ...strongMetrics, debtToEquity: null, currentRatio: null };
    expect(generateVerdict({ ...base, financials: two, engineParams: SPLIT }).caps?.some((c) => c.gate === '0')).toBe(false);
  });

  it('gate 0 ignores FCF, current ratio and D/E for financials', () => {
    const financials = { ...strongMetrics, freeCashFlow: null, currentRatio: null, debtToEquity: null };
    const r = generateVerdict({ ...base, financials, financialCompany: true, equityToAssets: 0.09, engineParams: SPLIT });
    expect(r.caps?.some((c) => c.gate === '0')).toBe(false);
  });

  it('gate 1: a Japan debt hard fail → AVOID', () => {
    const r = generateVerdict({ ...base, japanGates: [pass(1), pass(2), hard(3)], engineParams: SPLIT });
    expect(r.recommendation).toBe('AVOID');
    expect(r.caps).toContainEqual({ gate: '1', to: 'AVOID', reason: 'Japan gate 3 (g3) failed hard' });
  });

  it('gate 1: a debt hard fail from a consolidated bank or card arm is at most WAIT (Aeon), a confirmed low ROE still AVOID (Rakuten)', () => {
    const arm = 'Aeon Financial Service (bank and credit cards) is consolidated';
    const aeon = generateVerdict({ ...base, japanGates: [pass(1), pass(2), hard(3)], financialArm: arm, engineParams: SPLIT });
    expect(aeon.recommendation).toBe('WAIT');
    expect(aeon.caps).toContainEqual({
      gate: '1b', to: 'WAIT', reason: `Japan gate 3 (g3) failed hard, but the debt includes a financial arm: ${arm}`,
    });
    expect(aeon.caps?.some((c) => c.gate === '1')).toBe(false);
    // Cash burn with high debt reads the same swollen ratio: not an AVOID either
    const burn = { ...strongMetrics, freeCashFlow: -1e9, debtToEquity: 5 };
    expect(generateVerdict({ ...base, financials: burn, financialArm: arm, engineParams: SPLIT }).caps?.some((c) => c.gate === '1')).toBe(false);
    const rakuten = generateVerdict({
      ...base, japanGates: [hard(3), hard(4)], financialArm: 'Rakuten Bank and Rakuten Card are consolidated',
      durability: { passes: false, lossYears: 5, judgedYears: 5, medianRoe: -0.185 }, engineParams: SPLIT,
    });
    expect(rakuten.recommendation).toBe('AVOID');
  });

  it('gate 1: a Japan ROE hard fail → AVOID only when the five-year median ROE is under 3% too', () => {
    const low = { passes: true, lossYears: 0, judgedYears: 5, medianRoe: 0.02 };
    const r = generateVerdict({ ...base, japanGates: [hard(4)], durability: low, engineParams: SPLIT });
    expect(r.recommendation).toBe('AVOID');
    expect(r.caps).toContainEqual({
      gate: '1', to: 'AVOID', reason: 'Japan gate 4 (g4) failed hard, and the five-year median ROE is 2.0%',
    });
    const fine = { ...low, medianRoe: 0.1 };
    const w = generateVerdict({ ...base, japanGates: [hard(4)], durability: fine, engineParams: SPLIT });
    expect(w.recommendation).toBe('WAIT');
    expect(w.caps).toContainEqual({ gate: '1b', to: 'WAIT', reason: 'Japan gate 4 (g4) failed hard this year' });
    // No annual report: not confirmed, so WAIT at best
    expect(generateVerdict({ ...base, japanGates: [hard(4)], engineParams: SPLIT }).recommendation).toBe('WAIT');
  });

  it('falling revenue or no dividend (Japan gates 5, 6) → WAIT at best, not AVOID', () => {
    const r = generateVerdict({ ...base, japanGates: [hard(5), hard(6)], engineParams: SPLIT });
    expect(r.recommendation).toBe('WAIT');
    expect(r.caps?.filter((c) => c.gate === '1b').map((c) => c.reason)).toEqual([
      'Japan gate 5 (g5) failed hard this year',
      'Japan gate 6 (g6) failed hard this year',
    ]);
  });

  it('gate 1: burning cash with high debt → AVOID', () => {
    const financials = { ...strongMetrics, freeCashFlow: -1, debtToEquity: 5 };
    const r = generateVerdict({ ...base, financials, engineParams: SPLIT });
    expect(r.recommendation).toBe('AVOID');
    expect(r.caps?.some((c) => c.gate === '1' && c.reason.startsWith('Burning cash'))).toBe(true);
  });

  it('gate 1b: a Japan hard fail on P/E or PEG → WAIT at best, not AVOID', () => {
    const r = generateVerdict({ ...base, japanGates: [hard(1), pass(4)], engineParams: SPLIT });
    expect(r.recommendation).toBe('WAIT');
    expect(r.caps).toContainEqual(expect.objectContaining({ gate: '1b', to: 'WAIT' }));
  });

  it('records the existing gates as caps too (quality, value, reward-to-risk)', () => {
    const r = generateVerdict({ ...base, dcfFairValuePerShare: 160, engineParams: SPLIT });
    expect(r.recommendation).toBe('WAIT');
    expect(r.caps?.map((c) => c.gate)).toEqual(expect.arrayContaining(['3', '6']));
  });
});

describe('expectationsScore', () => {
  const tech = (over: Partial<TechnicalIndicators>): TechnicalIndicators => ({
    rsi: 50, rsiSignal: 'neutral', fiftyTwoWeekPosition: 50, sma50: 100, sma200: 100,
    trendVsSma50: 'above', trendVsSma200: 'above', ...over,
  });

  it('is 5 with nothing to go on', () => {
    expect(expectationsScore({ impliedGrowth: null, modelGrowth: null, technicalIndicators: null, price: 100 })).toBe(5);
  });

  it('rises when the price already assumes more growth and the stock is stretched', () => {
    const e = expectationsScore({
      impliedGrowth: 0.12, modelGrowth: 0.04, price: 140,
      technicalIndicators: tech({ rsiSignal: 'overbought', fiftyTwoWeekPosition: 95 }),
    });
    // +3 gap, +1.5 RSI, +1 range, +1.5 over SMA200 by 40%
    expect(e).toBe(10);
  });

  it('falls when the market is more pessimistic and the stock is beaten down', () => {
    const e = expectationsScore({
      impliedGrowth: 0.01, modelGrowth: 0.05, price: 70,
      technicalIndicators: tech({ rsiSignal: 'oversold', fiftyTwoWeekPosition: 5 }),
    });
    // −1 gap (4 pt), −1.5 RSI, −1 range, −1 under SMA200 by 30%
    expect(e).toBe(0.5);
  });
});

describe('numbers that are not finite (CALCULATIONS §6.4b)', () => {
  // strongMetrics at 150 with a fair value of 300 is a clean BUY
  const base = {
    financials: strongMetrics,
    balanceSheet,
    price: 150,
    industryBenchmarks: DEFAULT_BENCHMARKS,
    dcfFairValuePerShare: 300,
  };
  const P = DEFAULT_ENGINE_PARAMS;

  it('starts from a clean BUY', () => {
    expect(generateVerdict(base).recommendation).toBe('BUY');
  });

  it('counts a NaN or infinite ratio as missing: listed, neutral, and confidence drops as for null', () => {
    const missing = generateVerdict({ ...base, financials: { ...strongMetrics, roe: null } });
    for (const roe of [NaN, Infinity, -Infinity]) {
      const r = generateVerdict({ ...base, financials: { ...strongMetrics, roe } });
      expect(r.missingData).toContain('ROE');
      expect(r.scores).toEqual(missing.scores);
      expect(r.confidence).toBe(missing.confidence);
      expect(r.recommendation).toBe(missing.recommendation);
    }
  });

  it('takes the stop-loss as the downside when the bear value is NaN, so reward-to-risk stays a number', () => {
    const r = generateVerdict({ ...base, bearFairValuePerShare: NaN });
    expect(r.rewardToRisk).toBe(generateVerdict({ ...base, bearFairValuePerShare: null }).rewardToRisk);
    expect(Number.isFinite(r.rewardToRisk)).toBe(true);
  });

  it('reads a fair value that is not a number as no reliable fair value: no BUY, no fallback', () => {
    for (const fv of [NaN, Infinity]) {
      const r = generateVerdict({ ...base, dcfFairValuePerShare: fv });
      expect(r.fairValue).toBeNull();
      expect(r.recommendation).toBe('WAIT');
    }
  });

  it('never gives a BUY for a price of 0, below 0 or not a number', () => {
    for (const price of [0, -5, NaN, Infinity]) {
      const r = generateVerdict({ ...base, price });
      expect(r.recommendation).not.toBe('BUY');
      expect(Number.isNaN(r.suggestedBuyPrice)).toBe(false);
    }
  });

  it('uses the defaults for macro, news, shares and the regime discount when they are not numbers', () => {
    const r = generateVerdict({ ...base, macroScore: NaN, newsScore: Infinity, requiredMosBonus: NaN, sharesOutstanding: NaN });
    const plain = generateVerdict(base);
    expect(r.scores).toEqual(plain.scores);
    expect(r.suggestedBuyPrice).toBe(plain.suggestedBuyPrice);
    expect(r.recommendation).toBe('BUY');
  });

  it('ignores a 52-week position or average that is not a number', () => {
    const tech: TechnicalIndicators = {
      rsi: 50, rsiSignal: 'neutral', fiftyTwoWeekPosition: NaN, sma50: NaN, sma200: Infinity,
      trendVsSma50: null, trendVsSma200: null,
    };
    const r = generateVerdict({ ...base, technicalIndicators: tech });
    expect(r.scores.technical).toBe(5);
  });

  it('fails a BUY check whose limit cannot be compared ("passes only if")', () => {
    const wait = (engineParams: typeof P) => generateVerdict({ ...base, engineParams }).recommendation;
    expect(wait({ ...P, verdict: { ...P.verdict, minRewardToRisk: NaN } })).toBe('WAIT');
    expect(wait({ ...P, suggestedBuy: { ...P.suggestedBuy, fairValueFactor: NaN } })).toBe('WAIT');
    expect(wait({ ...P, dataWarnings: { ...P.dataWarnings, maxFairValueToPrice: NaN } })).toBe('WAIT');
  });

  it('fails the split model gates 4 and 5 when their limits cannot be compared', () => {
    const pass = (gate: number) => ({ gate, name: `g${gate}`, status: 'PASS' as const });
    const split = { ...P, split: { ...P.split, enabled: true } };
    const run = (engineParams: typeof P, marketRegime: 'risk-off' | null = null) =>
      generateVerdict({ ...base, japanGates: [1, 2, 3, 4, 5, 6].map(pass), engineParams, marketRegime });
    expect(run(split).recommendation).toBe('BUY');
    expect(run({ ...split, split: { ...split.split, expectationsCap: NaN } }).recommendation).toBe('WAIT');
    expect(run({ ...split, split: { ...split.split, riskOffQualityMin: NaN } }, 'risk-off').recommendation).toBe('WAIT');
  });
});
