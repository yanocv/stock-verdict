import { describe, it, expect } from 'vitest';
import { evaluateBuffett } from './buffettScore';
import type { FinancialMetrics } from '@/types';

const strongMetrics: FinancialMetrics = {
  eps: 10,
  roe: 22,
  netProfitMargin: 18,
  peRatio: 15,
  psRatio: 2,
  pegRatio: 1.5,
  pbRatio: 2,
  debtToEquity: 0.3,
  currentRatio: 2.5,
  freeCashFlow: 500_000,
  operatingMargin: 20,
  revenueGrowth: 12,
  epsGrowth: 15,
  dividendYield: 2.5,
  payoutRatio: 30,
  beta: 0.8,
};

const weakMetrics: FinancialMetrics = {
  eps: -2,
  roe: 5,
  netProfitMargin: -3,
  peRatio: 50,
  psRatio: 8,
  pegRatio: 5,
  pbRatio: 6,
  debtToEquity: 2.5,
  currentRatio: 0.7,
  freeCashFlow: -100_000,
  operatingMargin: 3,
  revenueGrowth: -5,
  epsGrowth: -10,
  dividendYield: 0,
  payoutRatio: null,
  beta: 2.2,
};

// Fair value 120, buy-below 90 (75%)
const cheap = { fairValue: 120, currentPrice: 80, market: 'US' as const };
const pricey = { fairValue: 120, currentPrice: 110, market: 'US' as const };

describe('evaluateBuffett', () => {
  it('returns BUY for a good business priced below buy-below', () => {
    const result = evaluateBuffett(strongMetrics, cheap);
    expect(result.lens).toBe('buffett');
    expect(result.recommendation).toBe('BUY');
    expect(result.checks).toHaveLength(6);
    expect(result.buyBelow).toBeCloseTo(90, 6);
  });

  it('returns WAIT for a good business priced above buy-below', () => {
    expect(evaluateBuffett(strongMetrics, pricey).recommendation).toBe('WAIT');
    expect(evaluateBuffett(strongMetrics, { ...cheap, fairValue: null }).recommendation).toBe('WAIT');
  });

  it('returns AVOID for a weak business, even when cheap', () => {
    expect(evaluateBuffett(weakMetrics, cheap).recommendation).toBe('AVOID');
  });

  it('uses a 10% ROE bar for Japanese stocks and 15% for US stocks', () => {
    const m = { ...strongMetrics, roe: 12 };
    expect(evaluateBuffett(m, { ...cheap, market: 'JP' }).checks[0]).toMatchObject({ label: 'ROE > 10%', passed: true });
    expect(evaluateBuffett(m, cheap).checks[0]).toMatchObject({ label: 'ROE > 15%', passed: false });
  });

  it('returns WAIT for a middling business (3 of 6) even when cheap', () => {
    const midMetrics: FinancialMetrics = {
      ...strongMetrics,
      roe: 12,            // fails ROE > 15%
      debtToEquity: 0.8,  // fails D/E < 0.5
      operatingMargin: 10, // fails operating margin > 15%
    };
    expect(evaluateBuffett(midMetrics, cheap).recommendation).toBe('WAIT');
  });

  it('shows N/A for D/E value when debtToEquity is null', () => {
    const result = evaluateBuffett({ ...strongMetrics, debtToEquity: null }, cheap);
    expect(result.checks.find((c) => c.label === 'Debt/Equity < 0.5')?.value).toBe('N/A');
  });

  it('summary mentions the number of passed checks', () => {
    expect(evaluateBuffett(strongMetrics, cheap).summary).toMatch(/\d\/6/);
  });
});
