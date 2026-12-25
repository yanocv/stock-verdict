import type { BalanceSheet, FinancialHistory, FinancialMetrics, InvestorVerdict, InvestorCheck } from '@/types';
import { grahamNumber } from '@/lib/formulas/valuation';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';
import { lensVerdict } from '@/lib/scoring/lensVerdict';

/**
 * Evaluates a stock through Benjamin Graham's lens: cheap and safe.
 * Graham's principles, with his 1940s–70s thresholds modernised
 * (owner, 2026-12-03; ENGINE_SPEC §10.5):
 * - P/E below the sector's fair P/E instead of a fixed 15
 * - balance sheet: net cash, or current ratio above `lenses.grahamCurrentRatioMin`
 *   (his 2.0 predates modern working-capital management)
 * - earnings stability: a profit in each of the last `lenses.grahamStableYears` years
 * - TSE reform signal (Japan): price below book value with ROE ≥ `lenses.tseRoeMin`;
 *   listed, and counted as a passed check, only when it applies
 * Fair value and buy-below are both the Graham number √(22.5 × EPS × book value
 * per share): it is already his maximum price (P/E 15 × P/B 1.5).
 */
export function evaluateGraham(
  metrics: FinancialMetrics,
  balanceSheet: BalanceSheet,
  priceData: { currentPrice: number; sharesOutstanding?: number },
  opts: {
    history?: Pick<FinancialHistory, 'incomeAnnual'> | null;
    /** Sector's fair P/E (benchmarks); 15 when unknown */
    fairPe?: number;
    /** False when lens values are meaningless (currency mismatch, non-operating profit) */
    valuesUsable?: boolean;
  } = {}
): InvestorVerdict {
  const p = DEFAULT_ENGINE_PARAMS.lenses;
  const checks: InvestorCheck[] = [];
  const { currentPrice, sharesOutstanding = 0 } = priceData;
  const fairPe = opts.fairPe ?? 15;

  // 1. P/E below the sector's fair P/E
  const pe = metrics.peRatio ?? Infinity;
  checks.push({
    label: `P/E below sector fair (${fairPe})`,
    passed: pe > 0 && pe < fairPe,
    value: pe === Infinity ? 'N/A' : pe.toFixed(1),
    threshold: `< ${fairPe}`,
    explanation: "Graham's fixed P/E 15 was set for 1940s–70s markets; the sector's fair P/E is today's equivalent.",
  });

  // 2. P/B < 1.5
  const pb = metrics.pbRatio ?? Infinity;
  checks.push({
    label: 'P/B Ratio < 1.5',
    passed: pb > 0 && pb < 1.5,
    value: pb === Infinity ? 'N/A' : pb.toFixed(2),
    threshold: '< 1.5',
    explanation: 'Buying near book value provides a margin of safety on assets.',
  });

  // 3. Balance sheet: net cash, or a current ratio above the bar. Net cash
  // needs a known debt figure: unknown debt is not "no debt"
  const hasNetCash = balanceSheet.totalDebt !== null && balanceSheet.cash - balanceSheet.totalDebt > 0;
  const cr = metrics.currentRatio;
  const crMin = p.grahamCurrentRatioMin;
  checks.push({
    label: `Net cash or current ratio > ${crMin}`,
    passed: hasNetCash || (cr !== null && cr > crMin),
    value: hasNetCash ? 'Net cash' : cr !== null ? cr.toFixed(2) : 'N/A',
    threshold: `net cash or > ${crMin}`,
    explanation: 'Graham required a strong balance sheet; his current ratio of 2.0 predates modern working-capital management.',
  });

  // 4. Positive EPS
  const eps = metrics.eps ?? 0;
  checks.push({
    label: 'Positive EPS',
    passed: eps > 0,
    value: eps.toFixed(2),
    threshold: '> 0',
    explanation: 'The company must be profitable now.',
  });

  // 5. Earnings stability: a profit in each of the last N annual statements
  const years = p.grahamStableYears;
  const incomes = [...(opts.history?.incomeAnnual ?? [])]
    .sort((a, b) => new Date(a.endDate).getTime() - new Date(b.endDate).getTime())
    .map((r) => r.netIncome)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
    .slice(-years);
  const losses = incomes.filter((v) => v <= 0).length;
  checks.push({
    label: `Profit in each of the last ${years} years`,
    passed: incomes.length >= years && losses === 0,
    value: incomes.length < years ? 'N/A' : `${incomes.length - losses}/${incomes.length}`,
    threshold: `${years}/${years}`,
    explanation: 'Graham asked for stable earnings over many years, not one good year.',
  });

  // 6. Dividend record (paying dividends)
  const divYield = metrics.dividendYield ?? 0;
  checks.push({
    label: 'Pays dividends',
    passed: divYield > 0,
    value: `${divYield.toFixed(2)}%`,
    threshold: '> 0%',
    explanation: 'Graham favored companies with a consistent dividend payment history.',
  });

  // Bonus (listed only when it applies): below book value with decent ROE,
  // the situation the TSE has pushed companies to fix since 2023
  const roe = metrics.roe;
  if (pb > 0 && pb < 1 && roe !== null && roe >= p.tseRoeMin) {
    checks.push({
      label: `Below book value with ROE ≥ ${p.tseRoeMin}% (TSE reform)`,
      passed: true,
      value: `P/B ${pb.toFixed(2)}, ROE ${roe.toFixed(1)}%`,
      threshold: `P/B < 1, ROE ≥ ${p.tseRoeMin}%`,
      explanation: 'The Tokyo Stock Exchange asks companies trading below book value to fix it, a possible catalyst.',
    });
  }

  // Graham Number: book value per share = equity ÷ shares, else price ÷ P/B
  const priceToBook = metrics.pbRatio;
  const bvps =
    balanceSheet.shareholderEquity > 0 && sharesOutstanding > 0
      ? balanceSheet.shareholderEquity / sharesOutstanding
      : priceToBook !== null && priceToBook > 0 && currentPrice > 0
        ? currentPrice / priceToBook
        : null;
  const fairValue = opts.valuesUsable !== false && eps > 0 && bvps !== null ? grahamNumber(eps, bvps) : null;
  const buyBelow = fairValue;

  const passedCount = checks.filter((c) => c.passed).length;
  const bullish = checks.filter((c) => c.passed).map((c) => c.label);
  const bearish = checks.filter((c) => !c.passed).map((c) => c.label);

  return {
    lens: 'graham',
    recommendation: lensVerdict(checks, currentPrice, buyBelow),
    fairValue,
    buyBelow,
    checks,
    summary: `Graham analysis: ${passedCount}/${checks.length} checks passed. ${bullish.length > 0 ? `Strengths: ${bullish.join(', ')}.` : ''} ${bearish.length > 0 ? `Concerns: ${bearish.join(', ')}.` : ''}`,
  };
}
