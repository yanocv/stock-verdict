import type { DataWarning, DataWarningCode, FinancialHistory, FinancialMetrics } from '@/types';
import { latestAnnual, trailingTwelveMonths, type RatioCheck } from './ownRatios';
import { DEFAULT_ENGINE_PARAMS, type EngineParams } from '@/lib/scoring/params';

/**
 * Data warnings (owner, 2026-12-03; ENGINE_SPEC §10.3 step 5u, CALCULATIONS
 * §6.4a). A figure that looks wrong blocks a BUY: the stock is WAIT with the
 * reason until the figure is confirmed. They only ever move BUY → WAIT.
 *
 * - **Sources far apart**: our EPS, P/B or share count and Yahoo's are more
 *   than `dataWarnings.blockRatio` (1.5×) apart, or of opposite sign. Smaller
 *   gaps (above the 10% of the display check, CALCULATIONS §2.1) are mostly
 *   timing — our 12-month EPS includes the latest quarter, Yahoo's often not
 *   yet — and are shown but don't block.
 * - **Profit mostly one-off**: unusual items after tax (Yahoo's
 *   totalUnusualItems − their tax effect: gains on sale of shares or land,
 *   impairments) are more than `dataWarnings.oneOffShare` (half) of net
 *   income over the same 12 months, and positive. Not "net income above
 *   operating income": that also catches recurring income from affiliates
 *   and interest (Toyota, the trading houses, Nintendo). Profit with an
 *   operating loss is handled by P15 (no fair value).
 * - **Free cash flow unknown** (non-financials): capital expenditure missing
 *   from the statements (JAL, JR West), so the cash checks can't be made.
 */
export function findDataWarnings(input: {
  checks: RatioCheck[];
  financials: Pick<FinancialMetrics, 'freeCashFlow'>;
  history: Pick<FinancialHistory, 'incomeAnnual' | 'incomeQuarterly'> | null | undefined;
  financialCompany: boolean;
  params?: EngineParams;
}): DataWarning[] {
  const p = (input.params ?? DEFAULT_ENGINE_PARAMS).dataWarnings;
  const warnings: DataWarning[] = [];

  const sources: [RatioCheck['key'], DataWarningCode][] = [
    ['eps', 'eps-sources'],
    ['pbRatio', 'book-value-sources'],
    ['sharesOutstanding', 'shares-sources'],
  ];
  for (const [key, code] of sources) {
    const c = input.checks.find((x) => x.key === key);
    if (c && sourcesFarApart(c.ours, c.yahoo, p.blockRatio)) {
      warnings.push({ code, ours: c.ours, yahoo: c.yahoo });
    }
  }

  const oneOff = oneOffShare(input.history);
  if (oneOff !== null && oneOff.share > p.oneOffShare) {
    warnings.push({ code: 'one-off-profit', ours: oneOff.unusual, yahoo: oneOff.netIncome });
  }
  if (!input.financialCompany && input.financials.freeCashFlow === null) {
    warnings.push({ code: 'fcf-unknown' });
  }
  return warnings;
}

/** Both known, and of opposite sign (zero counts as no sign) or more than `ratio` × apart. */
export function sourcesFarApart(a: number | null, b: number | null, ratio: number): boolean {
  if (a === null || b === null || !Number.isFinite(a) || !Number.isFinite(b)) {return false;}
  if (a === 0 && b === 0) {return false;}
  if (a * b <= 0) {return true;}
  const [lo, hi] = [Math.min(Math.abs(a), Math.abs(b)), Math.max(Math.abs(a), Math.abs(b))];
  return hi > lo * ratio;
}

/**
 * Unusual items after tax as a share of net income, over the same 12 months:
 * the last four quarters when every one reports both, otherwise the latest
 * annual statement. Null when unknown or net income ≤ 0.
 */
export function oneOffShare(
  history: Pick<FinancialHistory, 'incomeAnnual' | 'incomeQuarterly'> | null | undefined
): { unusual: number; netIncome: number; share: number } | null {
  const pairs = [
    [trailingTwelveMonths(history?.incomeQuarterly, (q) => q.unusualItems), trailingTwelveMonths(history?.incomeQuarterly, (q) => q.netIncome)],
    [latestAnnual(history?.incomeAnnual, (q) => q.unusualItems), latestAnnual(history?.incomeAnnual, (q) => q.netIncome)],
  ] as const;
  for (const [u, ni] of pairs) {
    if (u && ni && u.endDate === ni.endDate) {
      return ni.value > 0 ? { unusual: u.value, netIncome: ni.value, share: u.value / ni.value } : null;
    }
  }
  return null;
}
