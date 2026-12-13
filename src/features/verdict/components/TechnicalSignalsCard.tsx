'use client';

import type { LucideIcon } from 'lucide-react';
import { Activity, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { TechnicalIndicators } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { DASH, formatMoney } from '@/utils/format';

type Trend = 'above' | 'below';

/** RSI zones: 70 and over overbought, 30 and under oversold */
const rsiKey = (rsi: number) => (rsi >= 70 ? 'rsiOverbought' : rsi <= 30 ? 'rsiOversold' : 'rsiNeutral');

/** Where the price sits in its 52-week range: the bottom quarter is near the low, the top quarter near the high */
const rangeKey = (pos: number) => (pos < 25 ? 'week52NearLow' : pos > 75 ? 'week52NearHigh' : 'week52Middle');

/** What price vs the 50- and 200-day averages says, keyed `${vs50}-${vs200}` */
const TREND_NOTE: Record<`${Trend}-${Trend}`, { key: string; icon: LucideIcon; className: string }> = {
  'above-above': { key: 'trendBothAbove', icon: CheckCircle2, className: 'text-up' },
  'below-below': { key: 'trendBothBelow', icon: XCircle, className: 'text-down' },
  'above-below': { key: 'trendAbove50Below200', icon: AlertTriangle, className: 'text-warning' },
  'below-above': { key: 'trendBelow50Above200', icon: AlertTriangle, className: 'text-warning' },
};

function Signal({ label, value, extra }: { label: string; value: string; extra?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-note text-muted-foreground">{label}</span>
      <span className="flex items-center gap-2">
        <span className="text-heading tabular-nums">{value}</span>
        {extra}
      </span>
    </div>
  );
}

export function TechnicalSignalsCard({ indicators, currency }: { indicators: TechnicalIndicators; currency: string }) {
  const t = useTranslations('common');
  const { rsi, fiftyTwoWeekPosition: pos, trendVsSma50, trendVsSma200 } = indicators;
  const note = trendVsSma50 && trendVsSma200 ? TREND_NOTE[`${trendVsSma50}-${trendVsSma200}`] : null;
  const NoteIcon = note?.icon;
  const side = (trend: Trend | null) =>
    trend && <Badge variant={trend === 'above' ? 'buy' : 'avoid'} className="rounded-sm font-medium">{t(trend === 'above' ? 'trendAbove' : 'trendBelow')}</Badge>;

  return (
    <Card className="flex flex-col gap-4 px-5 py-4 md:px-6 md:py-5">
      <h3 className="flex items-center gap-2 text-subheading font-semibold">
        <Activity className="size-4" aria-hidden />
        {t('techTitle')}
      </h3>
      <div className="grid grid-cols-2 gap-x-6 gap-y-4">
        <Signal
          label={t('rsiLabel')}
          value={rsi !== null ? rsi.toFixed(1) : DASH}
          extra={rsi !== null && <Badge variant="tag" className="rounded-sm font-medium">{t(rsiKey(rsi))}</Badge>}
        />
        <Signal
          label={t('week52Label')}
          value={pos !== null ? `${pos.toFixed(0)}%` : DASH}
          extra={pos !== null && <span className="text-note text-subtle-foreground">{t(rangeKey(pos))}</span>}
        />
        <Signal label={t('sma50Label')} value={formatMoney(indicators.sma50, currency)} extra={side(trendVsSma50)} />
        <Signal label={t('sma200Label')} value={formatMoney(indicators.sma200, currency)} extra={side(trendVsSma200)} />
      </div>
      {note && NoteIcon && (
        <p className={cn('flex items-start gap-1.5 border-t pt-3 text-note', note.className)}>
          <NoteIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t(note.key)}
        </p>
      )}
    </Card>
  );
}
