/**
 * Verdict engine parameters — single source of truth.
 *
 * Mirrors the parameter table in docs/ENGINE_SPEC.md §6. Every value is
 * `assumed` until the backtest harness validates it; change a value here and
 * in the spec together.
 *
 * Per-metric step adjustments (e.g. "ROE above sector good → +1.5") still live
 * inline in verdictEngine.ts; they move here when the engine is split into
 * Quality / Value / Expectations scores.
 */

export interface EngineParams {
  /**
   * The date of the last rule change made in code rather than in a number
   * here (a formula, a gate, a data rule). It is part of the engine version
   * like every parameter (CALCULATIONS §8), so a verdict made after such a
   * change counts under a new version in the track record (ENGINE_SPEC
   * §10.5). Set it to the day of every change that can alter a verdict; a
   * second change on the same day adds a letter (2026-12-31b).
   */
  rulesVersion: string;
  /** Weighted-average weights for the six sub-scores (sum to 1). */
  weights: {
    valuation: number;
    financials: number;
    health: number;
    technical: number;
    macro: number;
    news: number;
  };
  verdict: {
    /**
     * No longer decides BUY (gates do, see `gates`); still the upper
     * threshold the confidence distance is measured from.
     */
    buyMin: number;
    /** No longer decides AVOID (gates do); the lower threshold for the confidence distance */
    avoidMax: number;
    /**
     * BUY needs reward ÷ risk ≥ this (ENGINE_SPEC §10.2 P13). Reward = fair
     * value − price; risk = price − bear value, or the stop-loss when the
     * bear value is above the price.
     */
    minRewardToRisk: number;
    /**
     * Stop-loss below the entry price (decimal): the downside in that case,
     * the card's stop level and the default user rule. 0.20 checked on weekly
     * closes since 2026-12-10 (owner, after the stop comparison in
     * CALCULATIONS §13.1); 0.15 on daily closes before.
     */
    stopLossPct: number;
    /** When the stop counts: on any daily close, or only on the week's last close */
    stopBasis: 'daily' | 'weekly';
    /**
     * Added to the stop when sizing a position with a weekly stop: a fall
     * during the week can go past the level before Friday's close is checked
     */
    weeklyStopSizingBuffer: number;
    /**
     * Exit plan shown as price levels (owner, 2026-12-09, ENGINE_SPEC 5z
     * option A; plan §10.4.2): take `firstShare` at fair value, then
     * `secondShareOfRest` of the rest at fair value × (1 + `secondStepAbove`);
     * the remainder rides the user's own trailing stop
     */
    exitPlan: { firstShare: number; secondStepAbove: number; secondShareOfRest: number };
    /**
     * Verdict gates (owner, 2026-11-23). Quality = average of the financials
     * and health scores. AVOID: quality < weakQualityMax (a weak business;
     * a high price alone gives WAIT). BUY: quality ≥ qualityMin, valuation ≥ valueBuyMin, a fair
     * value, and reward-to-risk ≥ minRewardToRisk. Otherwise WAIT. A BUY
     * whose price is under both its 50- and 200-day averages gets the
     * falling-price plan (5c step 3; no parameter, replaced the old
     * technical ≤ 4 test on 2026-12-10).
     */
    gates: {
      weakQualityMax: number;
      qualityMin: number;
      valueBuyMin: number;
    };
  };
  /**
   * Reverse DCF check (ENGINE_SPEC §11): when the growth the price implies
   * and the model's growth differ by at least `gapPts` (decimal), the market
   * disagrees. Model more optimistic → fair value counts as uncertain (extra
   * discount for BUY); market more optimistic → "priced in" warning.
   */
  expectations: { gapPts: number };
  health: {
    /**
     * Financials' Health from shareholder equity ÷ total assets (decimal):
     * ≥ strong +2, ≥ adequate +1, < weak −2. Japanese megabanks sit around
     * 5%; insurers and leasing companies higher.
     */
    bankEquityToAssets: { strong: number; adequate: number; weak: number };
  };
  confidence: {
    /** Confidence at a threshold, before distance is added */
    base: number;
    /** Points added per unit of score distance from the nearest threshold */
    perScorePoint: number;
    max: number;
    /** Points removed per missing core input */
    missingInputPenalty: number;
    floor: number;
  };
  /**
   * DCF margin-of-safety steps added to the valuation sub-score.
   * MoS = (fair value − price) / fair value. First matching step wins:
   * `above` steps are checked in order (largest first), then `below` steps.
   */
  marginOfSafety: {
    above: ReadonlyArray<{ mos: number; points: number }>;
    below: ReadonlyArray<{ mos: number; points: number }>;
    /**
     * Extra discount (decimal) a BUY needs when the fair value is less
     * certain: estimated from earnings, capped, or with this many core
     * inputs missing (ENGINE_SPEC §10.2 P14)
     */
    uncertaintyBonus: number;
    uncertainMissingInputs: number;
  };
  /** Suggested entry = fair value × factor (or price × fallback when no fair value). */
  suggestedBuy: {
    fairValueFactor: number;
    noFairValuePriceFactor: number;
  };
  /** Simple DCF used only when no advanced DCF fair value is available. */
  fallbackDcf: {
    defaultEpsGrowthPct: number;
    minGrowth: number;
    maxGrowth: number;
    discountRate: number;
    terminalGrowth: number;
    projectionYears: number;
  };
  /**
   * Market regime (macroRegime.ts). Indices are judged by trend — position vs
   * their 200-day average and drop from the 52-week high — never by level,
   * because levels drift up over time.
   */
  regime: {
    /** Bullish index: above its 200-day average and less than this % off its high */
    shallowDrawdownPct: number;
    /** Bearish index: below its 200-day average and more than shallowDrawdownPct off its high, or more than this % off its high */
    deepDrawdownPct: number;
    /** Extra margin of safety (decimal) required for BUY in each regime */
    mosBonus: { riskOn: number; neutral: number; riskOff: number };
  };
  /** Advanced DCF defaults (dcfAdvanced.ts). */
  dcf: {
    /** US 10Y fallback when the live yield is unavailable */
    riskFreeRate: number;
    /** JGB 10Y fallback for Japanese tickers when the live yield is unavailable */
    riskFreeRateJp: number;
    /**
     * Lowest beta used for the cost of equity. Measured betas of many Japanese
     * large caps (0.3–0.4) would put the cost of equity near the bond yield,
     * which the market plainly doesn't accept (e.g. Toyota at ~9× earnings).
     */
    betaFloor: number;
    /**
     * Highest beta used for the cost of equity (owner's "your picks",
     * 2026-12-10, ENGINE_SPEC 5ad option D). The 2-year weekly beta of a
     * volatile stock (often after one big move) put its cost of equity at
     * 9–10%, well above the ~7.5% the market implies; above 1.3 the extra
     * is mostly noise. Applied after the Blume adjustment.
     */
    betaCap: number;
    /**
     * Beta for every company valued on P/B–ROE (banks, credit, brokers),
     * instead of its measured beta: the market's own (owner, 2026-12-09,
     * ENGINE_SPEC 5ad option C). Measured bank betas (often 1.2–1.5) priced
     * banks at ~0.5× book-value fair value; a sector-wide figure keeps them
     * consistent with each other.
     */
    pbRoeBeta: number;
    /**
     * Growth after year 10 for cyclical companies (owner, 2026-12-09, 5ad
     * option A). Earnings stay at the cycle average with no growth of their
     * own; this only lets the business grow with the economy after the
     * projection instead of shrinking in real terms forever. Never above
     * the normal terminal growth.
     */
    cyclicalTerminalGrowth: number;
    /** Annual periods used to measure cash conversion (FCF ÷ net income) */
    cashFlowYears: number;
    /** Use free cash flow when FCF ÷ net income is in this range; otherwise earnings */
    fcfToEarnings: { min: number; max: number };
    /** Highest cash conversion credited: FCF above earnings doesn't last */
    maxCashConversion: number;
    /** Years of FCF ≥ net income (all positive) needed to value on average FCF when conversion is above the band */
    persistentFcfYears: number;
    /** Each growth input is clipped to this range before the median */
    growthInputClip: { min: number; max: number };
    /** Share of (median growth − long-run growth) kept; the rest reverts to long-run growth */
    growthShrink: number;
    /** Revenue CAGR is not a growth input when one year's revenue is more than this × the year before (or less than 1/this) */
    revenueJump: number;
    /**
     * Analysts needed before their current-year EPS estimate is blended in:
     * current EPS = (trailing EPS + estimate) ÷ 2.
     */
    forecastMinAnalysts: number;
    /**
     * Analysts' current-year EPS estimate above `ratio` × trailing EPS, not
     * confirmed by next year's estimate (next < `confirm` × this year's),
     * is treated as a one-off gain: it isn't blended into current EPS or used
     * as growth (oneOffForecast).
     */
    oneOffForecast: { ratio: number; confirm: number };
    /** Lowest share of earnings counted as distributable in the earnings method */
    minPayout: number;
    /**
     * Least share of earnings credited when cash conversion is positive but
     * below `fcfToEarnings.min` (a near-zero conversion is mostly noise)
     */
    minConversionCredit: number;
    /**
     * Owner earnings for growth reinvestors (owner, 2026-12-03, after
     * McDonald's Japan): when cash conversion is below the band only because
     * the company invests well beyond upkeep — capital expenditure at least
     * `minCapexToDepreciation` × depreciation over `minYears`+ matched years —
     * and revenue grows at least `minRevenueCagr` a year, only upkeep
     * (≈ depreciation) is charged, not the growth investment: the earnings
     * basis with the usual reinvestment payout, not capped at conversion.
     */
    ownerEarnings: { minCapexToDepreciation: number; minRevenueCagr: number; minYears: number };
    /**
     * Fair value is capped at this × (EPS × sector fair P/E). Cap only: a model
     * value below what earnings suggest is kept, since one-off gains can
     * inflate EPS (e.g. SoftBank) and raising would invent bargains.
     */
    sanityCap: number;
    equityRiskPremium: number;
    terminalGrowth: number;
    minGrowth: number;
    maxGrowth: number;
    defaultGrowth: number;
  };
  /**
   * Investor lens cards (side panels; they don't change the verdict). A
   * card's verdict combines business fit (share of its checks passed) with
   * price against that card's own buy-below (lensVerdict.ts).
   */
  lenses: {
    /** BUY needs at least this share of checks passed and price ≤ buy-below */
    strongFitShare: number;
    /** AVOID when at most this share passes: not this investor's kind of business, at any price */
    weakFitShare: number;
    /** Buffett: ROE bar in percent, US and Japan (TOPIX average ROE ~9%, TSE target 8%) */
    buffettRoeMin: number;
    buffettRoeMinJp: number;
    /** Buffett: buy below this share of fair value */
    buffettBuyBelowFactor: number;
    /** Graham: current ratio bar when the company has net debt (Graham's own 2.0 is dated) */
    grahamCurrentRatioMin: number;
    /** Graham: years of statements that must all show a profit (earnings stability) */
    grahamStableYears: number;
    /** TSE reform signal: price below book value with ROE at least this (percent) */
    tseRoeMin: number;
  };
  /** Peter Lynch lens: fair P/E = growth rate, only inside this band (percent) */
  lynch: {
    /** Below this sustainable growth the method doesn't apply (slow grower): no fair value */
    minGrowthPct: number;
    /** Growth above this is counted at this (Lynch distrusted growth above ~25% lasting) */
    maxGrowthPct: number;
  };
  /** Our own ratios and the comparison with Yahoo's (ownRatios.ts, DATA_PLAN.md) */
  ownRatios: {
    /** Beta: weeks of weekly returns used, and the minimum needed */
    betaWeeks: number;
    betaMinWeeks: number;
    /** Adjusted beta = this × measured beta + (1 − this) × 1.0 (betas drift toward 1; the standard Blume adjustment) */
    betaAdjustWeight: number;
    /** Our figure and Yahoo's disagree when more than this share apart (relative to the larger) */
    checkTolerance: number;
    /** …and, for percent figures, more than this many points apart */
    checkPctFloor: number;
  };
  /** Five-year record from the annual report (edinet/durability.ts, CALCULATIONS §2.3.2) */
  durability: {
    /** Fewer years with a profit figure: not judged */
    minYears: number;
    /** Net losses in this many years or more (of up to 5): at most WAIT */
    maxLossYears: number;
  };
  /** Cyclical industries (cyclical.ts): fair value on average earnings over the cycle */
  cyclical: {
    /** Annual statements needed for the average (fewer: trailing EPS, still no forecasts or growth) */
    minYears: number;
    /** At most this many latest annual statements are averaged */
    maxYears: number;
  };
  /** Dividend per share shown on the verdict */
  dividends: {
    /** Yahoo's annual dividend and the statement's paid-per-share disagree when one is more than this × the other */
    mismatchRatio: number;
    /** More than this × apart: the lower of the two is used as the dividend (reconcileDividend) */
    replaceRatio: number;
    /** Paid amount up at least this × in a year: a gap above `replaceRatio` still counts as a raise */
    fastRaise: number;
  };
  /** Data warnings that block a BUY (dataWarnings.ts, ENGINE_SPEC §10.3 step 5u) */
  dataWarnings: {
    /** Our figure and Yahoo's (EPS, P/B, share count) block a BUY when one is more than this × the other, or the signs differ */
    blockRatio: number;
    /** Profit "mostly one-off" when unusual items after tax are more than this share of net income (same 12 months) */
    oneOffShare: number;
    /** Fair value above this × the price is "too good to be true": a warning that blocks a BUY (step 5v) */
    maxFairValueToPrice: number;
    /** Confidence points taken off per warning */
    confidencePenalty: number;
  };
  /**
   * Quality / Value / Expectations split with gates 0, 1 and 1b (ENGINE_SPEC
   * §2.2, §3, §10.3 step 7; CALCULATIONS §6.8). Off by default: turned on only
   * after the owner has reviewed the snapshot comparison.
   */
  split: {
    enabled: boolean;
    /** Blended overall shown on the card (output, not the decision): w·Quality + w·Value + w·(10 − Expectations) */
    weights: { quality: number; value: number; expectations: number };
    /** Gate 0: this many or more of P/E, ROE, D/E, current ratio, revenue growth missing → at most WAIT */
    dataMaxMissing: number;
    /** Gate 0: confidence capped at this */
    dataConfidenceCap: number;
    /** Gate 1: a Japan ROE hard fail is AVOID only when the five-year median ROE (decimal, annual reports) is under this; otherwise at most WAIT */
    lowRoeMedian: number;
    /**
     * Gate 5 (step 8): Expectations at or above this → at most WAIT ("the price
     * already assumes good news"). 8.5 proposed 2026-12-25 from the split report
     * (11 of 225 stocks reach it, 79 sit at 8 or more; it caps none of today's BUYs)
     */
    expectationsCap: number;
    /**
     * Gate 4 (step 8): in a risk-off market (macroRegime) a BUY needs Quality
     * at or above this, else at most WAIT. 7.0 from ENGINE_SPEC §6 `quality.strong`
     */
    riskOffQualityMin: number;
    /** Expectations score steps (0–10, start 5; high = the price already assumes good news) */
    expectations: {
      /** Market's implied growth above the model's by ≥ big (decimal): +bigPoints; ≥ small: +smallPoints. Below by the same: −bigDown / −smallDown */
      gapBig: number;
      gapSmall: number;
      bigPoints: number;
      smallPoints: number;
      bigDown: number;
      smallDown: number;
      /** RSI overbought +, oversold − */
      rsiPoints: number;
      /** 52-week position (0–100) above `highPos` +1, under `lowPos` −1 */
      highPos: number;
      lowPos: number;
      rangePoints: number;
      /** Price more than `overSma200` above the 200-day average: +overPoints; more than `underSma200` under: −underPoints */
      overSma200: number;
      overPoints: number;
      underSma200: number;
      underPoints: number;
    };
  };
}

