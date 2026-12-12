'use client';

import { Loader2, ScanLine } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { ErrorText } from '@/components/common/StatusMessage';
import { formatSavedDate } from '@/lib/demo/savedDate';
import type { ScreenerScan } from '../hooks/useScreenerScan';

/** Start / stop button, progress bar and when the list on screen was made */
export function ScanControls({ scan, total }: { scan: ScreenerScan; total: number }) {
  const t = useTranslations('common');
  const { scanning, done, processed, savedAsOf, scannedAt, fatalError } = scan;

  return (
    <div className="flex flex-col items-center gap-4">
      {scanning ? (
        <Button onClick={scan.stop} variant="outline" size="lg" className="gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          {t('scrStop')}
        </Button>
      ) : (
        <Button onClick={scan.start} size="lg" className="gap-2">
          <ScanLine className="w-4 h-4" />
          {t(done ? 'scrRunAgain' : 'scrRun')}
        </Button>
      )}

      {(scanning || (done && processed > 0)) && <ScanProgress scanning={scanning} processed={processed} total={total} />}

      {savedAsOf && (
        <span className="text-xs font-medium rounded-full bg-info text-primary px-2.5 py-0.5">
          {t('savedDataAsOf', { date: formatSavedDate(savedAsOf) })}
        </span>
      )}

      {scannedAt && !savedAsOf && (
        <p className="text-xs text-muted-foreground">
          {t(scanning ? 'scanStartedAt' : 'scannedAt', {
            time: scannedAt.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }),
          })}
        </p>
      )}

      {fatalError && <ErrorText>{t('scrError', { message: fatalError })}</ErrorText>}
    </div>
  );
}

function ScanProgress({ scanning, processed, total }: { scanning: boolean; processed: number; total: number }) {
  const t = useTranslations('common');
  const percent = total > 0 ? Math.round((processed / total) * 100) : 0;
  return (
    <div className="w-full max-w-sm space-y-1.5">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{t(scanning ? 'scrScanning' : 'scrComplete')}</span>
        <span>{processed} / {total}</span>
      </div>
      <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
        <div className="h-full bg-primary rounded-full transition-all duration-300" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
