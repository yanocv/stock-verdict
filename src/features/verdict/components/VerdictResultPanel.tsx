'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { StockVerdictResponse } from '@/types';
import { VerdictBadge } from './VerdictBadge';
import { formatSavedDate } from '@/lib/demo/savedDate';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { ScoreBreakdown } from './ScoreBreakdown';
import { InvestorLensCard } from './InvestorLensCard';
import { NewsPanel } from './NewsPanel';
import { MacroCalendarPanel } from './MacroCalendarPanel';
import { FinancialStatementsPanel } from './FinancialStatementsPanel';
import { PriceChart } from './PriceChart';
import { HowItWorksPanel } from './HowItWorksPanel';
import { VerdictExplanationPanel } from './VerdictExplanationPanel';
import { WatchlistButton } from './WatchlistButton';
import { AINarrativeCard } from './AINarrativeCard';
import { AnalystConsensusCard } from './AnalystConsensusCard';
import { TechnicalSignalsCard } from './TechnicalSignalsCard';
import { DCFSensitivityCard } from './DCFSensitivityCard';
import { KnownEventsCard } from './KnownEventsCard';
import { CompanyDriversCard } from './CompanyDriversCard';
import { DurabilityCard } from './DurabilityCard';
import type { DataWarning, ExitLevels } from '@/types';
import type { CheckedRatio } from '@/lib/formulas/ownRatios';
import type { NoValueReason } from '@/lib/formulas/fairValue';
import type { PositionSize } from '@/lib/portfolio/positionSize';
import { simulatorHref } from '@/constants/routes';
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  DollarSign,
  BarChart3,
  Building2,
} from 'lucide-react';

interface VerdictResultPanelProps {
  data: StockVerdictResponse;
  /** "Your size" from the user's portfolio, on a BUY (5c step 2); null when not available */
  positionSize?: PositionSize | null;
}

function formatCurrency(value: number | null, currency: string): string {
  if (value === null) {return 'N/A';}
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: currency === 'JPY' ? 'JPY' : 'USD',
    minimumFractionDigits: currency === 'JPY' ? 0 : 2,
    maximumFractionDigits: currency === 'JPY' ? 0 : 2,
  }).format(value);
}

