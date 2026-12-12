'use client';

import { useTranslations } from 'next-intl';
import type { ChartDataPoint } from '@/types';
import { formatMoney } from '@/utils/format';
import { changeFrom, formatPointDate, formatVolume, type Range } from '../chart';
import { PriceChange } from './PriceChange';

type Props = {
  /** Set by Recharts */
  active?: boolean;
  payload?: { payload: ChartDataPoint }[];
  currency: string;
  baseClose: number;
  range: Range;
};

/** The hovered day: date, close, change from the start of the range, volume */
export function ChartTooltip({ active, payload, currency, baseClose, range }: Props) {
  const t = useTranslations('common');
  const pt = payload?.[0]?.payload;
  if (!active || !pt) {
    return null;
  }
  const { delta, pct } = changeFrom(baseClose, pt.close);

  return (
    <div className="rounded-xl border border-white/10 backdrop-blur-md px-4 py-3 shadow-2xl text-xs" style={{ background: 'rgba(15,23,42,0.92)', minWidth: 160 }}>
      <p className="text-slate-400 mb-2 text-[11px] font-medium tracking-wide">{formatPointDate(pt.date, range)}</p>
      <p className="text-white text-base font-bold tabular-nums mb-1">{formatMoney(pt.close, currency)}</p>
      <PriceChange delta={delta} pct={pct} currency={currency} className="text-[12px]" iconClassName="h-3 w-3" />
      {pt.volume !== undefined && <p className="text-slate-500 text-[10px] mt-1.5">{t('chartVolume', { volume: formatVolume(pt.volume) })}</p>}
    </div>
  );
}
