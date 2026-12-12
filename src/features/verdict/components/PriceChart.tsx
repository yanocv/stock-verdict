'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { MouseHandlerDataParam } from 'recharts';
import type { ChartDataPoint } from '@/types';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/utils/format';
import {
  CHART_COLORS, changeFrom, DEFAULT_RANGE, downsample, filterByRange, formatPointDate, formatXLabel, pickTicks, type Range, RANGES,
} from '../chart';
import { ChartTooltip } from './ChartTooltip';
import { PriceChange } from './PriceChange';

interface PriceChartProps {
  data: ChartDataPoint[];
  currency: string;
  ticker: string;
}

const AXIS_TICK = { fill: CHART_COLORS.axis, fontSize: 10, fontWeight: 500 };

export function PriceChart({ data, currency, ticker }: PriceChartProps) {
  const t = useTranslations('common');
  const [range, setRange] = useState<Range>(DEFAULT_RANGE);
  const [hovered, setHovered] = useState<ChartDataPoint | null>(null);

  const filtered = filterByRange(data, range);
  if (!filtered.length) {
    return (
      <div className="flex items-center justify-center h-64 rounded-2xl bg-slate-900/40 text-slate-500 text-sm">{t('chartNoData')}</div>
    );
  }

  const firstClose = filtered[0]!.close;
  const shown = hovered ?? filtered[filtered.length - 1]!;
  const { delta, pct, up } = changeFrom(firstClose, shown.close);
  const lineColor = up ? CHART_COLORS.up : CHART_COLORS.down;
  const gradId = `grad-${ticker.replace(/[^a-z0-9]/gi, '')}-${range}`;

  const chartData = downsample(filtered);
  const prices = chartData.map((d) => d.close);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const pad = Math.max((hi - lo) * 0.12, lo * 0.005, 1);
  const tickDates = pickTicks(chartData);

  // Recharts 3 passes the hovered index, not the point
  const onMouseMove = (state: MouseHandlerDataParam) => {
    const pt = chartData[Number(state.activeTooltipIndex)];
    if (pt) {
      setHovered(pt);
    }
  };
  const onMouseLeave = () => setHovered(null);

  return (
    <div className="rounded-2xl overflow-hidden bg-slate-950 border border-white/5 shadow-xl">
      <div className="px-5 pt-5 pb-3 flex flex-col gap-1">
        <span className="text-slate-400 text-[11px] font-semibold tracking-widest uppercase">{ticker}</span>
        <div className="flex items-end gap-3 flex-wrap">
          <span className="text-white text-4xl font-bold tabular-nums tracking-tight leading-none">{formatMoney(shown.close, currency)}</span>
          <PriceChange delta={delta} pct={pct} currency={currency} className="text-lg leading-none mb-0.5" />
        </div>
        {hovered && <span className="text-slate-500 text-[11px]">{formatPointDate(hovered.date, range)}</span>}
      </div>

      <div className="px-5 pb-3 flex gap-1" role="group" aria-label={t('chartRange')}>
        {RANGES.map((r) => {
          const active = r.label === range;
          return (
            <Button
              key={r.label}
              type="button"
              variant="ghost"
              size="sm"
              aria-pressed={active}
              onClick={() => { setRange(r.label); setHovered(null); }}
              className="h-auto px-3 py-1.5 rounded-lg text-[12px] font-semibold hover:bg-white/5"
              style={{
                background: active ? `${lineColor}22` : undefined,
                color: active ? lineColor : CHART_COLORS.inactive,
                border: active ? `1px solid ${lineColor}44` : '1px solid transparent',
              }}
            >
              {r.label}
            </Button>
          );
        })}
      </div>

      <ResponsiveContainer width="100%" height={280}>
        <AreaChart data={chartData} margin={{ top: 4, right: 12, left: 0, bottom: 0 }} onMouseMove={onMouseMove} onMouseLeave={onMouseLeave}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={lineColor} stopOpacity={0.3} />
              <stop offset="80%" stopColor={up ? CHART_COLORS.upFade : CHART_COLORS.downFade} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="0" vertical={false} stroke={CHART_COLORS.grid} strokeWidth={1} />
          <XAxis
            dataKey="date"
            axisLine={false}
            tickLine={false}
            tick={AXIS_TICK}
            tickFormatter={(d: string) => (tickDates.has(d) ? formatXLabel(d, range) : '')}
            interval={0}
          />
          <YAxis
            domain={[lo - pad, hi + pad]}
            axisLine={false}
            tickLine={false}
            orientation="right"
            width={68}
            tick={AXIS_TICK}
            tickFormatter={(v: number) => formatMoney(v, currency, { compact: true })}
            tickCount={5}
          />
          {/* The range's first close */}
          <ReferenceLine y={firstClose} stroke={lineColor} strokeOpacity={0.25} strokeDasharray="4 3" strokeWidth={1} />
          <Tooltip
            content={<ChartTooltip currency={currency} baseClose={firstClose} range={range} />}
            cursor={{ stroke: lineColor, strokeWidth: 1.5, strokeOpacity: 0.5, strokeDasharray: '4 3' }}
            isAnimationActive={false}
          />
          <Area
            type="monotoneX"
            dataKey="close"
            stroke={lineColor}
            strokeWidth={2}
            fill={`url(#${gradId})`}
            dot={false}
            activeDot={{ r: 5, fill: lineColor, stroke: CHART_COLORS.dotRing, strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>

      <div className="px-5 py-3 border-t border-white/5 flex justify-between text-[10px] text-slate-600">
        <span>{filtered[0]?.date ?? ''}</span>
        <span>{filtered[filtered.length - 1]?.date ?? ''}</span>
      </div>
    </div>
  );
}
