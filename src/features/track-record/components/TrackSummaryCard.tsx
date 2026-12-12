'use client';

import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { SignedRatio } from '@/components/common/SignedRatio';
import type { TrackSummary } from '@/lib/track/evaluate';
import { cn } from '@/lib/utils';
import { DASH, formatRatio, formatSignedRatio } from '@/utils/format';

interface Props {
  title: string;
  summary: TrackSummary;
  minCohorts: number;
  minBuys: number;
}

const JUDGEMENT_KEY = { preliminary: 'trPreliminary', works: 'trWorks', 'does-not-work': 'trDoesNotWork' } as const;

const COLUMNS: { key: string; numeric?: boolean }[] = [
  { key: 'trHold' },
  { key: 'trFinished', numeric: true },
  { key: 'trAvgVsTopix', numeric: true },
  { key: 'trAvgNoStop', numeric: true },
  { key: 'trBeatShare', numeric: true },
  { key: 'trWorstDrawdown', numeric: true },
];

export function TrackSummaryCard({ title, summary, minCohorts, minBuys }: Props) {
  const t = useTranslations('common');
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className={summary.judgement === 'preliminary' ? 'text-muted-foreground' : 'font-medium'}>
          {t(JUDGEMENT_KEY[summary.judgement], { cohorts: minCohorts, buys: minBuys })}
        </p>
        <p className="text-xs text-muted-foreground">
          {t('trCounts', { counted: summary.counted, buys: summary.buys, empty: summary.emptyMonths })}
        </p>
        <Table>
          <TableHeader>
            <TableRow>
              {COLUMNS.map((col) => (
                <TableHead key={col.key} className={cn(col.numeric && 'text-right')}>{t(col.key)}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {summary.horizons.map((h) => (
              <TableRow key={h.months}>
                <TableCell>{t('trMonths', { n: h.months })}</TableCell>
                <TableCell className="text-right">{h.completeCohorts}</TableCell>
                <TableCell className="text-right"><SignedRatio value={h.avgExcess} /></TableCell>
                <TableCell className="text-right"><SignedRatio value={h.avgExcessNoStop} /></TableCell>
                <TableCell className="text-right">{h.beatShare === null ? DASH : formatRatio(h.beatShare, 0)}</TableCell>
                <TableCell className="text-right">{h.worstDrawdown === null ? DASH : formatSignedRatio(-h.worstDrawdown)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
