'use client';

import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { SignedRatio } from '@/components/common/SignedRatio';
import type { CohortResult, ExitReason } from '@/lib/track/evaluate';
import { cn } from '@/lib/utils';
import { DASH, formatDateTime, formatSignedRatio } from '@/utils/format';
import { BENCHMARK_NAME } from './constants';

const STATUS_KEY = { complete: 'trStatusComplete', 'in-progress': 'trStatusInProgress', 'not-started': 'trStatusNotStarted' } as const;
const EXIT_KEY: Record<ExitReason, string> = { held: 'trExitHeld', stop: 'trExitStop', delisted: 'trExitDelisted', 'to-date': 'trExitToDate' };

/** Column headings; `label` is used as is (the index name), `key` is translated */
const COLUMNS: { key?: string; label?: string; numeric?: boolean }[] = [
  { key: 'trHold' },
  { key: 'trStatus' },
  { key: 'trBasket', numeric: true },
  { key: 'trBasketNoStop', numeric: true },
  { label: BENCHMARK_NAME, numeric: true },
  { key: 'trVsTopix', numeric: true },
  { key: 'trDrawdown', numeric: true },
];

export function CohortCard({ result }: { result: CohortResult }) {
  const t = useTranslations('common');
  const c = result.cohort;
  const counted = !c.pilot && result.onSchedule;
  // The longest hold shows each stock's path so far
  const last = result.horizons[result.horizons.length - 1]!;

  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          {c.month}
          <span className="text-sm font-normal text-muted-foreground">{t('trBuys', { n: c.tickers.length })}</span>
          {c.pilot && <Badge variant="wait">{t('trPilot')}</Badge>}
          {!c.pilot && !result.onSchedule && <Badge variant="wait">{t('trLate')}</Badge>}
          {counted && <Badge variant="buy">{t('trCounted')}</Badge>}
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          {t('trRunEntry', {
            run: formatDateTime(c.runAt),
            entry: result.entryDate ?? t('trEntryPending'),
          })}
          {c.engineVersionId !== null && ` · ${t('trEngine', { v: c.engineVersionId })}`}
        </p>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {c.tickers.length === 0 ? (
          <p className="text-muted-foreground">{t('trNoBuy')}</p>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  {COLUMNS.map((col) => (
                    <TableHead key={col.key ?? col.label} className={cn(col.numeric && 'text-right')}>
                      {col.key ? t(col.key) : col.label}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.horizons.map((h) => (
                  <TableRow key={h.months}>
                    <TableCell>{t('trMonths', { n: h.months })}</TableCell>
                    <TableCell className="text-xs">
                      {t(STATUS_KEY[h.status])}
                      {h.endDate && <span className="text-muted-foreground"> ({h.endDate})</span>}
                    </TableCell>
                    <TableCell className="text-right"><SignedRatio value={h.basket} /></TableCell>
                    <TableCell className="text-right"><SignedRatio value={h.basketNoStop} /></TableCell>
                    <TableCell className="text-right"><SignedRatio value={h.benchmark} /></TableCell>
                    <TableCell className="text-right font-medium"><SignedRatio value={h.excess} /></TableCell>
                    <TableCell className="text-right">{h.maxDrawdown === null ? DASH : formatSignedRatio(-h.maxDrawdown)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
              {last.stocks.map((s) => (
                <span key={s.ticker}>
                  <span className="font-medium">{s.ticker}</span>{' '}
                  <SignedRatio value={s.ret} />
                  {s.exitReason && (s.exitReason === 'stop' || s.exitReason === 'delisted') && (
                    <span className="text-muted-foreground"> ({t(EXIT_KEY[s.exitReason])} {s.exitDate})</span>
                  )}
                </span>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
