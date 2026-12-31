import { describe, it, expect } from 'vitest';
import type { BalanceSheet, FinancialMetrics, StockOverview } from '@/types';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';
import {
  runAdvancedDCFForStock,
  netDebtOf,
  netDebtForValue,
  riskFreeRateFor,
  selectCashFlowBase,
  persistentFcf,
  chargesAllInvestment,
  growthReinvestor,
  isHousebuilder,
  isInsurer,
  solveImpliedGrowth,
  cashConversion,
  currentEps,
  oneOffForecast,
  getCurrencyMismatch,
  projectCashFlows,
  cagr,
  estimateGrowthRate,
  growthEstimate,
  revenueJumps,
  DEFAULT_GROWTH_RATE,
  calculateWACC,
  dcfWithWACC,
  buildSensitivityTable,
  runAdvancedDCF,
  DEFAULT_EQUITY_RISK_PREMIUM,
  DEFAULT_RISK_FREE_RATE,
  DEFAULT_TERMINAL_GROWTH_RATE,
} from './dcfAdvanced';

describe('calculateWACC', () => {
  it('returns riskFreeRate + beta × ERP for normal inputs', () => {
    // 4.5% + 1.0 × 5.5% = 10%
    expect(calculateWACC(0.045, 1.0, 0.055)).toBeCloseTo(0.10);
  });

  it('clamps minimum WACC to 5%', () => {
    // Very low beta + low risk-free rate should not go below 5%
    expect(calculateWACC(0.01, 0.1, 0.02)).toBeCloseTo(0.05);
  });

  it('clamps maximum WACC to 25%', () => {
    // Extreme beta should not produce WACC above 25%
    expect(calculateWACC(0.05, 10, 0.055)).toBeCloseTo(0.25);
  });

  it('handles high-growth tech (beta 1.5)', () => {
    const wacc = calculateWACC(0.045, 1.5, 0.055);
    expect(wacc).toBeCloseTo(0.045 + 1.5 * 0.055);
  });
});

describe('dcfWithWACC', () => {
  it('returns null for zero or negative FCF', () => {
    expect(dcfWithWACC(0, 0.08, 0.10, 0.03, 1000000, 0, 10)).toBeNull();
    expect(dcfWithWACC(-1000, 0.08, 0.10, 0.03, 1000000, 0, 10)).toBeNull();
  });

  it('returns null when sharesOutstanding <= 0', () => {
    expect(dcfWithWACC(1000000, 0.08, 0.10, 0.03, 0, 0, 10)).toBeNull();
  });

  it('returns null when WACC <= terminalGrowthRate', () => {
    expect(dcfWithWACC(1000000, 0.08, 0.03, 0.03, 1000000, 0, 10)).toBeNull();
    expect(dcfWithWACC(1000000, 0.08, 0.02, 0.03, 1000000, 0, 10)).toBeNull();
  });

  it('returns a positive value for valid inputs', () => {
    const fv = dcfWithWACC(1_000_000_000, 0.08, 0.10, 0.03, 1_000_000_000, 0, 10);
    expect(fv).not.toBeNull();
    expect(fv!).toBeGreaterThan(0);
  });

  it('higher WACC produces lower fair value', () => {
    const fcf = 1_000_000_000;
    const shares = 500_000_000;
    const fvLowWACC = dcfWithWACC(fcf, 0.08, 0.08, 0.03, shares, 0, 10);
    const fvHighWACC = dcfWithWACC(fcf, 0.08, 0.15, 0.03, shares, 0, 10);
    expect(fvLowWACC).not.toBeNull();
    expect(fvHighWACC).not.toBeNull();
    expect(fvLowWACC!).toBeGreaterThan(fvHighWACC!);
  });

  it('higher growth rate produces higher fair value', () => {
    const fcf = 1_000_000_000;
    const shares = 500_000_000;
    const fvLowGrowth = dcfWithWACC(fcf, 0.03, 0.10, 0.03, shares, 0, 10);
    const fvHighGrowth = dcfWithWACC(fcf, 0.15, 0.10, 0.03, shares, 0, 10);
    expect(fvLowGrowth).not.toBeNull();
    expect(fvHighGrowth).not.toBeNull();
    expect(fvHighGrowth!).toBeGreaterThan(fvLowGrowth!);
  });

  it('net-cash company (negative netDebt) produces higher equity value', () => {
    const fcf = 1_000_000_000;
    const shares = 500_000_000;
    const fvNoDebt = dcfWithWACC(fcf, 0.08, 0.10, 0.03, shares, 0, 10);
    const fvNetCash = dcfWithWACC(fcf, 0.08, 0.10, 0.03, shares, -500_000_000, 10);
    expect(fvNoDebt).not.toBeNull();
    expect(fvNetCash).not.toBeNull();
    expect(fvNetCash!).toBeGreaterThan(fvNoDebt!);
  });
});

