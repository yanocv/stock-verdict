import type { FinancialHistory, FinancialMetrics } from '@/types';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';
import { trailingTwelveMonths } from './ownRatios';
import { oneOffForecast } from './dcfAdvanced';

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
  history: Pick<FinancialHistory, 'cashFlowAnnual'> & Partial<Pick<FinancialHistory, 'incomeAnnual' | 'incomeQuarterly' | 'balanceAnnual'>> | null | undefined,
  quote?: { sharesOutstanding: number; currentPrice: number }
): FinancialMetrics {
  const latestFcf = latestValue(history?.cashFlowAnnual ?? [], (p) => p.freeCashFlow);
  // Cash-flow statements exist but no year has a free cash flow: capex is
  // missing (mapCashFlow). Yahoo's quote figure is the same unreliable source
  // (TDK, Aeon −¥543B including its bank's lending), so FCF stays unknown.
  const statementsWithoutFcf =
    latestFcf === undefined && (history?.cashFlowAnnual ?? []).some((p) => typeof p.operatingCashFlow === 'number');
  let result: FinancialMetrics =
    latestFcf !== undefined
      ? { ...financials, freeCashFlow: latestFcf }
      : statementsWithoutFcf
        ? { ...financials, freeCashFlow: null }
        : financials;

  // Trailing 12-month EPS, our own (since 2026-12-03): sum of the last four
  // quarters' net income ÷ shares, when four consecutive quarters exist and
  // are at least as recent as the latest annual statement. Otherwise Yahoo's
  // trailing EPS. Either one is then checked against the annual statement.
  const ttmNetIncome = trailingTwelveMonths(history?.incomeQuarterly, (p) => p.netIncome);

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
  const ttmIsCurrent =
    ttmNetIncome !== null && (!latestIncome || new Date(ttmNetIncome.endDate).getTime() >= new Date(latestIncome.endDate).getTime());
  let trailingEps = financials.eps;
  if (ttmIsCurrent && quote && quote.sharesOutstanding > 0) {
    trailingEps = ttmNetIncome!.value / quote.sharesOutstanding;
    result = {
      ...result,
      eps: trailingEps,
      peRatio: trailingEps > 0 && quote.currentPrice > 0 ? quote.currentPrice / trailingEps : null,
      epsBasis: 'ttm',
    };
  } else {
    result = { ...result, epsBasis: 'yahoo' };
  }
  const rowEps = latestIncome?.epsDiluted;
  const rowConsistent =
    typeof rowEps !== 'number' || !Number.isFinite(rowEps) || rowEps === 0 || netIncome === 0 ||
    Math.sign(rowEps) === Math.sign(netIncome ?? 0);
  if (netIncome !== undefined && netIncome !== null && rowConsistent && quote && quote.sharesOutstanding > 0) {
    const statementEps = netIncome / quote.sharesOutstanding;
    const contradicts =
      trailingEps === null ||
      Math.sign(trailingEps) !== Math.sign(statementEps) ||
      (statementEps !== 0 && (trailingEps / statementEps > 2 || trailingEps / statementEps < 0.5));
    // Our own 12-month figure is newer than the annual statement, so a big gap
    // is often a real change (Renesas back from a loss year, Yamaha Motor
    // recovering). Since 2026-12-09 it is kept when the analysts' estimate is
    // closer to it than to the annual figure. Otherwise (a one-off quarter:
    // Idemitsu, Mitsubishi Materials; or no analysts to judge) the annual
    // statement is used as before. Yahoo's agreement proves nothing: its
    // trailing EPS usually contains the same one-off quarter.
    const keepTtm =
      contradicts && trailingEps !== null && result.epsBasis === 'ttm' &&
      ttmBeatsAnnual(trailingEps, statementEps, financials);
    if (contradicts && !keepTtm) {
      result = {
        ...result,
        eps: statementEps,
        peRatio: statementEps > 0 && quote.currentPrice > 0 ? quote.currentPrice / statementEps : null,
        epsBasis: 'annual',
      };
      // Yahoo's quarterly EPS growth and ROE come from the same distorted
      // 12-month figures (Mitsubishi Materials, Dec 2026: a one-off gain gave
      // EPS ¥1,189 vs ¥311 in the statement, +630% growth and ROE 22% vs 5.5%).
      // Growth isn't used (kept for display only); ROE = statement net income
      // ÷ latest shareholder equity. Not when Yahoo's EPS was simply missing.
      if (trailingEps !== null) {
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
  const paidPerShare = dividendPaidPerShare(history, quote?.sharesOutstanding);
  if (paidPerShare !== null) {
    result = { ...result, dividendPerSharePaid: paidPerShare };
    const previousPaid = dividendPaidPerShare(history, quote?.sharesOutstanding, 1);
    result = { ...result, ...reconcileDividend(result.dividendPerShare, paidPerShare, previousPaid) };
  }
  return result;
}

export type DividendStatus = NonNullable<FinancialMetrics['dividendStatus']>;

/**
 * Yahoo's annual dividend rate against the dividends actually paid
 * (cash-flow statement ÷ shares), owner 2026-12-07 (ENGINE_SPEC 5y):
 *
 * - within `dividends.mismatchRatio` (1.25×) → `agree`;
 * - Yahoo higher by up to `dividends.replaceRatio` (2×) **and** the paid
 *   amount rose from the year before → `raised`: the paid figure lags (a year
 *   pays last year's year-end dividend; McDonald's Japan ¥64 vs ¥49 paid,
 *   ¥42 the year before). Yahoo's rate is kept, no warning;
 * - more than 2× apart, Yahoo higher, and the paid amount itself rose at
 *   least `dividends.fastRaise` (1.5×) in a year → also `raised`: a dividend
 *   growing that fast outruns the lagging paid figure (Fujikura ¥3.8 → ¥6.6
 *   → ¥11 → ¥27 paid, Yahoo ¥61.67);
 * - otherwise more than 2× apart → the **lower** of the two is used, so a
 *   wrong rate never inflates the yield (Credit Saison: Yahoo ¥350 vs ¥125
 *   paid, the company's own dividend ¥130; Sumitomo Pharma: Yahoo ¥30, no
 *   dividend paid). `replaced` when the paid figure replaced Yahoo's
 *   (`dividendPerShareYahoo` keeps Yahoo's), `disagree` when Yahoo's was the
 *   lower one;
 * - otherwise (or exactly one of them zero) → `disagree`: shown with a warning.
 */
export function reconcileDividend(
  yahoo: number | null | undefined,
  paid: number | null,
  previousPaid: number | null = null
): Pick<FinancialMetrics, 'dividendPerShare' | 'dividendStatus' | 'dividendPerShareYahoo'> | Record<string, never> {
  if (yahoo === null || yahoo === undefined || paid === null) {return {};}
  if (yahoo === 0 || paid === 0) {return { dividendStatus: yahoo === paid ? 'agree' : 'disagree' };}
  const { mismatchRatio, replaceRatio, fastRaise } = DEFAULT_ENGINE_PARAMS.dividends;
  const ratio = Math.max(yahoo, paid) / Math.min(yahoo, paid);
  if (ratio <= mismatchRatio) {return { dividendStatus: 'agree' };}
  const growth = previousPaid !== null && previousPaid > 0 ? paid / previousPaid : null;
  if (ratio > replaceRatio) {
    if (paid >= yahoo) {return { dividendStatus: 'disagree' };}
    return growth !== null && growth >= fastRaise
      ? { dividendStatus: 'raised' }
      : { dividendPerShare: paid, dividendStatus: 'replaced', dividendPerShareYahoo: yahoo };
  }
  const rising = growth !== null && growth > 1;
  return { dividendStatus: yahoo > paid && rising ? 'raised' : 'disagree' };
}

/**
 * Dividends paid in the latest annual cash-flow statement ÷ shares
 * outstanding: our own figure to compare with Yahoo's annual dividend rate.
 * It lags by up to a year (a fiscal year pays last year's year-end dividend
 * plus this year's interim) and uses today's share count, so it is a check,
 * not the headline figure. Null when the statement has no dividends line.
 */
export function dividendPaidPerShare(
  history: Pick<FinancialHistory, 'cashFlowAnnual'> | null | undefined,
  sharesOutstanding: number | undefined,
  /** 0 = latest year with a dividends line, 1 = the one before, … */
  yearsBack = 0
): number | null {
  if (!sharesOutstanding || sharesOutstanding <= 0) {return null;}
  const paid = [...(history?.cashFlowAnnual ?? [])]
    .sort((a, b) => new Date(b.endDate).getTime() - new Date(a.endDate).getTime())
    .map((p) => p.dividendsPaid)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v))[yearsBack];
  return paid === undefined ? null : Math.abs(paid) / sharesOutstanding;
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

/**
 * When our 12-month EPS and the latest annual EPS contradict: true when the
 * 12-month figure is closer to the analysts' current-year estimate (at least
 * `dcf.forecastMinAnalysts` analysts); false without enough analysts, and
 * when the estimate itself is a one-off measured against the annual figure
 * (`oneOffForecast`: Sapporo, Dec 2026, ¥783 against ¥50 the year before,
 * with the gain from selling its real-estate business in both the quarters
 * and the estimate).
 */
export function ttmBeatsAnnual(
  ttmEps: number,
  annualEps: number,
  estimate: Partial<Pick<FinancialMetrics, 'forwardEps' | 'forwardEpsAnalysts' | 'nextYearEps'>>
): boolean {
  const { forwardEps, forwardEpsAnalysts, nextYearEps } = estimate;
  if (typeof forwardEps !== 'number' || !Number.isFinite(forwardEps)) {return false;}
  if ((forwardEpsAnalysts ?? 0) < DEFAULT_ENGINE_PARAMS.dcf.forecastMinAnalysts) {return false;}
  if (oneOffForecast({ eps: annualEps, forwardEps, nextYearEps })) {return false;}
  return Math.abs(ttmEps - forwardEps) < Math.abs(annualEps - forwardEps);
}
