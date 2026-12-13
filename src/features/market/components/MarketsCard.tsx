'use client';

import { useTranslations } from 'next-intl';
import type { MarketIndex } from '@/app/api/market/route';
import { Change } from '@/components/common/Change';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useMarket } from '../hooks/useMarket';
import { MOOD, PLACE_KEY, ROW_COUNT } from '../constants';
import { formatIndexPrice } from '../utils';
import { Sparkline } from './Sparkline';

function IndexRow({ idx }: { idx: MarketIndex }) {
  const t = useTranslations('common');
  return (
    <li className="flex items-center gap-4 border-b py-2.5">
      <div className="flex min-w-0 flex-1 flex-col sm:w-[140px] sm:flex-none">
        <span className="truncate text-body font-semibold">{idx.name}</span>
        <span className="text-caption text-subtle-foreground">{t(PLACE_KEY[idx.place])}</span>
      </div>
      <div className="hidden min-w-0 flex-1 justify-center sm:flex">
        <Sparkline values={idx.spark} changePct={idx.changePct} />
      </div>
      <div className="flex w-[90px] shrink-0 flex-col items-end">
        <span className="text-body font-semibold tabular-nums">{formatIndexPrice(idx.close, idx.symbol)}</span>
        <Change percent={idx.changePct} digits={2} className="text-caption" />
      </div>
    </li>
  );
}

/**
 * "Markets" on Home (Figma 01, Home · wide): Nikkei 225, TOPIX ETF, S&P 500 and
 * USD/JPY at the last close with a sparkline, then the market mood every
 * verdict uses today and what it means for a BUY (CALCULATIONS §3.3). Market
 * data is extra: when it fails the card disappears instead of showing an error.
 */
export function MarketsCard({ className }: { className?: string }) {
  const t = useTranslations('common');
  const { data, isLoading, isError } = useMarket();

  if (isError || (!isLoading && (!data || data.indices.length === 0))) {
    return null;
  }

  const condition = data?.condition ?? null;
  const mood = condition ? MOOD[condition.regime] : null;

  return (
    <Card className={cn('flex flex-col gap-1 px-5 py-4 md:px-6 md:py-5', className)} aria-labelledby="markets-title" aria-busy={isLoading}>
      <h2 id="markets-title" className="text-subheading font-semibold">{t('mktTitle')}</h2>
      <p className="text-caption text-subtle-foreground">{t('mktLastClose')}</p>

      <ul className="flex flex-col">
        {isLoading || !data
          ? Array.from({ length: ROW_COUNT }, (_, i) => (
            <li key={i} className="border-b py-2.5"><Skeleton className="h-9 w-full" /></li>
          ))
          : data.indices.map((idx) => <IndexRow key={idx.symbol} idx={idx} />)}
      </ul>

      {condition && mood && (
        <div className="flex flex-col gap-1 pt-2.5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-note text-muted-foreground">{t('mktMood')}</span>
            <Badge variant={mood.variant} className="rounded-sm">{t(mood.key)}</Badge>
          </div>
          <p className="text-caption text-subtle-foreground">
            {condition.mosBonus > 0 ? t('mktBuyDiscount', { pct: condition.mosBonus }) : t('mktBuyNoDiscount')}
          </p>
        </div>
      )}
    </Card>
  );
}
