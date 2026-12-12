'use client';

import { RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { formatTime } from '@/utils/format';
import { useMarket } from '../hooks/useMarket';
import { REGIONS } from '../constants';
import { byRegion } from '../utils';
import { MarketSection } from './MarketSection';

/** Market overview on the home page: US and Japanese indices and exchange rates */
export function MarketDashboard() {
  const t = useTranslations('common');
  const { data, isLoading, isError, dataUpdatedAt } = useMarket();

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground text-xs py-3">
        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
        {t('mktLoading')}
      </div>
    );
  }

  // Market data is extra: on failure show nothing rather than an error
  if (isError || !data || data.indices.length === 0) {
    return null;
  }

  return (
    <div className="w-full max-w-4xl mx-auto space-y-3">
      {REGIONS.map(({ region, labelKey, icon }) => {
        const indices = byRegion(data.indices, region);
        return indices.length > 0 && <MarketSection key={region} label={t(labelKey)} icon={icon} indices={indices} />;
      })}
      {dataUpdatedAt > 0 && (
        <p className="text-[10px] text-muted-foreground text-right">{t('mktUpdated', { time: formatTime(dataUpdatedAt) })}</p>
      )}
    </div>
  );
}
