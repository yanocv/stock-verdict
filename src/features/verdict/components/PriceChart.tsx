'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Area, CartesianGrid, ComposedChart, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { ChartDataPoint } from '@/types';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatMoney } from '@/utils/format';
import { useChartStore } from '@/state/chartStore';
import {
  CHART_LINES,
  CHART_RANGES,
  changeFrom,
  DEFAULT_RANGE,
  downsample,
  filterByRange,
  formatXLabel,
  niceTicks,
  pickTicks,
  type Range,
  stepDecimals,
  visibleExtent,
  withAverages,
} from '../chart';
import { CHART_LEGEND, CHART_PERIOD_KEY } from '../constants';
import { ChartTooltip } from './ChartTooltip';
import { PriceChange } from './PriceChange';

const AXIS_TICK = { fill: 'var(--subtle-foreground)', fontSize: 12 };
/** Width of one axis-label character at 12 px, for the axis width */
const AXIS_CHAR_PX = 8;

/** The start line's value on a card-coloured tag, so it stays readable where it crosses the price */
function StartLabel({ text, viewBox }: { text: string; viewBox?: { x?: number; y?: number } }) {
  const x = (viewBox?.x ?? 0) + 4;
  const y = viewBox?.y ?? 0;
  const width = text.length * 6.6 + 10;
  return (
    <g>
      <rect x={x} y={y - 19} width={width} height={17} rx={4} fill="var(--card)" fillOpacity={0.9} stroke="var(--border)" />
      <text x={x + 5} y={y - 6.5} fill="var(--muted-foreground)" fontSize={12}>
        {text}
      </text>
    </g>
  );
}

/**
 * Price chart, always visible on the stock page (#37): the close with its 50- and
 * 200-day averages and our fair value. Each legend item shows or hides its line
 * (the choice is kept between stocks) and the price axis fits the lines that are
 * on, on round steps with full numbers. Above it, the period's change; on it, a
 * dotted line at the period's first close and a dot on the last one.
 */
export function PriceChart({ data, currency, fairValue }: { data: ChartDataPoint[]; currency: string; fairValue: number | null }) {
  const t = useTranslations('common');
  const [range, setRange] = useState<Range>(DEFAULT_RANGE);
  const visible = useChartStore((s) => s.lines);
  const toggle = useChartStore((s) => s.toggle);
  // Averages over the whole history, so the lines start at the left edge of every range
  const all = useMemo(() => withAverages(data), [data]);
  const shown = useMemo(() => downsample(filterByRange(all, range)), [all, range]);

  const available = CHART_LINES.filter((l) => l !== 'fair' || fairValue !== null);
  const legend = CHART_LEGEND.filter((l) => available.includes(l.line));
  const onCount = available.filter((l) => visible[l]).length;

  const first = shown[0];
  const last = shown.at(-1);
  const change = first && last ? changeFrom(first.close, last.close) : null;

  const header = (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('chartLines')}>
          {legend.map((l) => {
            const on = visible[l.line];
            return (
              <Button
                key={l.line}
                variant="outline"
                size="sm"
                aria-pressed={on}
                disabled={on && onCount === 1}
                onClick={() => toggle(l.line, available)}
                className={cn('h-7 gap-1.5 rounded-full px-2.5 text-caption font-medium', on ? 'text-foreground' : 'text-subtle-foreground line-through opacity-70')}
              >
                <span className={cn('w-3.5', l.swatch, !on && 'opacity-40')} aria-hidden />
                {t(l.key)}
              </Button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-1" role="group" aria-label={t('chartRange')}>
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
      {change && (
        <p className="flex flex-wrap items-center gap-x-2 text-note" aria-live="polite">
          <span className="sr-only">{t(change.up ? 'chartChangeUp' : 'chartChangeDown')}</span>
          <PriceChange delta={change.delta} pct={change.pct} currency={currency} signed />
          <span className="text-muted-foreground">{t(CHART_PERIOD_KEY[range])}</span>
        </p>
      )}
    </div>
  );

  const extent = visibleExtent(shown, visible, fairValue);
  if (!first || !last || !extent) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <div className="flex h-64 items-center justify-center rounded-md bg-subtle text-note text-muted-foreground">{t('chartNoData')}</div>
      </div>
    );
  }

  const { ticks: yTicks, step } = niceTicks(extent[0], extent[1]);
  const decimals = stepDecimals(step);
  const yLabel = (v: number) => formatMoney(v, currency, { max: decimals, min: decimals });
  const yWidth = Math.ceil(Math.max(...yTicks.map((v) => yLabel(v).length)) * AXIS_CHAR_PX) + 12;
  const xTicks = pickTicks(shown);
  const showFair = visible.fair && fairValue !== null;

  return (
    <div className="flex flex-col gap-4">
      {header}
      <div className="h-[220px] md:h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={shown} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              tick={AXIS_TICK}
              interval={0}
              tickFormatter={(d: string) => (xTicks.has(d) ? formatXLabel(d, range) : '')}
            />
            <YAxis
              domain={[yTicks[0]!, yTicks.at(-1)!]}
              ticks={yTicks}
              allowDataOverflow
              axisLine={false}
              tickLine={false}
              width={yWidth}
              tick={AXIS_TICK}
              tickFormatter={yLabel}
            />
            <Tooltip
              content={<ChartTooltip currency={currency} baseClose={first.close} visible={visible} fairValue={fairValue} />}
              cursor={{ stroke: 'var(--border-strong)', strokeWidth: 1 }}
              isAnimationActive={false}
            />
            {visible.close && (
              <ReferenceLine
                y={first.close}
                stroke="var(--subtle-foreground)"
                strokeDasharray="2 3"
                strokeWidth={1}
                label={<StartLabel text={t('chartStart', { value: formatMoney(first.close, currency) })} />}
              />
            )}
            <Area
              type="linear"
              dataKey="close"
              hide={!visible.close}
              stroke="var(--chart-price)"
              strokeWidth={2}
              fill="var(--chart-price-fill)"
              fillOpacity={0.8}
              dot={false}
              activeDot={{ r: 4, fill: 'var(--chart-price)', stroke: 'var(--card)', strokeWidth: 2 }}
              isAnimationActive={false}
            />
            <Line type="monotone" dataKey="sma50" hide={!visible.sma50} stroke="var(--chart-sma50)" strokeWidth={1.5} dot={false} connectNulls={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="sma200" hide={!visible.sma200} stroke="var(--chart-sma200)" strokeWidth={1.5} dot={false} connectNulls={false} isAnimationActive={false} />
            {showFair && (
              <ReferenceLine
                y={fairValue}
                stroke="var(--chart-fair)"
                strokeDasharray="5 4"
                strokeWidth={1.5}
                label={{ value: `${t('fairValue')} ${formatMoney(fairValue, currency)}`, position: 'insideBottomRight', fill: 'var(--chart-fair)', fontSize: 12, fontWeight: 600 }}
              />
            )}
            {visible.close && (
              <ReferenceDot x={last.date} y={last.close} r={4} fill="var(--chart-price)" stroke="var(--card)" strokeWidth={2} ifOverflow="visible" />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