/** Dividends per share can be fractions of a yen (Tokio Marine ¥15.67), so keep up to 2 decimals */
function formatDividend(value: number, currency: string): string {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: currency === 'JPY' ? 'JPY' : 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatPct(value: number | null): string {
  if (value === null) {return 'N/A';}
  return `${value.toFixed(1)}%`;
}

function formatNum(value: number | null, decimals: number = 2): string {
  if (value === null) {return 'N/A';}
  return value.toFixed(decimals);
}


/** One line per data warning (CALCULATIONS §6.4a) */
/**
 * Exit plan as price levels (ENGINE_SPEC 5z option A). Levels only, in the
 * user's own terms, never "sell now" (FIEA); a level the price is already
 * above is marked as reached.
 */
/** Card text for each reason there is no fair value (CALCULATIONS §5.9) */
const NO_VALUE_TEXT: Record<NoValueReason, string> = {
  'currency-mismatch': 'noValueCurrency',
  'non-operating-earnings': 'noValueNonOperating',
  'no-profit-or-cash': 'noValueNoProfit',
  'debt-exceeds-value': 'noValueDebt',
  'roe-too-low': 'noValueRoe',
  'missing-data': 'noValueMissing',
};

function ExitPlan({ levels, price, currency, t }: {
  levels: ExitLevels;
  price: number;
  currency: string;
  t: (key: string, values?: Record<string, string | number>) => string;
}) {
  const pct = (v: number) => Math.round(v * 100);
  const reached = (level: number) => (price >= level ? ` (${t('exitReached')})` : '');
  return (
    <div className="mt-2 max-w-xs text-xs text-muted-foreground">
      <p className="font-medium">{t('exitPlanTitle')}</p>
      <p>
        {t('exitTakeProfit1', { share: pct(levels.firstShare), price: formatCurrency(levels.takeProfit1, currency) })}
        {reached(levels.takeProfit1)}
      </p>
      <p>
        {t('exitTakeProfit2', {
          step: pct(levels.takeProfit2 / levels.takeProfit1 - 1),
          share: pct(levels.secondShareOfRest),
          price: formatCurrency(levels.takeProfit2, currency),
        })}
        {reached(levels.takeProfit2)}
      </p>
      <p>{t('exitTrailing')}</p>
      <p>{t('exitStopLoss', { pct: pct(1 - levels.stopLoss / price), price: formatCurrency(levels.stopLoss, currency) })}</p>
    </div>
  );
}

function PositionSizeLine({ size, currency, t }: {
  size: PositionSize;
  currency: string;
  t: (key: string, values?: Record<string, string | number>) => string;
}) {
  const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
  if (size.status === 'no-rate') {
    return null;
  }
  return (
    <div className="mt-2 max-w-xs text-xs text-muted-foreground">
      <p className="font-medium">{t('sizeTitle')}</p>
      {size.status === 'no-portfolio' ? (
        <p>{t('sizeNoPortfolio')}</p>
      ) : size.shares === 0 ? (
        <p>{t('sizeBelowLot', { lot: size.lot, risk: pct(size.riskPerTradePct) })}</p>
      ) : (
        <>
          <p>
            {t('sizeShares', {
              shares: size.shares.toLocaleString(),
              cost: formatCurrency(size.cost, currency),
              stop: Math.round(size.stopPct * 100),
              sized: Math.round(size.sizingStopPct * 1000) / 10,
              loss: formatCurrency(size.lossToStopJpy, 'JPY'),
              lossPct: pct(size.lossPct),
              risk: pct(size.riskPerTradePct),
            })}
          </p>
          {size.limitedBy === 'stock-cap' && <p>{t('sizeCapped')}</p>}
        </>
      )}
      {size.status === 'ok' && size.heldShares > 0 && <p>{t('sizeHeld', { held: size.heldShares.toLocaleString() })}</p>}
    </div>
  );
}

function FallingPlan({ sma50, sma200, size, currency, t }: {
  sma50: number | null;
  sma200: number | null;
  size: PositionSize | null;
  currency: string;
  t: (key: string, values?: Record<string, string | number>) => string;
}) {
  const steps = size?.status === 'ok' ? size.steps : null;
  const part = (i: number) =>
    steps && steps[i] !== undefined ? t('fallingPartShares', { shares: steps[i].toLocaleString() }) : t('fallingPartThird');
  // Later steps wait for the price to climb back over its averages, lower one first
  const levels = [
    { key: 'fallingStep50', level: sma50 },
    { key: 'fallingStep200', level: sma200 },
  ].filter((x): x is { key: string; level: number } => x.level !== null).sort((a, b) => a.level - b.level);
  const oneLot = steps !== null && steps.length === 1;
  return (
    <div className="mt-1 max-w-md text-xs">
      <p className="font-medium text-amber-600">{t('fallingKnife')}</p>
      {oneLot ? (
        <p className="text-muted-foreground">{t('fallingOneLot', { shares: steps[0]!.toLocaleString() })}</p>
      ) : (
        <div className="text-muted-foreground">
          <p>{t('fallingStepsTitle')}</p>
          <p>{t('fallingStepNow', { part: part(0) })}</p>
          {levels.map((l, i) =>
            steps && steps[i + 1] === undefined ? null : (
              <p key={l.key}>
                {t(l.key, { n: i + 2, level: formatCurrency(l.level, currency), part: part(i + 1) })}
              </p>
            )
          )}
          <p>{t('fallingStepsNote')}</p>
        </div>
      )}
    </div>
  );
}

function dataWarningText(w: DataWarning, t: (key: string, values?: Record<string, string | number>) => string): string {
  const fix = (v: number | null | undefined, digits = 2) => (v == null ? '—' : v.toFixed(digits));
  const millions = (v: number | null | undefined) => (v == null ? '—' : `${(v / 1e6).toLocaleString(undefined, { maximumFractionDigits: 0 })}M`);
  switch (w.code) {
    case 'eps-sources':
      return t('dataWarning_eps', { ours: fix(w.ours), yahoo: fix(w.yahoo) });
    case 'book-value-sources':
      return t('dataWarning_bookValue', { ours: fix(w.ours), yahoo: fix(w.yahoo) });
    case 'shares-sources':
      return t('dataWarning_shares', { ours: millions(w.ours), yahoo: millions(w.yahoo) });
    case 'one-off-profit':
      return t('dataWarning_oneOff', { pct: w.ours != null && w.yahoo ? Math.round((w.ours / w.yahoo) * 100) : '—' });
    case 'fcf-unknown':
      return t('dataWarning_fcf');
    case 'too-good':
      return t('dataWarning_tooGood', { ratio: w.ours != null && w.yahoo ? (w.ours / w.yahoo).toFixed(1) : '—' });
  }
}
export function VerdictResultPanel({ data, positionSize = null }: VerdictResultPanelProps) {
  const t = useTranslations('common');
  const { overview, financials, verdict, investorVerdicts, news, macroData, calendarData, financialHistory, priceHistory, analystConsensus, technicalIndicators, dcfAnalysis, fairValueEstimate } = data;
  const currency = overview.currency;
  // Yahoo's figure, shown only when it disagrees with ours (DATA_PLAN.md §3)
  const yahooIfDifferent = (key: CheckedRatio, format: (v: number | null) => string): string | null => {
    const check = data.dataChecks?.find((c) => c.key === key);
    return check?.disagree ? format(check.yahoo) : null;
  };
  const sharesCheck = data.dataChecks?.find((c) => c.key === 'sharesOutstanding');

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      {/* ── Hero Card ── */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div>
              <CardTitle className="text-2xl flex items-center gap-2">
                {overview.name}
                <span className="text-muted-foreground text-base font-normal">
                  ({overview.ticker})
                </span>
              </CardTitle>
              <CardDescription className="flex items-center gap-2 mt-1">
                <Building2 className="h-3.5 w-3.5" />
                {overview.sector}
                {overview.industry ? ` · ${overview.industry}` : ''}
                {' · '}
                {overview.exchange}
              </CardDescription>
            </div>

            <div className="text-right flex flex-col items-end gap-2">
              {data.savedAsOf && (
                <span className="text-xs font-medium rounded-full bg-info text-primary px-2.5 py-0.5">
                  {t('savedDataAsOf', { date: formatSavedDate(data.savedAsOf) })}
                </span>
              )}
              <div className="text-3xl font-bold">
                {formatCurrency(overview.currentPrice, currency)}
              </div>
              <div className="text-xs text-muted-foreground">
                {t('weekRange')}: {formatCurrency(overview.fiftyTwoWeekLow, currency)} –{' '}
                {formatCurrency(overview.fiftyTwoWeekHigh, currency)}
              </div>
              {data.decisionPrice.date && (
                <div className="text-xs text-muted-foreground max-w-[16rem]">
                  {t('decisionPriceNote', {
                    date: data.decisionPrice.date,
                    price: formatCurrency(data.decisionPrice.price, currency),
                  })}
                </div>
              )}
              <WatchlistButton ticker={overview.ticker} name={overview.name} />
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {/* Verdict summary row */}
          <div className="flex flex-wrap items-center gap-4 p-4 rounded-lg bg-muted/50">
            <VerdictBadge recommendation={verdict.recommendation} className="text-lg px-4 py-1" />

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-4 text-sm">
                <span>
                  {t('score')}:{' '}
                  <span className="font-bold text-base">{verdict.scores.overall}/10</span>
                </span>
                <span>
                  {t('confidence')}:{' '}
                  <span className="font-bold text-base">{verdict.confidence}%</span>
                </span>
                <span className="text-muted-foreground">
                  {verdict.lynchCategory}
                </span>
              </div>
              {verdict.fallingKnife && (
                <FallingPlan
                  sma50={technicalIndicators?.sma50 ?? null}
                  sma200={technicalIndicators?.sma200 ?? null}
                  size={positionSize}
                  currency={currency}
                  t={t}
                />
              )}
              {verdict.missingData.length > 0 && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {t('missingData', { fields: verdict.missingData.join(', ') })}
                </p>
              )}
              {verdict.dataWarnings && verdict.dataWarnings.length > 0 && (
                <div className="mt-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                  <p className="font-medium">{t('dataWarningsTitle')}</p>
                  <ul className="mt-1 list-disc pl-4">
                    {verdict.dataWarnings.map((w) => (
                      <li key={w.code}>{dataWarningText(w, t)}</li>
                    ))}
                  </ul>
                </div>
              )}
              {data.filingCorrections && data.filingCorrections.length > 0 && (
                <div className="mt-2 rounded-md border bg-background p-2 text-xs text-muted-foreground">
                  <p className="font-medium text-foreground">
                    {t('filingFixTitle', { date: data.filingCorrections[0]!.periodEnd.slice(0, 10), source: data.filingCorrections[0]!.source === 'SEC' ? 'SEC 10-K' : 'EDINET' })}
                  </p>
                  <ul className="mt-1 list-disc pl-4">
                    {data.filingCorrections.map((c) => (
                      <li key={c.field}>
                        {t('filingFixRow', {
                          field: t(`filingFixField_${c.field}`),
                          filing: formatCurrency(c.filing, currency),
                          yahoo: c.yahoo == null ? '—' : formatCurrency(c.yahoo, currency),
                        })}
                        {c.quarterAdjusted ? ` ${t('filingFixQuarter')}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {verdict.fairValue === null && fairValueEstimate.noValueReason && (
              <div className="max-w-xs text-right text-sm">
                <div className="font-medium">{t('noFairValueTitle')}</div>
                <div className="text-xs text-muted-foreground">{t(NO_VALUE_TEXT[fairValueEstimate.noValueReason])}</div>
              </div>
            )}

            {verdict.fairValue !== null && (
              <div className="text-right text-sm">
                <div>
                  {t('fairValue')}:{' '}
                  <span className="font-semibold">
                    {formatCurrency(verdict.fairValue, currency)}
                  </span>
                </div>
                {fairValueEstimate.bear !== null && fairValueEstimate.bull !== null && (
                  <div className="text-xs text-muted-foreground">
                    {t('fairValueRange')}: {formatCurrency(fairValueEstimate.bear, currency)} –{' '}
                    {formatCurrency(fairValueEstimate.bull, currency)}
                  </div>
                )}
                {verdict.suggestedBuyPrice !== null && (
                  <div className="text-muted-foreground">
                    {t('buyBelow')}:{' '}
                    {formatCurrency(verdict.suggestedBuyPrice, currency)}
                  </div>
                )}
                {verdict.exitLevels && (
                  <ExitPlan levels={verdict.exitLevels} price={data.decisionPrice.price} currency={currency} t={t} />
                )}
                {positionSize && verdict.recommendation === 'BUY' && <PositionSizeLine size={positionSize} currency={currency} t={t} />}
                <Link
                  href={simulatorHref({
                    ticker: overview.ticker,
                    currency: currency === 'USD' ? 'USD' : 'JPY',
                    buy: String(overview.currentPrice),
                    ...(verdict.exitLevels ? { sell: String(Math.round(verdict.exitLevels.takeProfit1 * 100) / 100) } : {}),
                    ...(positionSize?.status === 'ok' && positionSize.shares > 0 ? { shares: String(positionSize.shares) } : {}),
                  })}
                  className="mt-1 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
                >
                  {t('simCardLink')}
                </Link>
                {dcfAnalysis.cyclical && (
                  <div className="mt-1 max-w-xs text-xs text-muted-foreground">
                    {dcfAnalysis.cyclical.average !== null && dcfAnalysis.cyclical.years !== null && dcfAnalysis.cyclical.eps !== null
                      ? t(dcfAnalysis.cyclical.basis === 'average' ? 'cyclicalNoteAverage' : 'cyclicalNoteTrailing', {
                          years: dcfAnalysis.cyclical.years,
                          eps: formatDividend(dcfAnalysis.cyclical.eps, currency),
                          average: formatDividend(dcfAnalysis.cyclical.average, currency),
                        })
                      : t('cyclicalNoteShort')}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Dividend per share for a full year, with the statement figure as a cross-check */}
          {financials.dividendPerShare != null && (
            <div className="mt-3 text-sm">
              {financials.dividendPerShare > 0 ? (
                <span>
                  {t('dividendPerYear', {
                    perShare: formatDividend(financials.dividendPerShare, currency),
                    per100: formatDividend(financials.dividendPerShare * 100, currency),
                  })}
                  {financials.dividendYield !== null && (
                    <span className="text-muted-foreground"> · {t('dividendYieldShort')} {formatPct(financials.dividendYield)}</span>
                  )}
                </span>
              ) : (
                <span>{t('noDividend')}</span>
              )}
              {financials.dividendPerSharePaid != null && (
                <div className="text-xs text-muted-foreground">
                  {t('dividendPaidCheck', { amount: formatDividend(financials.dividendPerSharePaid, currency) })}
                </div>
              )}
              {financials.dividendStatus === 'raised' && (
                <div className="text-xs text-muted-foreground">{t('dividendRaisedNote')}</div>
              )}
              {financials.dividendStatus === 'replaced' && financials.dividendPerShareYahoo != null && (
                <div className="text-xs font-medium text-amber-600">
                  {t('dividendReplaced', { yahoo: formatDividend(financials.dividendPerShareYahoo, currency) })}
                </div>
              )}
              {financials.dividendStatus === 'disagree' && (
                <div className="text-xs font-medium text-amber-600">{t('dividendMismatch')}</div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Main Tabbed Layout ── */}
      <Tabs defaultValue="overview">
          <TabsList className="flex-wrap h-auto gap-1">
            <TabsTrigger value="overview">{t('tabOverview')}</TabsTrigger>
            <TabsTrigger value="why">{t('tabWhyVerdict')}</TabsTrigger>
            <TabsTrigger value="chart">{t('tabChart')}</TabsTrigger>
            <TabsTrigger value="financials">{t('tabFinancials')}</TabsTrigger>
            <TabsTrigger value="macro">{t('tabMarketNews')}</TabsTrigger>
            <TabsTrigger value="how">{t('tabHowItWorks')}</TabsTrigger>
          </TabsList>

        {/* ── Overview Tab ── */}
        <TabsContent value="overview" className="space-y-6 mt-4">
          {/* AI Narrative */}
          {data.aiNarrative && <AINarrativeCard narrative={data.aiNarrative} />}
          {data.research && <KnownEventsCard research={data.research} />}
          {data.durability && <DurabilityCard durability={data.durability} />}
          {data.drivers && <CompanyDriversCard drivers={data.drivers} />}

          {/* Reasons & Score */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-3">
              <CardTitle className="text-base">{t('analysis')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {verdict.reasons.bullish.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-green-600 flex items-center gap-1 mb-2">
                      <TrendingUp className="h-4 w-4" /> {t('bullish')}
                    </h4>
                    <ul className="space-y-1">
                      {verdict.reasons.bullish.map((r) => (
                        <li key={r} className="text-sm text-muted-foreground flex items-start gap-2">
                          <span className="text-green-600 mt-1">+</span> {r}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {verdict.reasons.bearish.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-red-600 flex items-center gap-1 mb-2">
                      <TrendingDown className="h-4 w-4" /> {t('bearish')}
                    </h4>
                    <ul className="space-y-1">
                      {verdict.reasons.bearish.map((r) => (
                        <li key={r} className="text-sm text-muted-foreground flex items-start gap-2">
                          <span className="text-red-600 mt-1">−</span> {r}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {verdict.reasons.bullish.length === 0 &&
                  verdict.reasons.bearish.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      <AlertTriangle className="h-4 w-4 inline mr-1" />
                      {t('insufficientData')}
                    </p>
                  )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-1">
                  <BarChart3 className="h-4 w-4" /> {t('scoreBreakdown')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScoreBreakdown scores={verdict.scores} />
              </CardContent>
            </Card>
          </div>

          {/* Key Metrics */}
          <Card>
            <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-1">
                  <DollarSign className="h-4 w-4" /> {t('keyMetrics')}
                </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 text-sm">
                <MetricItem label="P/E" value={formatNum(financials.peRatio, 1)} yahoo={yahooIfDifferent('peRatio', (v) => formatNum(v, 1))} />
                <MetricItem label="P/S" value={formatNum(financials.psRatio, 1)} yahoo={yahooIfDifferent('psRatio', (v) => formatNum(v, 1))} />
                <MetricItem label="P/B" value={formatNum(financials.pbRatio, 2)} yahoo={yahooIfDifferent('pbRatio', (v) => formatNum(v, 2))} />
                <MetricItem label="PEG" value={formatNum(financials.pegRatio, 2)} />
                <MetricItem
                  label={financials.epsBasis ? `EPS (${t(`epsBasis_${financials.epsBasis}`)})` : 'EPS'}
                  value={formatNum(financials.eps, 2)}
                  yahoo={yahooIfDifferent('eps', (v) => formatNum(v, 2))}
                />
                <MetricItem label="ROE" value={formatPct(financials.roe)} yahoo={yahooIfDifferent('roe', formatPct)} />
                <MetricItem label="Op. Margin" value={formatPct(financials.operatingMargin)} yahoo={yahooIfDifferent('operatingMargin', formatPct)} />
                <MetricItem label="Net Margin" value={formatPct(financials.netProfitMargin)} yahoo={yahooIfDifferent('netProfitMargin', formatPct)} />
                <MetricItem label="D/E" value={formatNum(financials.debtToEquity, 2)} yahoo={yahooIfDifferent('debtToEquity', (v) => formatNum(v, 2))} />
                <MetricItem label="Current Ratio" value={formatNum(financials.currentRatio, 2)} yahoo={yahooIfDifferent('currentRatio', (v) => formatNum(v, 2))} />
                <MetricItem label="Div. Yield" value={formatPct(financials.dividendYield)} yahoo={yahooIfDifferent('dividendYield', formatPct)} />
                <MetricItem label="Beta" value={formatNum(financials.beta, 2)} yahoo={yahooIfDifferent('beta', (v) => formatNum(v, 2))} />
              </div>
              <p className="mt-3 text-xs text-muted-foreground">{t('ownRatiosNote')}</p>
              {sharesCheck?.disagree && (
                <p className="mt-1 text-xs font-medium text-amber-600">
                  {t('sharesMismatch', {
                    quote: Math.round(sharesCheck.yahoo ?? 0).toLocaleString(),
                    statement: Math.round(sharesCheck.ours ?? 0).toLocaleString(),
                  })}
                </p>
              )}
            </CardContent>
          </Card>

          {/* Investor Lenses */}
          <div>
            <h2 className="text-lg font-semibold mb-3">{t('investorLenses')}</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <InvestorLensCard verdict={investorVerdicts.buffett} />
              <InvestorLensCard verdict={investorVerdicts.graham} />
              <InvestorLensCard verdict={investorVerdicts.lynch} />
            </div>
          </div>

          {/* Analyst Consensus + Technical Signals */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <AnalystConsensusCard
              consensus={analystConsensus}
              currentPrice={overview.currentPrice}
              currency={currency}
            />
            <TechnicalSignalsCard
              indicators={technicalIndicators}
              currentPrice={overview.currentPrice}
              currency={currency}
            />
          </div>

          {/* DCF Sensitivity Table */}
          <DCFSensitivityCard
            dcf={dcfAnalysis}
            currentPrice={overview.currentPrice}
            currency={currency}
          />
        </TabsContent>

        {/* ── Why This Verdict Tab ── */}
        <TabsContent value="why" className="mt-4">
          <VerdictExplanationPanel verdict={verdict} investorVerdicts={investorVerdicts} />
        </TabsContent>

        {/* ── Chart Tab ── */}
        <TabsContent value="chart" className="mt-4">
          <PriceChart data={priceHistory} currency={currency} ticker={overview.ticker} />
        </TabsContent>

        {/* ── Financials Tab ── */}
        <TabsContent value="financials" className="mt-4">
          <FinancialStatementsPanel history={financialHistory} currency={currency} />
        </TabsContent>

        {/* ── Market & News Tab ── */}
        <TabsContent value="macro" className="space-y-6 mt-4">
          <MacroCalendarPanel
            macroData={macroData}
            calendarData={calendarData}
            currency={currency}
          />
          {news.length > 0 && <NewsPanel articles={news} />}
        </TabsContent>

        {/* ── How It Works Tab ── */}
        <TabsContent value="how" className="mt-4">
          <HowItWorksPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function MetricItem({ label, value, yahoo }: { label: string; value: string; yahoo?: string | null }) {
  return (
    <div>
      <div className="text-muted-foreground text-xs">{label}</div>
      <div className="font-semibold">{value}</div>
      {yahoo && <div className="text-xs text-amber-600">Yahoo: {yahoo}</div>}
    </div>
  );
}