describe('buildSensitivityTable', () => {
  it('returns a 5×5 table', () => {
    const table = buildSensitivityTable(0.10, 0.08, 1_000_000_000, 0.03, 500_000_000, 0, 10);
    expect(table).toHaveLength(5);
    table.forEach((row) => expect(row).toHaveLength(5));
  });

  it('base case cell (center [2][2]) matches dcfWithWACC base case', () => {
    const baseWACC = 0.10;
    const baseGrowth = 0.08;
    const fcf = 1_000_000_000;
    const shares = 500_000_000;
    const table = buildSensitivityTable(baseWACC, baseGrowth, fcf, 0.03, shares, 0, 10);
    const centerCell = table[2]?.[2];
    const directValue = dcfWithWACC(fcf, baseGrowth, baseWACC, 0.03, shares, 0, 10);
    expect(centerCell?.fairValue).toBeCloseTo(directValue ?? 0, 1);
  });

  it('all cells have wacc and growthRate fields', () => {
    const table = buildSensitivityTable(0.10, 0.08, 1_000_000_000, 0.03, 500_000_000, 0, 10);
    table.forEach((row) => {
      row.forEach((cell) => {
        expect(typeof cell.wacc).toBe('number');
        expect(typeof cell.growthRate).toBe('number');
        expect(typeof cell.fairValue).toBe('number');
      });
    });
  });

  it('lower WACC rows have higher fair values than higher WACC rows (for same column)', () => {
    const table = buildSensitivityTable(0.10, 0.08, 1_000_000_000, 0.03, 500_000_000, 0, 10);
    // Row 0 = lowest WACC, Row 4 = highest WACC → row 0 should have higher values
    const col = 2;
    expect(table[0]?.[col]?.fairValue ?? 0).toBeGreaterThan(table[4]?.[col]?.fairValue ?? 0);
  });
});

describe('runAdvancedDCF', () => {
  const baseParams = {
    freeCashFlow: 90_000_000_000, // Apple-like FCF
    sharesOutstanding: 15_000_000_000,
    netDebt: -50_000_000_000, // net cash
    beta: 1.2,
    growthRate: 0.08,
    riskFreeRate: 0.045,
    currentPrice: 185,
  };

  it('returns a DCFAnalysis object with all required fields', () => {
    const result = runAdvancedDCF(baseParams);
    expect(result.baseCase).not.toBeNull();
    expect(result.wacc).not.toBeNull();
    expect(result.riskFreeRate).toBe(0.045);
    expect(result.betaUsed).toBeCloseTo(1.2);
    expect(result.sensitivityTable).toHaveLength(5);
    expect(result.sensitivityTable[0]).toHaveLength(5);
  });

  it('uses DEFAULT_RISK_FREE_RATE when riskFreeRate is null', () => {
    const result = runAdvancedDCF({ ...baseParams, riskFreeRate: null });
    expect(result.riskFreeRate).toBe(DEFAULT_RISK_FREE_RATE);
  });

  it('uses DEFAULT_EQUITY_RISK_PREMIUM when not provided', () => {
    const result = runAdvancedDCF(baseParams);
    expect(result.equityRiskPremium).toBe(DEFAULT_EQUITY_RISK_PREMIUM);
  });

  it('uses DEFAULT_TERMINAL_GROWTH_RATE when not provided', () => {
    const result = runAdvancedDCF(baseParams);
    expect(result.terminalGrowthRate).toBe(DEFAULT_TERMINAL_GROWTH_RATE);
  });

  it('returns null baseCase for negative FCF', () => {
    const result = runAdvancedDCF({ ...baseParams, freeCashFlow: -1_000_000 });
    expect(result.baseCase).toBeNull();
  });

  it('calculates positive margin of safety when price < fair value', () => {
    // FCF is large so fair value should exceed $185
    const result = runAdvancedDCF(baseParams);
    if (result.baseCase !== null && result.baseCase > baseParams.currentPrice) {
      expect(result.marginOfSafety).not.toBeNull();
      expect(result.marginOfSafety!).toBeGreaterThan(0);
    }
  });

  it('clamps extreme beta values', () => {
    const highBeta = runAdvancedDCF({ ...baseParams, beta: 10 });
    expect(highBeta.betaUsed).toBe(DEFAULT_ENGINE_PARAMS.dcf.betaCap);
    const lowBeta = runAdvancedDCF({ ...baseParams, beta: 0.1 });
    expect(lowBeta.betaUsed).toBe(DEFAULT_ENGINE_PARAMS.dcf.betaFloor);
  });

  it('clamps growth rate above 15%', () => {
    const result = runAdvancedDCF({ ...baseParams, growthRate: 0.50 });
    expect(result.growthRate).toBe(0.15);
  });
});
describe('runAdvancedDCFForStock', () => {
  const overview = {
    ticker: 'TEST',
    sharesOutstanding: 1_000_000,
    currentPrice: 50,
    currency: 'USD',
    financialCurrency: 'USD',
  } as StockOverview;
  const balanceSheet = { totalDebt: 2_000_000, cash: 500_000 } as BalanceSheet;
  const financials = { freeCashFlow: 5_000_000, beta: 1.2, epsGrowth: 30 } as FinancialMetrics;

  it('matches runAdvancedDCF with inputs derived from stock data', () => {
    const result = runAdvancedDCFForStock(overview, financials, balanceSheet);
    const direct = runAdvancedDCF({
      freeCashFlow: 5_000_000,
      sharesOutstanding: 1_000_000,
      netDebt: 0, // net debt 1.5M isn't subtracted: the cash flow is already after interest
      beta: 1.2,
      growthRate: shrunk(0.30), // only estimate: 30% EPS growth, clipped to 25%, shrunk halfway to 3%
      riskFreeRate: null,
      currentPrice: 50,
    });
    // No history or EPS: falls back to the latest FCF
    expect(result).toMatchObject({ ...direct, currencyMismatch: null, cashFlowBasis: 'fcf' });
    // Price 50 is below the DCF value, so the market implies lower growth than the model
    expect(result.impliedGrowthRate!).toBeLessThan(result.growthRate!);
    expect(result.baseCase).not.toBeNull();
  });

  it('returns no fair value or table when financials use another currency (ADR)', () => {
    const adr = { ...overview, financialCurrency: 'TWD' };
    const result = runAdvancedDCFForStock(adr, financials, balanceSheet);
    expect(result.baseCase).toBeNull();
    expect(result.marginOfSafety).toBeNull();
    expect(result.sensitivityTable).toEqual([]);
    expect(result.currencyMismatch).toEqual({ price: 'USD', financial: 'TWD' });
  });

  it('values a cyclical company with zero growth, 1% after year 10, and records the earnings used', () => {
    const macro = { usTenYearYield: 4.99, jgbTenYearYield: 2.78 };
    const jp = { ...overview, ticker: '285A.T' };
    const cyclical = { eps: 121, average: 121, years: 3, basis: 'average' as const };
    const normal = runAdvancedDCFForStock(jp, financials, balanceSheet, null, macro);
    const cyc = runAdvancedDCFForStock(jp, financials, balanceSheet, null, macro, { cyclical });
    expect(normal.growthRate!).toBeGreaterThan(0.05); // 30% EPS growth, shrunk
    expect(cyc.growthRate).toBe(0);
    expect(cyc.terminalGrowthRate).toBe(DEFAULT_ENGINE_PARAMS.dcf.cyclicalTerminalGrowth);
    expect(cyc.cyclical).toEqual(cyclical);
    expect(normal.cyclical).toBeNull();
    expect(cyc.baseCase!).toBeLessThan(normal.baseCase!);
  });

  it('returns no base case when free cash flow is missing', () => {
    const result = runAdvancedDCFForStock(overview, { ...financials, freeCashFlow: null }, balanceSheet);
    expect(result.baseCase).toBeNull();
  });

  it('discounts with the live yield of the stock’s home market', () => {
    const macro = { usTenYearYield: 4.99, jgbTenYearYield: 2.91 };
    const us = runAdvancedDCFForStock(overview, financials, balanceSheet, null, macro);
    const jp = runAdvancedDCFForStock({ ...overview, ticker: '6762.T' }, financials, balanceSheet, null, macro);
    expect(us.riskFreeRate).toBeCloseTo(0.0499, 6);
    expect(jp.riskFreeRate).toBeCloseTo(0.0291, 6);
    // Lower discount rate → higher fair value for the same cash flows
    expect(jp.baseCase!).toBeGreaterThan(us.baseCase!);
  });
});

