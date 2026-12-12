'use client';

import type { LucideIcon } from 'lucide-react';
import { Activity, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { TechnicalIndicators } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { formatMoney } from '@/utils/format';

interface TechnicalSignalsCardProps {
  indicators: TechnicalIndicators;
  currentPrice: number;
  currency: string;
}

type Trend = 'above' | 'below';

/** RSI zones: 70 and over overbought, 30 and under oversold */
const RSI_ZONE = {
  overbought: { labelKey: 'rsiOverbought', marker: 'bg-red-500', text: 'text-red-600' },
  oversold: { labelKey: 'rsiOversold', marker: 'bg-blue-500', text: 'text-blue-600' },
  neutral: { labelKey: 'rsiNeutral', marker: 'bg-green-500', text: 'text-green-600' },
} as const;

const rsiZone = (rsi: number) => (rsi >= 70 ? RSI_ZONE.overbought : rsi <= 30 ? RSI_ZONE.oversold : RSI_ZONE.neutral);

/** What price vs the 50- and 200-day averages says, keyed `${vs50}-${vs200}` */
const TREND_NOTE: Record<`${Trend}-${Trend}`, { key: string; icon: LucideIcon; className: string }> = {
  'above-above': { key: 'trendBothAbove', icon: CheckCircle2, className: 'text-green-600' },
  'below-below': { key: 'trendBothBelow', icon: XCircle, className: 'text-red-500' },
  'above-below': { key: 'trendAbove50Below200', icon: AlertTriangle, className: 'text-warning' },
  'below-above': { key: 'trendBelow50Above200', icon: AlertTriangle, className: 'text-warning' },
};

function RsiGauge({ rsi }: { rsi: number }) {
  const t = useTranslations('common');
  const zone = rsiZone(rsi);
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>0</span>
        <span className="font-medium text-foreground">RSI {rsi.toFixed(1)}</span>
        <span>100</span>
      </div>
      <div className="relative h-3 w-full rounded-full bg-muted overflow-hidden">
        <div className="absolute left-0 top-0 h-full w-[30%] bg-blue-200/60 rounded-l-full" />
        <div className="absolute right-0 top-0 h-full w-[30%] bg-red-200/60 rounded-r-full" />
        <div className={cn('absolute top-0 h-full w-1.5 -ml-0.75 rounded-full', zone.marker)} style={{ left: `${Math.max(0, Math.min(100, rsi))}%` }} />
      </div>
      <div className={cn('text-xs font-medium', zone.text)}>{t(zone.labelKey)}</div>
    </div>
  );
}

/** One moving average: its price and whether today's price is above or below it */
function MovingAverage({ label, value, trend, currency }: { label: string; value: number | null; trend: Trend | null; currency: string }) {
  const t = useTranslations('common');
  return (
    <div className="space-y-1">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="flex items-center gap-1.5">
        <span className="font-medium">{formatMoney(value, currency)}</span>
        {trend && (
          <Badge variant={trend === 'above' ? 'buy' : 'avoid'} className="text-xs px-1.5 py-0">
            {t(trend === 'above' ? 'trendAbove' : 'trendBelow')}
          </Badge>
        )}
      </div>
    </div>
  );
}

export function TechnicalSignalsCard({ indicators, currency }: TechnicalSignalsCardProps) {
  const t = useTranslations('common');
  const { rsi, fiftyTwoWeekPosition, trendVsSma50, trendVsSma200 } = indicators;
  const note = trendVsSma50 && trendVsSma200 ? TREND_NOTE[`${trendVsSma50}-${trendVsSma200}`] : null;
  const NoteIcon = note?.icon;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Activity className="h-4 w-4" />
          {t('techTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {rsi !== null ? <RsiGauge rsi={rsi} /> : <p className="text-sm text-muted-foreground">{t('rsiNoHistory')}</p>}

        {fiftyTwoWeekPosition !== null && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{t('week52Low')}</span>
              <span className="font-medium text-foreground">{t('week52Position', { pct: fiftyTwoWeekPosition.toFixed(0) })}</span>
              <span>{t('week52High')}</span>
            </div>
            <div className="relative h-2 w-full rounded-full bg-muted overflow-hidden">
              <div className="absolute left-0 top-0 h-full bg-primary rounded-full" style={{ width: `${Math.max(2, fiftyTwoWeekPosition)}%` }} />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 text-sm">
          <MovingAverage label={t('vsSma', { n: 50 })} value={indicators.sma50} trend={trendVsSma50} currency={currency} />
          <MovingAverage label={t('vsSma', { n: 200 })} value={indicators.sma200} trend={trendVsSma200} currency={currency} />
        </div>

        {note && NoteIcon && (
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground border-t pt-2">
            <NoteIcon className={cn('h-3.5 w-3.5 shrink-0 mt-0.5', note.className)} aria-hidden />
            {t(note.key)}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
