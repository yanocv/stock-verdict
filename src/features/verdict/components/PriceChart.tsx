'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { ChartDataPoint } from '@/types';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/utils/format';
import { CHART_RANGES, DEFAULT_RANGE, downsample, filterByRange, formatXLabel, pickTicks, type Range, withAverages } from '../chart';
import { ChartTooltip } from './ChartTooltip';

/** Legend entries: swatch style and message key (Figma 01, Stock check · wide) */
const LEGEND = [
  { key: 'chartPrice', className: 'h-0.5 bg-chart-price' },
  { key: 'chartSma50', className: 'h-0.5 bg-chart-sma50' },
  { key: 'chartSma200', className: 'h-0.5 bg-chart-sma200' },
  { key: 'fairValue', className: 'h-0 border-t-2 border-dashed border-chart-fair' },
] as const;

const AXIS_TICK = { fill: 'var(--subtle-foreground)', fontSize: 12 };

/**
 * Price chart, always visible on the stock page: the close with its 50- and
 * 200-day averages and our fair value as a dashed line, over 1M / 6M / 1Y / 5Y.
 */
export function PriceChart({ data, currency, fairValue }: { data: ChartDataPoint[]; currency: string; fairValue: number | null }) {
  const t = useTranslations('common');
  const [range, setRange] = useState<Range>(DEFAULT_RANGE);
  // Averages over the whole history, so the lines start at the left edge of every range
  const all = useMemo(() => withAverages(data), [data]);
  const shown = useMemo(() => downsample(filterByRange(all, range)), [all, range]);

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted-foreground">
        {LEGEND.map((l) => (
          <li key={l.key} className="flex items-center gap-1.5">
            <span className={`w-3.5 ${l.className}`} aria-hidden />
            {t(l.key)}
          </li>
        ))}
      </ul>
      <div className="flex gap-1" role="group" aria-label={t('chartRange')}>
        {CHART_RANGES.map((r) => (
          <Button
            key={r}
            variant="ghost"
            size="sm"
            aria-pressed={r === range}
            onClick={() => setRange(r)}
            className="h-7 px-2.5 text-caption font-semibold text-subtle-foreground aria-pressed:bg-info aria-pressed:text-link"
          >
            {r}
          </Button>
        ))}
      </div>
    </div>
  );

  if (shown.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <div className="flex h-64 items-center justify-center rounded-md bg-subtle text-note text-muted-foreground">{t('chartNoData')}</div>
      </div>
    );
  }

  const values = shown.flatMap((p) => [p.close, p.sma50, p.sma200]).filter((v): v is number => v !== null);
  if (fairValue !== null) {
    values.push(fairValue);
  }
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = Math.max((hi - lo) * 0.06, hi * 0.005);
  const ticks = pickTicks(shown);
  const baseClose = shown[0]!.close;

  return (
    <div className="flex flex-col gap-4">
      {header}
      <div className="h-[220px] md:h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={shown} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              tick={AXIS_TICK}
              interval={0}
              tickFormatter={(d: string) => (ticks.has(d) ? formatXLabel(d, range) : '')}
            />
            <YAxis
              domain={[Math.max(0, lo - pad), hi + pad]}
              axisLine={false}
              tickLine={false}
              width={52}
              tick={AXIS_TICK}
              tickCount={5}
              tickFormatter={(v: number) => formatMoney(v, currency, { compact: true, max: 1 })}
            />
            <Tooltip
              content={<ChartTooltip currency={currency} baseClose={baseClose} range={range} />}
              cursor={{ stroke: 'var(--border-strong)', strokeDasharray: '4 3' }}
              isAnimationActive={false}
            />
            <Area type="linear" dataKey="close" stroke="var(--chart-price)" strokeWidth={2} fill="var(--chart-price-fill)" fillOpacity={0.8} dot={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="sma50" stroke="var(--chart-sma50)" strokeWidth={1.5} dot={false} connectNulls={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="sma200" stroke="var(--chart-sma200)" strokeWidth={1.5} dot={false} connectNulls={false} isAnimationActive={false} />
            {fairValue !== null && (
              <ReferenceLine
                y={fairValue}
                stroke="var(--chart-fair)"
                strokeDasharray="5 4"
                strokeWidth={1.5}
                label={{ value: `${t('fairValue')} ${formatMoney(fairValue, currency)}`, position: 'insideBottomRight', fill: 'var(--chart-fair)', fontSize: 12, fontWeight: 600 }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