describe('riskFreeRateFor', () => {
  const { riskFreeRate, riskFreeRateJp } = DEFAULT_ENGINE_PARAMS.dcf;

  it('uses the JGB yield for Tokyo tickers and the Treasury yield otherwise', () => {
    const macro = { usTenYearYield: 4.5, jgbTenYearYield: 1.5 };
    expect(riskFreeRateFor('7203.T', macro)).toBeCloseTo(0.015, 6);
    expect(riskFreeRateFor('7203', macro)).toBeCloseTo(0.015, 6);
    expect(riskFreeRateFor('AAPL', macro)).toBeCloseTo(0.045, 6);
  });

  it('falls back per market when the live yield is missing', () => {
    const none = { usTenYearYield: null, jgbTenYearYield: null };
    expect(riskFreeRateFor('7203.T', none)).toBe(riskFreeRateJp);
    expect(riskFreeRateFor('AAPL', none)).toBe(riskFreeRate);
    expect(riskFreeRateFor('AAPL')).toBe(riskFreeRate);
  });
});

describe('terminal growth cap', () => {
  const params = {
    freeCashFlow: 1_000_000,
    sharesOutstanding: 1_000,
    netDebt: 0,
    beta: 0.5,
    growthRate: 0.05,
    currentPrice: 1_000,
  };

  it('never lets long-run growth exceed the risk-free rate', () => {
    expect(runAdvancedDCF({ ...params, riskFreeRate: 0.015 }).terminalGrowthRate).toBe(0.015);
    expect(runAdvancedDCF({ ...params, riskFreeRate: 0.05 }).terminalGrowthRate).toBe(
      DEFAULT_ENGINE_PARAMS.dcf.terminalGrowth
    );
  });
});

describe('projectCashFlows', () => {
  it('fades growth linearly to the terminal rate by the final year', () => {
    // With no discounting effect isolated: compare against a manual fade
    const { pvProjected } = projectCashFlows(100, 0.15, 0.10, 0.03, 3);
    // year growths: 15%, 9%, 3%
    const f1 = 100 * 1.15;
    const f2 = f1 * 1.09;
    const f3 = f2 * 1.03;
    const expected = f1 / 1.1 + f2 / 1.1 ** 2 + f3 / 1.1 ** 3;
    expect(pvProjected).toBeCloseTo(expected, 6);
  });

  it('values high growth far less than compounding it for every year', () => {
    const faded = projectCashFlows(100, 0.15, 0.10, 0.03, 10);
    let fcf = 100;
    let pv = 0;
    for (let y = 1; y <= 10; y++) {
      fcf *= 1.15;
      pv += fcf / 1.1 ** y;
    }
    expect(faded.pvProjected).toBeLessThan(pv);
  });
});

describe('cagr', () => {
  it('computes compound annual growth', () => {
    expect(cagr(100, 121, 2)).toBeCloseTo(0.10, 10);
  });

  it('returns null for non-positive endpoints', () => {
    expect(cagr(-100, 121, 2)).toBeNull();
    expect(cagr(100, 0, 2)).toBeNull();
  });
});

