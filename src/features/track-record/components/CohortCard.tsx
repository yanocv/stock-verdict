'use client';

import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { SignedRatio } from '@/components/common/SignedRatio';
import type { CohortResult, ExitReason } from '@/lib/track/evaluate';
import { cn } from '@/lib/utils';
import { DASH, formatDateTime, formatSignedRatio } from '@/utils/format';
import { BENCHMARK_NAME } from '../constants';

const STATUS_KEY = { complete: 'trStatusComplete', 'in-progress': 'trStatusInProgress', 'not-started': 'trStatusNotStarted' } as const;
const EXIT_KEY: Partial<Record<ExitReason, string>> = { stop: 'trExitStop', delisted: 'trExitDelisted' };

/** Columns; `label` is used as is (the index name), `key` is translated; `narrow` columns hide on a phone */
const COLUMNS: { key?: string; label?: string; numeric?: boolean; narrow?: boolean }[] = [
  { key: 'trHold' },
  { key: 'trStatus' },
  { key: 'trBasket', numeric: true },
  { key: 'trBasketNoStop', numeric: true, narrow: true },
  { label: BENCHMARK_NAME, numeric: true, narrow: true },
  { key: 'trVsTopix', numeric: true },
  { key: 'trDrawdown', numeric: true, narrow: true },
];
const HIDE_NARROW = 'hidden sm:table-cell';

/** One month's cohort (design track-record-wide): month, BUYs, badges, a row per hold, the stocks as chips */
export function CohortCard({ result }: { result: CohortResult }) {
  const t = useTranslations('common');
  const c = result.cohort;
  const counted = !c.pilot && result.onSchedule;
  // The longest hold shows each stock's path so far
  const last = result.horizons[result.horizons.length - 1];

  return (
    <Card className="flex flex-col gap-4 p-5 md:p-6">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h3 className="text-heading tabular-nums">{c.month}</h3>
          <span className="text-note text-muted-foreground">{t('trBuys', { n: c.tickers.length })}</span>
          {c.pilot && <Badge variant="wait">{t('trPilot')}</Badge>}
          {!c.pilot && !result.onSchedule && <Badge variant="wait">{t('trLate')}</Badge>}
          {counted && <Badge variant="buy">{t('trCounted')}</Badge>}
        </div>
        <p className="text-caption text-subtle-foreground">
          {result.entryDate ? t('trBoughtAt', { date: result.entryDate }) : t('trEntryPending')}
          {!c.pilot && !result.onSchedule && ` · ${t('trRunAt', { time: formatDateTime(c.runAt) })}`}
          {c.engineVersionId !== null && ` · ${t('trEngine', { v: c.engineVersionId })}`}
        </p>
      </div>

      {c.tickers.length === 0 ? (
        <p className="text-note text-muted-foreground">{t('trNoBuy')}</p>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                {COLUMNS.map((col) => (
                  <TableHead key={col.key ?? col.label} className={cn(col.numeric && 'text-right', col.narrow && HIDE_NARROW)}>
                    {col.key ? t(col.key) : col.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.horizons.map((h) => (
                <TableRow key={h.months}>
                  <TableCell className="whitespace-nowrap">{t('trMonths', { n: h.months })}</TableCell>
                  <TableCell>
                    {t(STATUS_KEY[h.status])}
                    {h.status === 'complete' && h.endDate && <span className="text-subtle-foreground"> ({h.endDate})</span>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums"><SignedRatio value={h.basket} /></TableCell>
                  <TableCell className={cn('text-right tabular-nums', HIDE_NARROW)}><SignedRatio value={h.basketNoStop} /></TableCell>
                  <TableCell className={cn('text-right tabular-nums', HIDE_NARROW)}><SignedRatio value={h.benchmark} /></TableCell>
                  <TableCell className="text-right font-medium tabular-nums"><SignedRatio value={h.excess} /></TableCell>
                  <TableCell className={cn('text-right tabular-nums', HIDE_NARROW)}>{h.maxDrawdown === null ? DASH : formatSignedRatio(-h.maxDrawdown)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {last && (
            <ul className="flex flex-wrap gap-2" aria-label={t('trStocks')}>
              {last.stocks.map((s) => {
                const exit = s.exitReason ? EXIT_KEY[s.exitReason] : undefined;
                return (
                  <li key={s.ticker} className="flex items-center gap-1.5 rounded-md border bg-card px-2.5 py-1 text-caption">
                    <span className="font-semibold">{s.ticker}</span>
                    <SignedRatio value={s.ret} className="tabular-nums" />
                    {exit && <span className="text-subtle-foreground">· {t(exit)} {s.exitDate}</span>}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}
