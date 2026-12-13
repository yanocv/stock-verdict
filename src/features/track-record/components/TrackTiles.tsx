'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Card } from '@/components/ui/card';
import { ScanProgressBar } from '@/features/screener/components/ScanProgressBar';
import { TRACK_RULES } from '@/lib/track/evaluate';
import type { TrackSummary } from '@/lib/track/evaluate';
import { cn } from '@/lib/utils';
import { DASH, formatSignedRatio } from '@/utils/format';
import { trackTiles } from '../utils';

function Tile({ label, value, note, valueClassName, children }: { label: string; value: string; note: string; valueClassName?: string; children?: ReactNode }) {
  return (
    <Card className="flex flex-col gap-1 p-4 md:p-5">
      <span className="text-note text-muted-foreground">{label}</span>
      <span className={cn('text-[28px] font-bold leading-9 tabular-nums', valueClassName)}>{value}</span>
      <span className="text-caption text-subtle-foreground">{note}</span>
      {children}
    </Card>
  );
}

const LONGEST = Math.max(...TRACK_RULES.holdMonths);

/** Finished cohorts and BUYs against what a result needs, then the average vs TOPIX and the worst drawdown */
export function TrackTiles({ summary }: { summary: TrackSummary }) {
  const t = useTranslations('common');
  const x = trackTiles(summary);
  const avgTone = x.avgExcess === null ? undefined : x.avgExcess > 0 ? 'text-up' : x.avgExcess < 0 ? 'text-down' : undefined;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
      <Tile label={t('trTileFinished')} value={`${x.finished} / ${TRACK_RULES.minCompleteCohorts}`} note={t('trTileNeeded')}>
        <ScanProgressBar processed={Math.min(x.finished, TRACK_RULES.minCompleteCohorts)} total={TRACK_RULES.minCompleteCohorts} className="mt-2" />
      </Tile>
      <Tile label={t('trTileBuys')} value={`${x.buys} / ${TRACK_RULES.minBuys}`} note={t('trTileNeeded')}>
        <ScanProgressBar processed={Math.min(x.buys, TRACK_RULES.minBuys)} total={TRACK_RULES.minBuys} className="mt-2" />
      </Tile>
      <Tile
        label={t('trAvgVsTopix')}
        value={x.avgExcess === null ? DASH : formatSignedRatio(x.avgExcess)}
        note={t('trTileAfter', { n: LONGEST })}
        valueClassName={avgTone}
      />
      <Tile
        label={t('trWorstDrawdown')}
        value={x.worstDrawdown === null ? DASH : formatSignedRatio(-x.worstDrawdown)}
        note={t('trTileAnyCohort')}
        valueClassName={x.worstDrawdown ? 'text-down' : undefined}
      />
    </div>
  );
}