// Expected starting growth for a median estimate g: clipped, then pulled halfway back to long-run growth
function shrunk(g: number): number {
  const { growthInputClip, growthShrink, terminalGrowth } = DEFAULT_ENGINE_PARAMS.dcf;
  const clipped = Math.min(growthInputClip.max, Math.max(growthInputClip.min, g));
  return terminalGrowth + growthShrink * (clipped - terminalGrowth);
}

describe('estimateGrowthRate', () => {
  const period = (fields: Record<string, number | null>) => ({ period: '', endDate: '', ...fields });
  const history = {
    cashFlowAnnual: [100, 105, 110, 116].map((v) => period({ freeCashFlow: v })), // ~5%/yr
    incomeAnnual: [1000, 1060, 1120, 1190].map((v) => period({ revenue: v })),   // ~6%/yr
  };

  it('ignores a one-quarter EPS spike via the median', () => {
    // Median of ~5%, ~6% and 80% (clipped to 25%) ≈ 6%, then shrunk toward 3%
    const g = estimateGrowthRate({ epsGrowth: 80 }, history);
    expect(g).toBeCloseTo(shrunk(cagr(1000, 1190, 3)!), 10);
  });

  it('falls back to EPS growth when there is no usable history', () => {
    expect(estimateGrowthRate({ epsGrowth: 12 }, null)).toBeCloseTo(shrunk(0.12), 10);
  });

  it('skips FCF CAGR when an endpoint is negative', () => {
    const negFcf = { ...history, cashFlowAnnual: [-50, 20, 40, 60].map((v) => period({ freeCashFlow: v })) };
    const g = estimateGrowthRate({ epsGrowth: null }, negFcf);
    expect(g).toBeCloseTo(shrunk(cagr(1000, 1190, 3)!), 10);
  });

  it('needs at least two years between endpoints', () => {
    const short = {
      cashFlowAnnual: [100, 200].map((v) => period({ freeCashFlow: v })),
      incomeAnnual: [],
    };
    expect(estimateGrowthRate({ epsGrowth: null }, short)).toBe(DEFAULT_GROWTH_RATE);
  });
});

describe('getCurrencyMismatch', () => {
  it('returns null when currencies match', () => {
    expect(getCurrencyMismatch({ currency: 'JPY', financialCurrency: 'JPY' })).toBeNull();
  });

  it('returns null when financial currency is unknown', () => {
    expect(getCurrencyMismatch({ currency: 'USD', financialCurrency: '' })).toBeNull();
  });

  it('returns both currencies for an ADR', () => {
    expect(getCurrencyMismatch({ currency: 'USD', financialCurrency: 'JPY' }))
      .toEqual({ price: 'USD', financial: 'JPY' });
  });
});

