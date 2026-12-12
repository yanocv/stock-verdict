import type { MarketIndex } from '@/app/api/market/route';
import { Change } from '@/components/common/Change';
import { cn } from '@/lib/utils';
import { formatIndexPrice } from '../utils';

/**
 * Figma part "Stat tile" on Home: index name, level and today's change (+ green,
 * − red). Index moves are small, so the change keeps two decimals as in Figma.
 */
export function IndexCard({ idx, className }: { idx: MarketIndex; className?: string }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-0.5 rounded-lg border bg-card px-4 py-3.5', className)}>
      <span className="truncate text-caption text-subtle-foreground">{idx.name}</span>
      <span className="text-[20px] leading-7 font-bold tracking-[-0.01em]">{formatIndexPrice(idx.price, idx.symbol)}</span>
      <Change percent={idx.changePct} digits={2} className="text-note" />
    </div>
  );
}
