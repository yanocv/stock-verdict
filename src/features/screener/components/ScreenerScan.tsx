'use client';

import { useTranslations } from 'next-intl';
import { NIKKEI_UNIVERSE } from '@/lib/screener/nikkeiUniverse';
import { useScreenerScan } from '../hooks/useScreenerScan';
import { ScanControls } from './ScanControls';
import { BasketCard } from './BasketCard';
import { ScreenerResultsTable } from './ScreenerResultsTable';

/** The scan: controls on top, then the basket of BUYs and the ranked table as rows arrive */
export function ScreenerScan() {
  const t = useTranslations('common');
  const scan = useScreenerScan();

  return (
    <>
      <ScanControls scan={scan} total={NIKKEI_UNIVERSE.length} />
      {scan.results.length > 0 && (
        <div className="flex flex-col gap-6">
          <BasketCard results={scan.results} done={scan.done} />
          <ScreenerResultsTable results={scan.results} />
          {scan.done && <p className="text-xs text-muted-foreground text-center mt-4">{t('scrFootnote')}</p>}
        </div>
      )}
    </>
  );
}
