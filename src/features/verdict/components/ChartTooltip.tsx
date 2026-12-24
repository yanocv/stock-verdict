'use client';

import { useTranslations } from 'next-intl';
import { formatMoney } from '@/utils/format';
import { changeFrom, formatPointDate, type PointWithAverages, type VisibleLines } from '../chart';
import { CHART_LEGEND } from '../constants';
import { PriceChange } from './PriceChange';

type Props = {
  /** Set by Recharts */
  active?: boolean;
  payload?: { payload: PointWithAverages }[];
  currency: string;
  baseClose: number;
  visible: VisibleLines;
  fairValue: number | null;
};

/** The hovered day: its date and every line that is on, with the change from the start of the period */
export function ChartTooltip({ active, payload, currency, baseClose, visible, fairValue }: Props) {
  const t = useTranslations('common');
  const pt = payload?.[0]?.payload;
  if (!active || !pt) {
    return null;
  }
  const { delta, pct } = changeFrom(baseClose, pt.close);
  const valueOf = { close: pt.close, sma50: pt.sma50, sma200: pt.sma200, fair: fairValue };

  return (
    <div className="flex min-w-44 flex-col gap-1 rounded-md border bg-card px-3 py-2 text-caption shadow-popover">
      <p className="text-subtle-foreground">{formatPointDate(pt.date)}</p>
      {CHART_LEGEND.filter((l) => visible[l.line] && valueOf[l.line] !== null).map((l) => (
        <p key={l.line} className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className={`w-3 ${l.swatch}`} aria-hidden />
            {t(l.key)}
          </span>
          <span className="font-semibold tabular-nums text-foreground">{formatMoney(valueOf[l.line], currency)}</span>
        </p>
      ))}
      {visible.close && <PriceChange delta={delta} pct={pct} currency={currency} signed className="text-caption" iconClassName="size-3" />}
    </div>
  );
}
