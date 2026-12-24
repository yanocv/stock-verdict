import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Card } from '@/components/ui/card';
import type { VerdictRecommendation } from '@/types';
import { formatSavedDate } from '@/lib/demo/savedDate';
import { formatTime } from '@/utils/format';
import { useVerdictWord } from '@/features/verdict/components/VerdictBadge';
import { VERDICTS } from '../constants';
import type { ScreenerScan } from '../hooks/useScreenerScan';
import { ScanProgressBar } from './ScanProgressBar';

function Tile({ label, value, note, children }: { label: string; value: string; note: string; children?: ReactNode }) {
  return (
    <Card className="flex flex-col gap-1 p-4 md:p-5">
      <span className="text-note text-muted-foreground">{label}</span>
      <span className="text-[28px] font-bold leading-9 tabular-nums">{value}</span>
      <span className="text-caption break-keep text-subtle-foreground">{note}</span>
      {children}
    </Card>
  );
}

/** BUY / WAIT / AVOID counts and how far the scan is (Figma 01, Screener · wide) */
export function ScreenerTiles({ scan, counts }: { scan: ScreenerScan; counts: Record<VerdictRecommendation, number> }) {
  const t = useTranslations('common');
  const word = useVerdictWord();
  const { scanning, savedAsOf, scannedAt, processed, total } = scan;
  const countNote = t(scanning ? 'scrTileSoFar' : savedAsOf ? 'scrTileSaved' : 'scrTileThisScan');
  const scannedNote = scanning
    ? t('scrScanTime')
    : savedAsOf
      ? t('scrSavedOn', { date: formatSavedDate(savedAsOf) })
      : scannedAt
        ? t('scrScannedAtShort', { time: formatTime(scannedAt) })
        : '';

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
      {VERDICTS.map((v) => (
        <Tile key={v} label={word(v)} value={String(counts[v])} note={countNote} />
      ))}
      <Tile label={t('scrTileScanned')} value={`${processed} / ${total}`} note={scannedNote}>
        <ScanProgressBar processed={processed} total={total} className="mt-2" />
      </Tile>
    </div>
  );
}
