import type { FinancialMetrics, InvestorVerdict, InvestorCheck } from '@/types';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';
import { lensVerdict } from '@/lib/scoring/lensVerdict';

/**
 * Evaluates a stock through Warren Buffett's lens: a good business (returns on
 * equity, low debt, margins, cash) bought below its value. The value is the
 * verdict's own fair value (one estimate for the whole page); buy-below is
 * `lenses.buffettBuyBelowFactor` of it. The ROE bar is lower for Japanese
 * stocks (`lenses.buffettRoeMinJp`): 15% is a US standard, while the TOPIX
 * average is about 9% and the TSE's target 8%.
 */
export function evaluateBuffett(
  metrics: FinancialMetrics,
  opts: { fairValue: number | null; currentPrice: number; market: 'JP' | 'US' }
): InvestorVerdict {
  const p = DEFAULT_ENGINE_PARAMS.lenses;
  const checks: InvestorCheck[] = [];

  // 1. Return on equity
  const roeMin = opts.market === 'JP' ? p.buffettRoeMinJp : p.buffettRoeMin;
  const roe = metrics.roe ?? 0;
  checks.push({
    label: `ROE > ${roeMin}%`,
    passed: roe > roeMin,
    value: `${roe.toFixed(1)}%`,
    threshold: `> ${roeMin}%`,
    explanation:
      opts.market === 'JP'
        ? 'Return on equity well above the Japanese average (~9%) indicates consistent profitability.'
        : 'Return on equity above 15% indicates consistent profitability and competitive advantage.',
  });

  // 2. Debt-to-Equity < 0.5
  const de = metrics.debtToEquity ?? Infinity;
  checks.push({
    label: 'Debt/Equity < 0.5',
    passed: de < 0.5,
    value: de === Infinity ? 'N/A' : de.toFixed(2),
    threshold: '< 0.5',
    explanation: 'Low debt means financial resilience and flexibility for capital allocation.',
  });

  // 3. Positive EPS (proxy for owner earnings)
  const eps = metrics.eps ?? 0;
  checks.push({
    label: 'Positive EPS',
    passed: eps > 0,
    value: eps.toFixed(2),
    threshold: '> 0',
    explanation: 'Positive earnings per share signals the company consistently generates profit.',
  });

  // 4. Net profit margin > 10%
  const npm = metrics.netProfitMargin ?? 0;
  checks.push({
    label: 'Net profit margin > 10%',
    passed: npm > 10,
    value: `${npm.toFixed(1)}%`,
    threshold: '> 10%',
    explanation: 'High net profit margins indicate pricing power and operational efficiency.',
  });

  // 5. Positive free cash flow
  const fcf = metrics.freeCashFlow ?? 0;
  checks.push({
    label: 'Positive free cash flow',
    passed: fcf > 0,
    value: fcf > 0 ? 'Positive' : 'Negative',
    threshold: '> 0',
    explanation: 'Free cash flow is the lifeblood Buffett calls "owner earnings".',
  });

  // 6. Moat indicator: operating margin > 15%
  const opMargin = metrics.operatingMargin ?? 0;
  checks.push({
    label: 'Operating margin > 15% (moat proxy)',
    passed: opMargin > 15,
    value: `${opMargin.toFixed(1)}%`,
    threshold: '> 15%',
    explanation: 'Sustained high operating margins often signal a durable competitive moat.',
  });

  const fairValue = opts.fairValue;
  const buyBelow = fairValue !== null ? fairValue * p.buffettBuyBelowFactor : null;
  const passedCount = checks.filter((c) => c.passed).length;
  const bullish = checks.filter((c) => c.passed).map((c) => c.label);
  const bearish = checks.filter((c) => !c.passed).map((c) => c.label);

  return {
    lens: 'buffett',
    recommendation: lensVerdict(checks, opts.currentPrice, buyBelow),
    fairValue,
    buyBelow,
    checks,
    summary: `Buffett analysis: ${passedCount}/${checks.length} checks passed. ${bullish.length > 0 ? `Strengths: ${bullish.join(', ')}.` : ''} ${bearish.length > 0 ? `Concerns: ${bearish.join(', ')}.` : ''}`,
  };
}
