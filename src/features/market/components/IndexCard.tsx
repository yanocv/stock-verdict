import type { MarketIndex } from '@/app/api/market/route';
import { cn } from '@/lib/utils';
import { formatSignedPercent } from '@/utils/format';
import { DIRECTION_CLASS, DIRECTION_ICON } from '../constants';
import { directionOf, formatIndexPrice } from '../utils';

/** One index or exchange rate: name, level and today's change */
export function IndexCard({ idx }: { idx: MarketIndex }) {
  const direction = directionOf(idx.changePct);
  const Icon = DIRECTION_ICON[direction];

  return (
    <div className="flex flex-col gap-0.5 px-4 py-3 rounded-xl border bg-card min-w-30">
      <span className="text-[10px] text-muted-foreground font-semibold tracking-wide uppercase truncate">{idx.name}</span>
      <span className="text-base font-bold tabular-nums leading-tight">{formatIndexPrice(idx.price, idx.symbol)}</span>
      <span className={cn('flex items-center gap-1 text-[11px] font-semibold tabular-nums', DIRECTION_CLASS[direction])}>
        <Icon className="h-3 w-3 shrink-0" />
        {formatSignedPercent(idx.changePct)}
      </span>
    </div>
  );
}
