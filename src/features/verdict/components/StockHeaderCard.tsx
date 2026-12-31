'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { StockVerdictResponse } from '@/types';
import { formatSavedDate } from '@/lib/demo/savedDate';
import { DataBadge } from '@/components/common/DataBadge';
import { Card } from '@/components/ui/card';
import { companyName } from '@/utils/companyName';
import { formatMoney } from '@/utils/format';
import { PriceChart } from './PriceChart';

/**
 * Top of the main column (Figma 01, Stock check · wide): company, ticker,
 * sector and market; the verdict's price with its close date and the 52-week
 * range; then the price chart, always visible.
 */
export function StockHeaderCard({ data }: { data: StockVerdictResponse }) {
  const t = useTranslations('common');
  const locale = useLocale();
  const { overview } = data;
  const currency = overview.currency;

  return (
    <Card className="flex flex-col gap-5 p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-title">
            {companyName(overview.ticker, overview.name, locale)} <span className="text-heading font-medium text-subtle-foreground">{overview.ticker}</span>
          </h1>
          <p className="text-note text-muted-foreground">{[overview.sector, overview.industry, overview.exchange].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="flex flex-col items-start gap-1 sm:items-end">
          {data.savedAsOf && <DataBadge type="saved">{t('savedDataBadge', { date: formatSavedDate(data.savedAsOf) })}</DataBadge>}
          <p className="text-[28px] leading-9 font-bold tracking-[-0.01em] tabular-nums">{formatMoney(data.decisionPrice.price, currency)}</p>
          <p className="text-caption text-subtle-foreground">
            {[
              data.decisionPrice.date && t('headerClose', { date: data.decisionPrice.date }),
              t('headerWeeks', { low: formatMoney(overview.fiftyTwoWeekLow, currency), high: formatMoney(overview.fiftyTwoWeekHigh, currency) }),
            ].filter(Boolean).join(' · ')}
          </p>
        </div>
      </div>
      <PriceChart data={data.priceHistory} currency={currency} fairValue={data.verdict.fairValue} />
    </Card>
  );
}