describe('selectCashFlowBase', () => {
  const history = (fcf: number[], ni: number[]) => ({
    cashFlowAnnual: fcf.map((v, i) => ({ period: String(2022 + i), endDate: '', freeCashFlow: v })),
    incomeAnnual: ni.map((v, i) => ({ period: String(2022 + i), endDate: '', netIncome: v })),
  });
  // Current earnings = EPS 10 × 100 shares = 1,000
  const fin = { freeCashFlow: 9_999, eps: 10, roe: 12 };

  it('values current earnings at the usual cash conversion', () => {
    // Conversion (100 + 200) ÷ (140 + 160) = 1.0 → 1,000; the odd TTM FCF 9,999 is ignored
    expect(selectCashFlowBase(fin, history([100, 200], [140, 160]), 100, 0.03)).toEqual({ basis: 'fcf', amount: 1000, conversion: 1 });
  });

  it('does not undervalue a company whose profits just grew', () => {
    // Old 4-year FCF average would be 50; conversion 200 ÷ 400 = 0.5 × current earnings 1,000 = 500
    const base = selectCashFlowBase(fin, history([-20, 30, 60, 130], [40, 60, 100, 200]), 100, 0.03);
    expect(base!.basis).toBe('fcf');
    expect(base!.amount).toBeCloseTo(500, 6);
  });

  it('measures conversion only on years that have both figures', () => {
    // 2022 FCF has no matching net income; 2023–2024 convert at 0.8
    const h = {
      cashFlowAnnual: [
        { period: '2022', endDate: '', freeCashFlow: 5_000 },
        { period: '2023', endDate: '', freeCashFlow: 80 },
        { period: '2024', endDate: '', freeCashFlow: 80 },
      ],
      incomeAnnual: [
        { period: '2023', endDate: '', netIncome: 100 },
        { period: '2024', endDate: '', netIncome: 100 },
      ],
    };
    expect(cashConversion(h)).toBeCloseTo(0.8, 6);
  });

  it('switches to earnings after reinvestment when FCF is distorted (finance arm)', () => {
    // Conversion negative; payout = 1 − 3% ÷ 12% = 75% of current earnings 1,000
    const base = selectCashFlowBase(fin, history([-750, -840, -1560, 180], [2450, 4950, 4770, 3830]), 100, 0.03);
    expect(base!.basis).toBe('earnings');
    expect(base!.amount).toBeCloseTo(750, 6);
  });

  it('switches to earnings when FCF is far above earnings (advance payments)', () => {
    expect(selectCashFlowBase(fin, history([600, 600], [200, 200]), 100, 0.03)!.basis).toBe('earnings');
  });

  it('credits no more than actual cash conversion when a company keeps reinvesting', () => {
    // JX-like: FCF −35, −46, 152, 32 vs net income 37, 103, 68, 105 → conversion 103 ÷ 313 ≈ 0.33
    // ROE 25.8% would allow 1 − 3% ÷ 25.8% ≈ 88%; capped at the 33% that became cash, but never under the 40% floor
    const base = selectCashFlowBase({ ...fin, roe: 25.8 }, history([-35, -46, 152, 32], [37, 103, 68, 105]), 100, 0.03);
    expect(base!.basis).toBe('earnings');
    expect(base!.amount).toBeCloseTo(1000 * DEFAULT_ENGINE_PARAMS.dcf.minConversionCredit, 6);
    // Conversion 0.45 (between the floor and the band): credited as it is
    const mid = selectCashFlowBase({ ...fin, roe: 25.8 }, history([45, 45, 45, 45], [100, 100, 100, 100]), 100, 0.03);
    expect(mid!.amount).toBeCloseTo(1000 * 0.45, 6);
  });

  it('credits at least the floor (40%) of earnings when the conversion is near zero (Dai Nippon Printing, 2026-12-09)', () => {
    // FCF −24, −2, +60, −33 vs net income 86, 111, 111, 104 (¥bn): conversion 0.002, swings that cancel out
    const base = selectCashFlowBase({ ...fin, roe: 7.6 }, history([-24, -2, 60, -33], [86, 111, 111, 104]), 100, 0.03);
    expect(base!.basis).toBe('earnings');
    expect(base!.amount).toBeCloseTo(1000 * DEFAULT_ENGINE_PARAMS.dcf.minConversionCredit, 6);
  });

  it('keeps at least the minimum payout for low-ROE companies', () => {
    const base = selectCashFlowBase({ ...fin, roe: 4 }, history([-10], [100]), 100, 0.03);
    expect(base!.amount).toBeCloseTo(1000 * DEFAULT_ENGINE_PARAMS.dcf.minPayout, 6);
  });

  it('uses average FCF when earnings are negative, else nothing', () => {
    const loss = { freeCashFlow: null, eps: -1, roe: null };
    expect(selectCashFlowBase(loss, history([40, 60], [-5, -1]), 100, 0.03)).toEqual({ basis: 'fcf', amount: 50 });
    expect(selectCashFlowBase(loss, history([-5], [-1]), 100, 0.03)).toBeNull();
  });

  it('falls back to latest FCF ÷ earnings without history', () => {
    // FCF 900 ÷ earnings 1,000 = 0.9 → in line → 900
    expect(selectCashFlowBase({ freeCashFlow: 900, eps: 10, roe: 12 }, null, 100, 0.03)).toEqual({ basis: 'fcf', amount: 900, conversion: 0.9 });
  });
});

describe('currentEps', () => {
  const { forecastMinAnalysts } = DEFAULT_ENGINE_PARAMS.dcf;

  it('blends trailing EPS half-and-half with the analyst estimate', () => {
    expect(currentEps({ eps: 88, forwardEps: 135, forwardEpsAnalysts: 16 })).toBeCloseTo(111.5, 6);
  });

  it('ignores an estimate from too few analysts', () => {
    expect(currentEps({ eps: 88, forwardEps: 135, forwardEpsAnalysts: forecastMinAnalysts - 1 })).toBe(88);
  });

  it('uses trailing EPS alone without an estimate, and the estimate alone without EPS', () => {
    expect(currentEps({ eps: 88 })).toBe(88);
    expect(currentEps({ eps: null, forwardEps: 135, forwardEpsAnalysts: 16 })).toBe(135);
  });
});

describe('one-off gain in the analyst estimate', () => {
  it('flags an estimate above 2× trailing EPS that next year does not confirm', () => {
    // Mitsubishi Materials-like: 311 → 1,148 → 660
    expect(oneOffForecast({ eps: 311, forwardEps: 1148, nextYearEps: 660 })).toBe(true);
    expect(oneOffForecast({ eps: 311, forwardEps: 1148 })).toBe(true);
    // Takeda-like recovery that holds: 23 → 140 → 205
    expect(oneOffForecast({ eps: 23, forwardEps: 140, nextYearEps: 205 })).toBe(false);
    // Ordinary growth, and loss-makers, are not flagged
    expect(oneOffForecast({ eps: 100, forwardEps: 150, nextYearEps: 90 })).toBe(false);
    expect(oneOffForecast({ eps: -10, forwardEps: 50, nextYearEps: 20 })).toBe(false);
  });

  it('keeps a one-off estimate out of current EPS and out of the growth inputs', () => {
    const fin = { eps: 311, forwardEps: 1148, nextYearEps: 660, forwardEpsAnalysts: 5, epsGrowth: 629.7 };
    expect(currentEps(fin)).toBe(311);
    // Only revenue growth is left: 4% → 3% + 0.5 × (4% − 3%)
    const history = {
      cashFlowAnnual: [],
      incomeAnnual: [
        { period: '2024', endDate: '', revenue: 100 },
        { period: '2025', endDate: '', revenue: 104 },
        { period: '2026', endDate: '', revenue: 108.16 },
      ],
    };
    const { growthShrink } = DEFAULT_ENGINE_PARAMS.dcf;
    expect(estimateGrowthRate(fin, history)).toBeCloseTo(0.03 + growthShrink * (0.04 - 0.03), 6);
  });
});

