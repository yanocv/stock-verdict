'use client';

import { useTranslations } from 'next-intl';
import { ChartLine } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { VsIndex } from '@/lib/portfolio/vsIndex';
import { formatSignedRatio } from '@/utils/format';
import { signedPoints } from '../utils';
import { INDEX_NAMES } from '../constants';

/** Open positions against their market's index since each was bought (CALCULATIONS §11.1). Display only. */
export function VsIndexCard({ vs }: { vs: VsIndex }) {
  const t = useTranslations('common');
  if (vs.positions.length === 0) {
    return null;
  }
  const rows = [
    ...vs.markets.map((m) => ({ key: `all-${m.market}`, label: t('vsAll', { index: INDEX_NAMES[m.market], n: m.positions }), ...m, total: true })),
    ...vs.positions.map((p) => ({ key: p.ticker, label: p.ticker, ...p, total: false })),
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ChartLine className="w-4 h-4" />
          {t('vsTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('riskSwingsStock')}</TableHead>
              <TableHead className="text-right">{t('vsYours')}</TableHead>
              <TableHead className="text-right">{t('vsIndex')}</TableHead>
              <TableHead className="text-right">{t('vsDiff')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.key} className={r.total ? 'font-medium' : undefined}>
                <TableCell>{r.total ? r.label : `${r.label} (${INDEX_NAMES[r.market]})`}</TableCell>
                <TableCell className="text-right">{formatSignedRatio(r.gainPct)}</TableCell>
                <TableCell className="text-right">{formatSignedRatio(r.indexPct)}</TableCell>
                <TableCell className={r.diff >= 0 ? 'text-right text-up' : 'text-right text-down'}>{t('vsPoints', { value: signedPoints(r.diff) })}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="text-xs text-muted-foreground">{t('vsNote')}</p>
      </CardContent>
    </Card>
  );
}
