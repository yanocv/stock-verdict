import { ArrowDown, ArrowUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatMoney, formatSignedPercent } from '@/utils/format';
import { CHART_COLORS } from '../chart';

/** Up arrow, ¥120 (+2.35%) in the chart's up or down colour */
export function PriceChange({ delta, pct, currency, className, iconClassName }: {
  delta: number;
  pct: number;
  currency: string;
  className?: string;
  iconClassName?: string;
}) {
  const up = delta >= 0;
  const Icon = up ? ArrowUp : ArrowDown;
  return (
    <span className={cn('inline-flex items-center gap-1 font-bold tabular-nums', className)} style={{ color: up ? CHART_COLORS.up : CHART_COLORS.down }}>
      <Icon className={cn('h-4 w-4', iconClassName)} aria-hidden />
      {formatMoney(Math.abs(delta), currency)}
      <span className="opacity-75">({formatSignedPercent(pct)})</span>
    </span>
  );
}