export const DEFAULT_ENGINE_PARAMS: EngineParams = {
  // Debt no longer subtracted from the cash-flow DCF (ENGINE_SPEC 5ae); the last saved JGB yield when the Ministry's file has none (5ag)
  rulesVersion: '2026-12-31b',
  weights: {
    valuation: 0.35,
    financials: 0.20,
    health: 0.20,
    technical: 0.12,
    macro: 0.07,
    news: 0.06,
  },
  verdict: {
    buyMin: 7,
    avoidMax: 4,
    minRewardToRisk: 2,
    stopLossPct: 0.2,
    stopBasis: 'weekly',
    weeklyStopSizingBuffer: 0.025,
    exitPlan: { firstShare: 0.25, secondStepAbove: 0.10, secondShareOfRest: 0.5 },
    gates: { weakQualityMax: 3, qualityMin: 5.5, valueBuyMin: 8 },
  },
  expectations: { gapPts: 0.06 },
  health: {
    bankEquityToAssets: { strong: 0.08, adequate: 0.05, weak: 0.03 },
  },
  confidence: {
    base: 50,
    perScorePoint: 15,
    max: 95,
    missingInputPenalty: 5,
    floor: 20,
  },
  marginOfSafety: {
    above: [
      { mos: 0.40, points: 4 },   // >40% below fair value — massive undervaluation
      { mos: 0.25, points: 2.5 }, // >25% below fair value — significant discount
      { mos: 0.10, points: 1 },   // >10% below fair value — moderate discount
    ],
    below: [
      { mos: -0.30, points: -3 }, // >30% above fair value — materially overvalued
      { mos: -0.10, points: -1 }, // >10% above fair value — moderately overvalued
    ],
    uncertaintyBonus: 0.05,
    uncertainMissingInputs: 2,
  },
  suggestedBuy: {
    fairValueFactor: 0.75,
    noFairValuePriceFactor: 0.85,
  },
  fallbackDcf: {
    defaultEpsGrowthPct: 5,
    minGrowth: 0.02,
    maxGrowth: 0.15,
    discountRate: 0.09,
    terminalGrowth: 0.03,
    projectionYears: 10,
  },
  regime: {
    shallowDrawdownPct: 10,
    deepDrawdownPct: 20,
    mosBonus: { riskOn: 0, neutral: 0.05, riskOff: 0.10 },
  },
  dcf: {
    riskFreeRate: 0.045,      // US 10Y fallback (live ^TNX preferred)
    riskFreeRateJp: 0.029,    // JGB 10Y fallback (live MoF yield preferred); JGB 10Y was 2.91% on 2026-10-22
    betaFloor: 0.8,
    betaCap: 1.3,
    pbRoeBeta: 1.0,
    cyclicalTerminalGrowth: 0.01,
    cashFlowYears: 4,
    fcfToEarnings: { min: 0.5, max: 1.5 },
    maxCashConversion: 1.0,
    persistentFcfYears: 3,
    growthInputClip: { min: -0.10, max: 0.25 },
    growthShrink: 0.5,
    revenueJump: 1.5,
    forecastMinAnalysts: 3,
    oneOffForecast: { ratio: 2, confirm: 0.8 },
    minPayout: 0.5,
    minConversionCredit: 0.4,  // was 0.25 until 2026-12-10 (ENGINE_SPEC 5ad option B)
    ownerEarnings: { minCapexToDepreciation: 1.5, minRevenueCagr: 0.03, minYears: 3 },
    sanityCap: 1.5,
    equityRiskPremium: 0.055, // Damodaran global estimate
    terminalGrowth: 0.03,
    minGrowth: -0.05,
    maxGrowth: 0.15,
    defaultGrowth: 0.05,
  },
  lenses: {
    strongFitShare: 2 / 3,
    weakFitShare: 1 / 3,
    buffettRoeMin: 15,
    buffettRoeMinJp: 10,
    buffettBuyBelowFactor: 0.75,
    grahamCurrentRatioMin: 1.5,
    grahamStableYears: 4,
    tseRoeMin: 8,
  },
  lynch: {
    minGrowthPct: 5,
    maxGrowthPct: 25,
  },
  ownRatios: {
    betaWeeks: 104,
    betaMinWeeks: 52,
    betaAdjustWeight: 2 / 3,
    checkTolerance: 0.1,
    checkPctFloor: 1,
  },
  durability: {
    minYears: 4,
    maxLossYears: 2,
  },
  cyclical: {
    minYears: 3,
    maxYears: 5,
  },
  dividends: {
    mismatchRatio: 1.25,
    replaceRatio: 2,
    fastRaise: 1.5,
  },
  dataWarnings: {
    blockRatio: 1.5,
    oneOffShare: 0.5,
    maxFairValueToPrice: 2,
    confidencePenalty: 10,
  },
  split: {
    enabled: false,
    weights: { quality: 0.4, value: 0.4, expectations: 0.2 },
    dataMaxMissing: 3,
    dataConfidenceCap: 50,
    lowRoeMedian: 0.03,
    expectationsCap: 8.5,
    riskOffQualityMin: 7,
    expectations: {
      gapBig: 0.06,
      gapSmall: 0.03,
      bigPoints: 3,
      smallPoints: 1.5,
      bigDown: 2,
      smallDown: 1,
      rsiPoints: 1.5,
      highPos: 90,
      lowPos: 20,
      rangePoints: 1,
      overSma200: 0.3,
      overPoints: 1.5,
      underSma200: 0.2,
      underPoints: 1,
    },
  },
};