describe('runAdvancedDCFForStock with the earnings basis', () => {
  it('does not subtract debt from earnings (already after interest)', () => {
    const overview = { ticker: '7203.T', sharesOutstanding: 100, currentPrice: 50, currency: 'JPY', financialCurrency: 'JPY' } as StockOverview;
    const financials = { freeCashFlow: -500, eps: 40, roe: 12, beta: 1, epsGrowth: 3 } as FinancialMetrics;
    const lowDebt = runAdvancedDCFForStock(overview, financials, { totalDebt: 0, cash: 0 } as BalanceSheet);
    const hugeDebt = runAdvancedDCFForStock(overview, financials, { totalDebt: 1e9, cash: 0 } as BalanceSheet);
    expect(lowDebt.cashFlowBasis).toBe('earnings');
    expect(hugeDebt.baseCase).toBe(lowDebt.baseCase);
  });
});

describe('estimateGrowthRate with analyst estimates', () => {
  it('adds the growth analysts expect this year to the median', () => {
    // Backward: EPS growth +30% (clipped to 25%). Forward: 182 → 140 = −23% (clipped to −10%)
    const g = estimateGrowthRate({ epsGrowth: 30, eps: 182, forwardEps: 140, forwardEpsAnalysts: 17 }, null);
    expect(g).toBeCloseTo(shrunk((0.25 - 0.10) / 2), 6);
  });

  it('ignores the estimate with too few analysts or no positive EPS', () => {
    expect(estimateGrowthRate({ epsGrowth: 30, eps: 182, forwardEps: 140, forwardEpsAnalysts: 1 }, null)).toBeCloseTo(shrunk(0.30), 6);
    expect(estimateGrowthRate({ epsGrowth: 30, eps: -5, forwardEps: 140, forwardEpsAnalysts: 17 }, null)).toBeCloseTo(shrunk(0.30), 6);
  });
});

describe('cash conversion above earnings', () => {
  it('is never credited above 100% of earnings', () => {
    // Conversion 1.4 is "in line" (≤ 1.5) but counts as 1.0
    const h = {
      cashFlowAnnual: [{ period: '2025', endDate: '', freeCashFlow: 140 }],
      incomeAnnual: [{ period: '2025', endDate: '', netIncome: 100 }],
    };
    expect(selectCashFlowBase({ freeCashFlow: null, eps: 10, roe: 12 }, h, 100, 0.03)).toMatchObject({ basis: 'fcf', amount: 1000 });
  });
});

describe('FCF persistently above earnings (amortisation)', () => {
  const history = (fcf: number[], ni: number[]) => ({
    cashFlowAnnual: fcf.map((v, i) => ({ period: String(2023 + i), endDate: '', freeCashFlow: v })),
    incomeAnnual: ni.map((v, i) => ({ period: String(2023 + i), endDate: '', netIncome: v })),
  });
  const fin = { freeCashFlow: null, eps: 1, roe: 5 };

  it('values on average FCF, never above the latest year', () => {
    // Takeda-like: FCF ≥ net income in all 4 years; average 471 (latest 627)
    const h = history([343, 236, 678, 627], [317, 144, 108, -152]);
    expect(persistentFcf(h)).toBeCloseTo(471, 6);
    expect(selectCashFlowBase(fin, h, 100, 0.03)).toMatchObject({ basis: 'fcf', amount: 471, persistent: true });
    // Latest year below the average → the latest year
    expect(persistentFcf(history([600, 600, 300], [100, 100, 100]))).toBe(300);
  });

  it('needs enough years, all positive and all at least net income', () => {
    expect(persistentFcf(history([600, 600], [200, 200]))).toBeNull();
    expect(persistentFcf(history([600, 150, 600], [200, 200, 200]))).toBeNull();
    expect(persistentFcf(history([600, -10, 600], [200, -50, 200]))).toBeNull();
  });

  it('is not used for insurers (earnings basis forced)', () => {
    const h = history([343, 236, 678, 627], [317, 144, 108, -152]);
    expect(selectCashFlowBase(fin, h, 100, 0.03, true)!.basis).toBe('earnings');
  });
});

describe('estimateGrowthRate with the next-year estimate', () => {
  it('adds the growth analysts expect next year (e.g. a patent expiry)', () => {
    // This year +0.9% (214 → 216), next year −20% (216 → 172.8), clipped to −10%: median ≈ −4.5%
    const g = estimateGrowthRate({ epsGrowth: null, eps: 214, forwardEps: 216, nextYearEps: 172.8, forwardEpsAnalysts: 15 }, null);
    expect(g).toBeCloseTo(shrunk((216 / 214 - 1 - 0.10) / 2), 6);
  });
});

describe('insurers use the earnings basis', () => {
  it('ignores an in-line cash conversion when forced to earnings', () => {
    const h = {
      cashFlowAnnual: [{ period: '2025', endDate: '', freeCashFlow: 100 }],
      incomeAnnual: [{ period: '2025', endDate: '', netIncome: 100 }],
    };
    const fin = { freeCashFlow: null, eps: 10, roe: 12 };
    expect(selectCashFlowBase(fin, h, 100, 0.03)!.basis).toBe('fcf');
    expect(selectCashFlowBase(fin, h, 100, 0.03, true)!.basis).toBe('earnings');
  });

  it('recognises insurer industries', () => {
    expect(isInsurer({ industry: 'Insurance - Property & Casualty' })).toBe(true);
    expect(isInsurer({ industry: 'Insurance - Life' })).toBe(true);
    expect(isInsurer({ industry: 'Banks - Regional' })).toBe(false);
  });

  it('recognises housebuilders, which are also valued on earnings', () => {
    expect(isHousebuilder({ industry: 'Residential Construction' })).toBe(true);
    expect(isHousebuilder({ industry: 'Engineering & Construction' })).toBe(false);
  });
});

