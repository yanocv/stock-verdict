'use client';

import { FileText } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { StockVerdictResponse } from '@/types';
import { formatMoney, formatPerShare } from '@/utils/format';
import { NO_VALUE_TEXT } from '../constants';
import { valueBar } from '../utils';

/**
 * Price and value (Figma 01, Stock check · wide): a bar from cheap to dear
 * (green up to buy-below, amber up to fair value, red above), our fair value
 * with its bear–bull range, and the price; the three numbers underneath.
 * Without a fair value: why not, and what is missing (Not enough data).
 */
export function PriceValueBar({ data }: { data: StockVerdictResponse }) {
  const t = useTranslations('common');
  const { verdict, fairValueEstimate, dcfAnalysis, overview } = data;
  const currency = overview.currency;
  const price = data.decisionPrice.price;
  const bar = valueBar({ price, fairValue: verdict.fairValue, buyBelow: verdict.suggestedBuyPrice, bear: fairValueEstimate.bear, bull: fairValueEstimate.bull });

  if (!bar || verdict.fairValue === null) {
    return (
      <div className="flex items-start gap-3 rounded-md bg-subtle p-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-wait text-wait-foreground">
          <FileText className="size-4" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <p className="text-label uppercase text-subtle-foreground">{t('noValueCode')}</p>
          <p className="text-subheading font-semibold">{t('noFairValueTitle')}</p>
          {fairValueEstimate.noValueReason && <p className="text-note text-muted-foreground">{t(NO_VALUE_TEXT[fairValueEstimate.noValueReason])}</p>}
          {verdict.missingData.length > 0 && (
            <p className="text-caption text-subtle-foreground">{t('missingData', { fields: verdict.missingData.join(' · ') })}</p>
          )}
        </div>
      </div>
    );
  }

  const buyBelow = bar.buyBelow ?? 0;
  const { cyclical } = dcfAnalysis;
  return (
    <div className="flex flex-col gap-3">
      <div className="relative h-5" aria-hidden>
        <div className="absolute inset-x-0 top-1/2 flex h-1.5 -translate-y-1/2 overflow-hidden rounded-full">
          <span className="bg-buy" style={{ width: `${buyBelow}%` }} />
          <span className="bg-wait" style={{ width: `${bar.fairValue - buyBelow}%` }} />
          <span className="flex-1 bg-avoid" />
        </div>
        {bar.range && (
          <span className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-chart-range/70" style={{ left: `${bar.range.from}%`, width: `${bar.range.to - bar.range.from}%` }} />
        )}
        <span className="absolute top-0 h-5 w-0.5 -translate-x-1/2 bg-chart-fair" style={{ left: `${bar.fairValue}%` }} />
        <span
          className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-foreground bg-card"
          style={{ left: `${Math.min(100, Math.max(0, bar.price))}%` }}
        />
      </div>
      <dl className="grid grid-cols-3 gap-2 text-caption text-muted-foreground">
        <div className="flex flex-col">
          <dt>{t('pvBuyBelow')}</dt>
          <dd className="text-heading text-up tabular-nums">{formatMoney(verdict.suggestedBuyPrice, currency)}</dd>
        </div>
        <div className="flex flex-col items-center text-center">
          <dt>{t('pvFairValue')}</dt>
          <dd className="text-heading text-foreground tabular-nums">{formatMoney(verdict.fairValue, currency)}</dd>
          {fairValueEstimate.bear !== null && fairValueEstimate.bull !== null && (
            <dd className="text-subtle-foreground tabular-nums">
              {formatMoney(fairValueEstimate.bear, currency)} – {formatMoney(fairValueEstimate.bull, currency)}
            </dd>
          )}
        </div>
        <div className="flex flex-col items-end text-right">
          <dt>{t('pvPrice')}</dt>
          <dd className="text-heading text-foreground tabular-nums">{formatMoney(price, currency)}</dd>
        </div>
      </dl>
      {cyclical && (
        <p className="text-caption text-subtle-foreground">
          {cyclical.average !== null && cyclical.years !== null && cyclical.eps !== null
            ? t(cyclical.basis === 'average' ? 'cyclicalNoteAverage' : 'cyclicalNoteTrailing', {
                years: cyclical.years,
                eps: formatPerShare(cyclical.eps, currency),
                average: formatPerShare(cyclical.average, currency),
              })
            : t('cyclicalNoteShort')}
        </p>
      )}
    </div>
  );
}
