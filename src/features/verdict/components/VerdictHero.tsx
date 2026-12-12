'use client';

import { useTranslations } from 'next-intl';
import { Building2 } from 'lucide-react';
import type { StockVerdictResponse } from '@/types';
import type { PositionSize } from '@/lib/portfolio/positionSize';
import { formatSavedDate } from '@/lib/demo/savedDate';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatMoney } from '@/utils/format';
import { LYNCH_CATEGORY_KEY } from '../constants';
import { DataNotes } from './DataNotes';
import { DividendLine } from './DividendLine';
import { FairValueBlock } from './FairValueBlock';
import { FallingPlan } from './FallingPlan';
import { VerdictBadge } from './VerdictBadge';
import { WatchlistButton } from './WatchlistButton';

/** Top of the stock page: company, price, verdict, fair value and exit levels */
export function VerdictHero({ data, positionSize }: { data: StockVerdictResponse; positionSize: PositionSize | null }) {
  const t = useTranslations('common');
  const { overview, verdict, financials, technicalIndicators } = data;
  const currency = overview.currency;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div>
            <CardTitle className="text-2xl flex items-center gap-2">
              {overview.name}
              <span className="text-muted-foreground text-base font-normal">({overview.ticker})</span>
            </CardTitle>
            <CardDescription className="flex items-center gap-2 mt-1">
              <Building2 className="h-3.5 w-3.5" />
              {[overview.sector, overview.industry, overview.exchange].filter(Boolean).join(' · ')}
            </CardDescription>
          </div>

          <div className="text-right flex flex-col items-end gap-2">
            {data.savedAsOf && (
              <span className="text-xs font-medium rounded-full bg-info text-primary px-2.5 py-0.5">
                {t('savedDataAsOf', { date: formatSavedDate(data.savedAsOf) })}
              </span>
            )}
            <div className="text-3xl font-bold">{formatMoney(overview.currentPrice, currency)}</div>
            <div className="text-xs text-muted-foreground">
              {t('weekRange')}: {formatMoney(overview.fiftyTwoWeekLow, currency)} – {formatMoney(overview.fiftyTwoWeekHigh, currency)}
            </div>
            {data.decisionPrice.date && (
              <div className="text-xs text-muted-foreground max-w-[16rem]">
                {t('decisionPriceNote', { date: data.decisionPrice.date, price: formatMoney(data.decisionPrice.price, currency) })}
              </div>
            )}
            <WatchlistButton ticker={overview.ticker} name={overview.name} />
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <div className="flex flex-wrap items-center gap-4 p-4 rounded-lg bg-muted/50">
          <VerdictBadge recommendation={verdict.recommendation} className="text-lg px-4 py-1" />

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-4 text-sm">
              <span>
                {t('score')}: <span className="font-bold text-base">{verdict.scores.overall}/10</span>
              </span>
              <span>
                {t('confidence')}: <span className="font-bold text-base">{verdict.confidence}%</span>
              </span>
              <span className="text-muted-foreground">{t(LYNCH_CATEGORY_KEY[verdict.lynchCategory])}</span>
            </div>
            {verdict.fallingKnife && (
              <FallingPlan
                sma50={technicalIndicators?.sma50 ?? null}
                sma200={technicalIndicators?.sma200 ?? null}
                size={positionSize}
                currency={currency}
              />
            )}
            <DataNotes data={data} />
          </div>

          <FairValueBlock data={data} positionSize={positionSize} />
        </div>

        <DividendLine financials={financials} currency={currency} />
      </CardContent>
    </Card>
  );
}