describe('solveImpliedGrowth (reverse DCF)', () => {
  const base = { cashFlow: 1_000, netDebt: 0, sharesOutstanding: 100, wacc: 0.08, terminalGrowthRate: 0.02, projectionYears: 10 };
  const valueAt = (g: number) => {
    const { pvProjected, pvTerminal } = projectCashFlows(1_000, g, 0.08, 0.02, 10);
    return (pvProjected + pvTerminal) / 100;
  };

  it('finds the growth at which the DCF equals the price (round trip)', () => {
    for (const g of [-0.05, 0.03, 0.12]) {
      expect(solveImpliedGrowth({ ...base, price: valueAt(g) })!.growth).toBeCloseTo(g, 3);
    }
  });

  it('reports a bound when the price is outside what growth can explain', () => {
    expect(solveImpliedGrowth({ ...base, price: 1 })).toEqual({ growth: -0.3, bound: 'below' });
    expect(solveImpliedGrowth({ ...base, price: 1e9 })).toEqual({ growth: 0.6, bound: 'above' });
  });

  it('returns null without a positive cash flow', () => {
    expect(solveImpliedGrowth({ ...base, cashFlow: 0, price: 100 })).toBeNull();
  });
});

describe('owner earnings for growth reinvestors (5x)', () => {
  // McDonald's Japan, ¥ billions
  const cf = (endDate: string, fcf: number, capex: number, dep: number) =>
    ({ period: endDate, endDate, freeCashFlow: fcf, capitalExpenditures: capex, depreciation: dep });
  const inc = (endDate: string, netIncome: number, revenue: number) => ({ period: endDate, endDate, netIncome, revenue });
  const mcd = {
    cashFlowAnnual: [cf('2022-12-31', -4.0, -27.7, 13.9), cf('2023-12-31', 16.1, -32.4, 15.7), cf('2024-12-31', 10.7, -42.0, 17.1), cf('2025-12-31', 12.4, -40.8, 18.2)],
    incomeAnnual: [inc('2022-12-31', 19.9, 352.3), inc('2023-12-31', 25.2, 382.0), inc('2024-12-31', 32.0, 405.5), inc('2025-12-31', 33.9, 416.6)],
  };

  it('recognises investment well beyond upkeep with growing revenue', () => {
    const r = growthReinvestor(mcd)!;
    expect(r.capexToDepreciation).toBeCloseTo(142.9 / 64.9, 2);
    expect(r.revenueCagr).toBeCloseTo(0.0575, 3);
  });

  it('needs both: high capex and growing revenue', () => {
    const flat = { ...mcd, incomeAnnual: mcd.incomeAnnual.map((p) => ({ ...p, revenue: 400 })) };
    expect(growthReinvestor(flat)).toBeNull();
    const upkeep = { ...mcd, cashFlowAnnual: mcd.cashFlowAnnual.map((p) => ({ ...p, capitalExpenditures: -p.depreciation })) };
    expect(growthReinvestor(upkeep)).toBeNull();
  });

  it('charges only the reinvestment growth needs, not the conversion cap', () => {
    const fin = { freeCashFlow: null, eps: 0.281, roe: 12.94 };
    const capped = selectCashFlowBase(fin, { ...mcd, incomeAnnual: mcd.incomeAnnual.map((p) => ({ ...p, revenue: 400 })) }, 133, 0.02783)!;
    const owner = selectCashFlowBase(fin, mcd, 133, 0.02783)!;
    expect(capped.amount / (0.281 * 133)).toBeCloseTo(DEFAULT_ENGINE_PARAMS.dcf.minConversionCredit, 2); // conversion 0.32, raised to the 40% floor
    expect(owner.ownerEarnings).toBe(true);
    expect(owner.amount / (0.281 * 133)).toBeCloseTo(1 - 0.02783 / 0.1294, 3); // 0.785
    expect(selectCashFlowBase(fin, mcd, 133, 0.02783, false, true)!.ownerEarnings).toBeUndefined(); // cyclical, rail, utility
  });

  it('never applies to railways and utilities', () => {
    expect(chargesAllInvestment({ industry: 'Railroads' })).toBe(true); // JR Central
    expect(chargesAllInvestment({ industry: 'Utilities - Regulated Electric' })).toBe(true);
    expect(chargesAllInvestment({ industry: 'Restaurants' })).toBe(false);
  });
});

describe('growthEstimate: median on capped inputs (NEC, 2026-12-09)', () => {
  const period = (fields: Record<string, number | null>) => ({ period: '', endDate: '', ...fields });
  // NEC's figures (¥bn): FCF from a weak start year, revenue +2.6% a year
  const nec = {
    cashFlowAnnual: [74.4, 171.5, 193.8, 346.9].map((v) => period({ freeCashFlow: v })),
    incomeAnnual: [3313, 3477, 3423, 3583].map((v) => period({ revenue: v })),
  };

  it('flags the median when it is an input cut to the maximum', () => {
    const { max } = DEFAULT_ENGINE_PARAMS.dcf.growthInputClip;
    const g = growthEstimate({ epsGrowth: 25.3 }, nec); // FCF +67% and EPS +25.3% both cut to 25%
    expect(g.cappedMedian).toBe(true);
    expect(g.rate).toBeCloseTo(0.03 + DEFAULT_ENGINE_PARAMS.dcf.growthShrink * (max - 0.03), 10);
  });

  it('does not flag a capped input the median ignores', () => {
    // with steady analysts' estimates the median moves off the capped figures
    const g = growthEstimate({ epsGrowth: 25.3, eps: 236, forwardEps: 240.8, nextYearEps: 273.6, forwardEpsAnalysts: 5 }, nec);
    expect(g.cappedMedian).toBe(false);
    expect(estimateGrowthRate({ epsGrowth: 25.3 }, nec)).toBe(growthEstimate({ epsGrowth: 25.3 }, nec).rate);
  });
});

