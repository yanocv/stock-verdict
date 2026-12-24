import { ArrowDown, ArrowUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatMoney, formatSignedPercent } from '@/utils/format';

/** Up arrow, ¥120 (+2.35%) in the up or down colour; `signed` writes +¥120 / −¥54 too */
export function PriceChange({ delta, pct, currency, signed = false, className, iconClassName }: {
  delta: number;
  pct: number;
  currency: string;
  signed?: boolean;
  className?: string;
  iconClassName?: string;
}) {
  const up = delta >= 0;
  const Icon = up ? ArrowUp : ArrowDown;
  const sign = signed ? (up ? '+' : '−') : '';
  return (
    <span className={cn('inline-flex items-center gap-1 font-semibold tabular-nums', up ? 'text-up' : 'text-down', className)}>
      <Icon className={cn('size-3.5', iconClassName)} aria-hidden />
      {sign}{formatMoney(Math.abs(delta), currency)}
      <span>({formatSignedPercent(pct)})</span>
    </span>
  );
}
