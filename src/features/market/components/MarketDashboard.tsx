'use client';

import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { formatDateTime } from '@/utils/format';
import { useMarket } from '../hooks/useMarket';
import { CONDITION_KEY, MOBILE_TILES, TILE_COUNT } from '../constants';
import { nikkeiTrendValues } from '../utils';
import { IndexCard } from './IndexCard';

/** Phones: two per row; tablets: four; desktop: all in one row, however many quotes came back (Figma 01 Home) */
const GRID = 'grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-3 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none';

/**
 * "Markets" on Home: the market condition every verdict uses today and what it
 * means for a BUY, then the index tiles. Market data is extra: when it fails
 * the block disappears instead of showing an error.
 */
export function MarketDashboard() {
  const t = useTranslations('common');
  const { data, isLoading, isError, dataUpdatedAt } = useMarket();

  if (isError || (!isLoading && (!data || data.indices.length === 0))) {
    return null;
  }

  const condition = data?.condition ?? null;
  const trend = condition?.nikkeiTrend ? nikkeiTrendValues(condition.nikkeiTrend) : null;

  return (
    <section className="flex w-full flex-col gap-3" aria-labelledby="markets-title" aria-busy={isLoading}>
      <div className="flex items-end gap-2">
        <h2 id="markets-title" className="flex-1 text-heading">{t('mktTitle')}</h2>
        {dataUpdatedAt > 0 && (
          <p className="text-caption text-subtle-foreground">{t('mktUpdated', { time: formatDateTime(dataUpdatedAt) })}</p>
        )}
      </div>

      {condition && (
        <Alert variant="info" title={t(CONDITION_KEY[condition.regime])}>
          {trend && <span className="hidden md:inline">{t('mktNikkeiTrend', trend)} </span>}
          {condition.mosBonus > 0 ? t('mktBuyDiscount', { pct: condition.mosBonus }) : t('mktBuyNoDiscount')}
        </Alert>
      )}

      <div className={GRID}>
        {isLoading || !data
          ? Array.from({ length: TILE_COUNT }, (_, i) => (
            <Skeleton key={i} className={cn('h-[99px] rounded-lg', i >= 4 && 'hidden md:block')} />
          ))
          : data.indices.map((idx) => (
            <IndexCard key={idx.symbol} idx={idx} className={MOBILE_TILES.has(idx.symbol) ? undefined : 'hidden md:flex'} />
          ))}
      </div>
    </section>
  );
}