describe('revenue that jumps in one year is not a growth input (MS&AD, 2026-12-09)', () => {
  const period = (fields: Record<string, number | null>) => ({ period: '', endDate: '', ...fields });
  it('detects a one-year jump either way', () => {
    expect(revenueJumps([5055, 6339, 13064, 14935])).toBe(true); // MS&AD ¥bn
    expect(revenueJumps([3313, 3477, 3423, 3583])).toBe(false); // NEC
    expect(revenueJumps([1000, 600])).toBe(true);
    expect(revenueJumps([null, 1000, 1400])).toBe(false);
  });
  it('drops the revenue CAGR from the median', () => {
    const history = {
      cashFlowAnnual: [100, 105, 110, 116].map((v) => period({ freeCashFlow: v })),
      incomeAnnual: [5055, 6339, 13064, 14935].map((v) => period({ revenue: v })),
    };
    // only FCF ~5% and EPS growth 4% remain
    expect(estimateGrowthRate({ epsGrowth: 4 }, history)).toBeCloseTo(
      0.03 + DEFAULT_ENGINE_PARAMS.dcf.growthShrink * ((cagr(100, 116, 3)! + 0.04) / 2 - 0.03), 10);
  });
});

describe('netDebtForValue (CALCULATIONS §5.4)', () => {
  it('never takes debt off: the cash flows are already after interest', () => {
    expect(netDebtForValue('fcf', { totalDebt: 900, cash: 300 })).toBe(0);
  });

  it('adds net cash on the cash-flow basis only', () => {
    expect(netDebtForValue('fcf', { totalDebt: 100, cash: 400 })).toBe(-300);
    expect(netDebtForValue('earnings', { totalDebt: 100, cash: 400 })).toBe(0);
    expect(netDebtForValue('earnings', { totalDebt: 900, cash: 300 })).toBe(0);
  });

  it('adds nothing when the debt is unknown', () => {
    expect(netDebtForValue('fcf', { totalDebt: null, cash: 300 })).toBe(0);
  });

  it('gives an indebted company the value of the same company without debt; net cash adds its amount per share', () => {
    const overview = { ticker: '5020.T', sharesOutstanding: 100, currentPrice: 50, currency: 'JPY', financialCurrency: 'JPY' } as StockOverview;
    const financials = { freeCashFlow: 3_600, eps: 40, roe: 12, beta: 1, epsGrowth: 3 } as FinancialMetrics;
    const indebted = runAdvancedDCFForStock(overview, financials, { totalDebt: 5_000, cash: 1_000 } as BalanceSheet);
    const noDebt = runAdvancedDCFForStock(overview, financials, { totalDebt: 0, cash: 0 } as BalanceSheet);
    const netCash = runAdvancedDCFForStock(overview, financials, { totalDebt: 0, cash: 1_000 } as BalanceSheet);
    expect(indebted.cashFlowBasis).toBe('fcf');
    expect(indebted.baseCase).toBe(noDebt.baseCase);
    expect(netCash.baseCase! - noDebt.baseCase!).toBeCloseTo(1_000 / 100, 1);
    // The reverse DCF uses the same rule
    expect(indebted.impliedGrowthRate).toBe(noDebt.impliedGrowthRate);
  });
});

describe('netDebtOf (unknown debt)', () => {
  it('is debt minus cash when the debt is known', () => {
    expect(netDebtOf({ totalDebt: 900, cash: 300 })).toBe(600);
    expect(netDebtOf({ totalDebt: 0, cash: 300 })).toBe(-300);
  });

  it('is 0 when the debt is unknown: the cash is not added either', () => {
    expect(netDebtOf({ totalDebt: null, cash: 300 })).toBe(0);
  });

  it('values a company with unknown debt below the same company read as debt-free', () => {
    const overview = { ticker: '7203.T', sharesOutstanding: 100, currentPrice: 50, currency: 'JPY', financialCurrency: 'JPY' } as StockOverview;
    // FCF 90% of earnings: the cash-flow basis, where net debt counts
    const financials = { freeCashFlow: 3_600, eps: 40, roe: 12, beta: 1, epsGrowth: 3 } as FinancialMetrics;
    const unknown = runAdvancedDCFForStock(overview, financials, { totalDebt: null, cash: 1_000 } as BalanceSheet);
    const debtFree = runAdvancedDCFForStock(overview, financials, { totalDebt: 0, cash: 1_000 } as BalanceSheet);
    const noCash = runAdvancedDCFForStock(overview, financials, { totalDebt: 0, cash: 0 } as BalanceSheet);
    expect(unknown.cashFlowBasis).toBe('fcf');
    expect(unknown.baseCase).toBeLessThan(debtFree.baseCase!);
    expect(unknown.baseCase).toBe(noCash.baseCase);
  });
});
