import type { FinancialHistory, FinancialMetrics } from '@/types';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';

/**
 * Corrects quote fields that contradict the company's own statements.
 *
 * Free cash flow: replaces Yahoo's last-12-month figure with the latest
 * annual statement figure when one exists. The quote field is unreliable: TDK
 * showed −¥34B against +¥209B in its annual statement, MHI ¥1,057B against
 * ¥290B (Nov 2026). Scores and lens checks that read `freeCashFlow` then
 * use the reported number.
 */
export function completeFinancials(
  financials: FinancialMetrics,
  history: Pick<FinancialHistory, 'cashFlowAnnual'> & Partial<Pick<FinancialHistory, 'incomeAnnual' | 'balanceAnnual'>> | null | undefined,
  quote?: { sharesOutstanding: number; currentPrice: number }
): FinancialMetrics {
  const latestFcf = latestValue(history?.cashFlowAnnual ?? [], (p) => p.freeCashFlow);
  let result = latestFcf === undefined ? financials : { ...financials, freeCashFlow: latestFcf };

  // EPS: Yahoo's trailing figure can be stale or wrong, e.g. right after a
  // stock split (Tokio Marine 15:1, Sep 2026: −¥4.29 vs +¥19 from its
  // statements). When it contradicts the latest annual statement (opposite
  // sign, or more than 2× off), use net income ÷ shares and recompute P/E.
  // A statement row whose own diluted EPS has the opposite sign to its net
  // income contradicts itself (Takeda FY2026: net income −¥152B, diluted EPS
  // +¥119.64), so it is not used to override anything.
  const latestIncome = [...(history?.incomeAnnual ?? [])]
    .sort((a, b) => new Date(b.endDate).getTime() - new Date(a.endDate).getTime())
    .find((p) => typeof p.netIncome === 'number' && Number.isFinite(p.netIncome));
  const netIncome = latestIncome?.netIncome ?? undefined;
  const rowEps = latestIncome?.epsDiluted;
  const rowConsistent =
    typeof rowEps !== 'number' || !Number.isFinite(rowEps) || rowEps === 0 || netIncome === 0 ||
    Math.sign(rowEps) === Math.sign(netIncome ?? 0);
  if (netIncome !== undefined && netIncome !== null && rowConsistent && quote && quote.sharesOutstanding > 0) {
    const statementEps = netIncome / quote.sharesOutstanding;
    const yahooEps = financials.eps;
    const contradicts =
      yahooEps === null ||
      Math.sign(yahooEps) !== Math.sign(statementEps) ||
      (statementEps !== 0 && (yahooEps / statementEps > 2 || yahooEps / statementEps < 0.5));
    if (contradicts) {
      result = {
        ...result,
        eps: statementEps,
        peRatio: statementEps > 0 && quote.currentPrice > 0 ? quote.currentPrice / statementEps : null,
      };
      // Yahoo's quarterly EPS growth and ROE come from the same distorted
      // 12-month figures (Mitsubishi Materials, Dec 2026: a one-off gain gave
      // EPS ¥1,189 vs ¥311 in the statement, +630% growth and ROE 22% vs 5.5%).
      // Growth isn't used (kept for display only); ROE = statement net income
      // ÷ latest shareholder equity. Not when Yahoo's EPS was simply missing.
      if (yahooEps !== null) {
        const equity = latestValue(history?.balanceAnnual ?? [], (p) => p.shareholderEquity);
        result = {
          ...result,
          quarterlyEpsGrowth: financials.epsGrowth,
          epsGrowth: null,
          roe: equity !== undefined && equity > 0 ? (netIncome / equity) * 100 : result.roe,
        };
      }
    }
  }
  return result;
}

/** Most recent finite value of a statement field (by period end date). */
function latestValue<T extends { endDate: string }>(
  periods: T[],
  pick: (p: T) => number | null | undefined
): number | undefined {
  return [...periods]
    .sort((a, b) => new Date(b.endDate).getTime() - new Date(a.endDate).getTime())
    .map(pick)
    .find((v): v is number => typeof v === 'number' && Number.isFinite(v));
}

/**
 * One growth figure for the whole page. Yahoo's `earningsGrowth` compares a
 * single quarter with the same quarter a year ago (JX Advanced Metals +85.8%,
 * Nov 2026, while annual EPS was flat to analysts), so it can't drive PEG,
 * the Lynch fair value or growth points. Replaces `epsGrowth` with the DCF's
 * conservative growth estimate (percent), keeps Yahoo's figure as
 * `quarterlyEpsGrowth` for display, and recomputes PEG the way Lynch did for
 * dividend payers: P/E ÷ (growth + dividend yield). PEG is a growth-stock
 * measure, so it is null (neutral in scoring) below `lynch.minGrowthPct`
 * growth, or when P/E isn't positive; Toyota at P/E 10 and 1.9% growth
 * would otherwise be penalised as "PEG 5". Call after the DCF, which still
 * takes Yahoo's figure as one clipped input among several.
 */
export function withSustainableGrowth(financials: FinancialMetrics, growthRate: number | null | undefined): FinancialMetrics {
  const growthPct = typeof growthRate === 'number' && Number.isFinite(growthRate) ? growthRate * 100 : null;
  const pe = financials.peRatio;
  const appliesToGrowth = growthPct !== null && growthPct >= DEFAULT_ENGINE_PARAMS.lynch.minGrowthPct;
  return {
    ...financials,
    quarterlyEpsGrowth: financials.quarterlyEpsGrowth !== undefined ? financials.quarterlyEpsGrowth : financials.epsGrowth,
    epsGrowth: growthPct,
    pegRatio:
      pe !== null && pe > 0 && appliesToGrowth ? pe / (growthPct + Math.max(0, financials.dividendYield ?? 0)) : null,
  };
}
