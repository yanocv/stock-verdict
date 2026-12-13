'use client';

import { RotateCw, ScanLine } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { formatSavedDate } from '@/lib/demo/savedDate';
import { formatDateTime } from '@/utils/format';
import type { ScreenerScan } from '../hooks/useScreenerScan';
import { ScanProgressBar } from './ScanProgressBar';

/** Which scan is on screen, for the panel's wording */
type ScanState = 'scanning' | 'saved' | 'complete' | 'stopped';

function stateOf(scan: ScreenerScan): ScanState {
  if (scan.scanning) {
    return 'scanning';
  }
  if (scan.savedAsOf) {
    return 'saved';
  }
  return scan.done ? 'complete' : 'stopped';
}

const TITLE_KEY: Record<ScanState, string> = {
  scanning: 'scrPanelScanning',
  saved: 'scrPanelSaved',
  complete: 'scrPanelComplete',
  stopped: 'scrPanelStopped',
};

/**
 * Scan progress with Stop (Figma 01, Screener · wide). `canRunLive` is false
 * on the live site, which always shows the saved scan (CALCULATIONS §1.2).
 */
export function ScanPanel({ scan, canRunLive }: { scan: ScreenerScan; canRunLive: boolean }) {
  const t = useTranslations('common');
  const state = stateOf(scan);
  const { processed, total, scannedAt, savedAsOf } = scan;

  const body = {
    scanning: t('scrPanelScanningBody', { time: scannedAt ? formatDateTime(scannedAt) : '' }),
    saved: t(canRunLive ? 'scrPanelSavedBody' : 'scrPanelSavedBodyLive', { date: savedAsOf ? formatSavedDate(savedAsOf) : '' }),
    complete: t('scrPanelCompleteBody', { time: scannedAt ? formatDateTime(scannedAt) : '' }),
    stopped: t('scrPanelStoppedBody', { processed, total }),
  }[state];

  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-subheading font-semibold">
          <ScanLine className="size-4" aria-hidden />
          {t(TITLE_KEY[state])}
        </h2>
        <span className="text-caption tabular-nums text-subtle-foreground">{processed} / {total}</span>
      </div>
      {state !== 'saved' && <ScanProgressBar processed={processed} total={total} />}
      <p className="text-note text-muted-foreground">{body}</p>
      {state === 'scanning' ? (
        <Button variant="outline" onClick={scan.stop}>{t('scrStop')}</Button>
      ) : (
        // The saved scan's "Run a new scan" sits in the page header
        canRunLive &&
        state !== 'saved' && (
          <Button variant="outline" onClick={() => void scan.start()}>
            <RotateCw aria-hidden />
            {t('scrRunAgain')}
          </Button>
        )
      )}
    </Card>
  );
}
