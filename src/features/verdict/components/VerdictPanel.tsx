'use client';

import Link from 'next/link';
import { Calculator } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { StockVerdictResponse } from '@/types';
import type { PositionSize } from '@/lib/portfolio/positionSize';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { simulatorHref } from '@/constants/routes';
import { exitPlanApplies } from '@/utils/exitPlan';
import { LYNCH_CATEGORY_KEY } from '../constants';
import { verdictSummary } from '../utils';
import { DataNotes } from './DataNotes';
import { DividendLine } from './DividendLine';
import { ExitPlan } from './ExitPlan';
import { FallingPlan } from './FallingPlan';
import { PositionSizeLine } from './PositionSizeLine';
import { PriceValueBar } from './PriceValueBar';
import { VerdictBadge } from './VerdictBadge';
import { WatchlistButton } from './WatchlistButton';

const strong = (chunks: React.ReactNode) => <strong className="font-semibold text-foreground">{chunks}</strong>;

/**
 * The verdict panel (Figma 01, Stock check · wide): verdict, score and
 * confidence, the one-line summary (fixed rule, CALCULATIONS §7.2), price and
 * value, exit plan, dividend, data notes, then watchlist and simulator.
 * Right of the page from 1,024 px, on top below that.
 */
export function VerdictPanel({ data, positionSize }: { data: StockVerdictResponse; positionSize: PositionSize | null }) {
  const t = useTranslations('common');
  const { overview, verdict, technicalIndicators, financials } = data;
  const currency = overview.currency;
  const price = data.decisionPrice.price;
  const summary = verdictSummary({
    price,
    fairValue: verdict.fairValue,
    trendVsSma50: technicalIndicators?.trendVsSma50 ?? null,
    trendVsSma200: technicalIndicators?.trendVsSma200 ?? null,
    financialsScore: verdict.scores.financials,
    healthScore: verdict.scores.health,
  });

  return (
    <Card className="flex flex-col gap-5 p-5 md:p-6">
      <div className="flex items-center gap-4">
        <VerdictBadge recommendation={verdict.recommendation} size="lg" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-note text-muted-foreground">
            {t.rich('panelScoreLine', {
              score: verdict.scores.overall.toFixed(1),
              confidence: verdict.confidence,
              b: (chunks) => <strong className="text-heading font-bold text-foreground">{chunks}</strong>,
              s: strong,
            })}
          </p>
          <p className="text-caption text-subtle-foreground">
            {/* Each part stays on one line (a date never breaks at its hyphens on a phone, #31) */}
            {[t(LYNCH_CATEGORY_KEY[verdict.lynchCategory]), data.decisionPrice.date && t('panelCloseOf', { date: data.decisionPrice.date })]
              .filter(Boolean)
              .map((part, i) => (
                <span key={i} className="whitespace-nowrap">
                  {i > 0 && ' · '}
                  {part}
                </span>
              ))}
          </p>
        </div>
      </div>

      <p className="text-body text-muted-foreground">
        {/* No space between the two: English and Portuguese start the second sentence with one, Japanese doesn't use one */}
        {t.rich('summaryPrice', { gap: summary.gap, pct: summary.pct, trend: summary.trend, b: strong })}
        {t('summaryQuality', { quality: summary.quality, problem: summary.problem })}
      </p>

      <PriceValueBar data={data} />

      {verdict.fallingKnife && (
        <FallingPlan sma50={technicalIndicators?.sma50 ?? null} sma200={technicalIndicators?.sma200 ?? null} size={positionSize} currency={currency} />
      )}

      {verdict.exitLevels && (
        <div className="border-t pt-5">
          <ExitPlan levels={verdict.exitLevels} price={price} currency={currency} />
        </div>
      )}
      {positionSize && verdict.recommendation === 'BUY' && <PositionSizeLine size={positionSize} currency={currency} />}

      {financials.dividendPerShare != null && (
        <div className="border-t pt-4">
          <DividendLine financials={financials} currency={currency} />
        </div>
      )}

      <DataNotes data={data} />

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {/* Local watchlist until accounts exist (#32); then LoginPrompt takes its place for visitors */}
        <WatchlistButton ticker={overview.ticker} name={overview.name} />
        <Button variant="outline" size="lg" asChild>
          <Link
            href={simulatorHref({
              ticker: overview.ticker,
              currency: currency === 'USD' ? 'USD' : 'JPY',
              buy: String(overview.currentPrice),
              // Sell at take-profit 1 only while the plan fits a buy at today's price (CALCULATIONS §6.5a)
              ...(verdict.exitLevels && exitPlanApplies(verdict.exitLevels, price) ? { sell: String(Math.round(verdict.exitLevels.takeProfit1 * 100) / 100) } : {}),
              ...(positionSize?.status === 'ok' && positionSize.shares > 0 ? { shares: String(positionSize.shares) } : {}),
            })}
          >
            <Calculator aria-hidden />
            {t('panelSimulate')}
          </Link>
        </Button>
      </div>
      <p className="-mt-2.5 text-caption text-subtle-foreground">{t('panelWatchlistLocal')}</p>
    </Card>
  );
}
