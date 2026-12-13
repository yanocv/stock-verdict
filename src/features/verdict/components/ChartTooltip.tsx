'use client';

import { useTranslations } from 'next-intl';
import { formatMoney } from '@/utils/format';
import { changeFrom, formatPointDate, type PointWithAverages, type Range } from '../chart';
import { PriceChange } from './PriceChange';

type Props = {
  /** Set by Recharts */
  active?: boolean;
  payload?: { payload: PointWithAverages }[];
  currency: string;
  baseClose: number;
  range: Range;
};

/** The hovered day: date, close, change from the start of the range, and both averages */
export function ChartTooltip({ active, payload, currency, baseClose, range }: Props) {
  const t = useTranslations('common');
  const pt = payload?.[0]?.payload;
  if (!active || !pt) {
    return null;
  }
  const { delta, pct } = changeFrom(baseClose, pt.close);

  return (
    <div className="flex min-w-40 flex-col gap-0.5 rounded-md border bg-card px-3 py-2 text-caption shadow-popover">
      <p className="text-subtle-foreground">{formatPointDate(pt.date, range)}</p>
      <p className="text-body font-semibold tabular-nums">{formatMoney(pt.close, currency)}</p>
      <PriceChange delta={delta} pct={pct} currency={currency} className="text-caption" iconClassName="size-3" />
      {pt.sma50 !== null && <p className="text-muted-foreground">{t('chartSma50')} {formatMoney(pt.sma50, currency)}</p>}
      {pt.sma200 !== null && <p className="text-muted-foreground">{t('chartSma200')} {formatMoney(pt.sma200, currency)}</p>}
    </div>
  );
}
