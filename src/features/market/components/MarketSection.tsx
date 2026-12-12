import type { LucideIcon } from 'lucide-react';
import type { MarketIndex } from '@/app/api/market/route';
import { IndexCard } from './IndexCard';

/** A heading (US, Japan, currencies) and its index cards */
export function MarketSection({ label, icon: Icon, indices }: { label: string; icon: LucideIcon; indices: MarketIndex[] }) {
  return (
    <section>
      <h2 className="flex items-center gap-1.5 ml-1 text-[10px] text-muted-foreground uppercase tracking-widest font-semibold">
        <Icon className="h-3 w-3" aria-hidden />
        {label}
      </h2>
      <div className="flex flex-wrap gap-2 mt-1.5">
        {indices.map((idx) => <IndexCard key={idx.symbol} idx={idx} />)}
      </div>
    </section>
  );
}
