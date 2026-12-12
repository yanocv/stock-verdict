'use client';

import Link from 'next/link';
import { AlertTriangle, ExternalLink, Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { VerdictBadge } from '@/features/verdict/components/VerdictBadge';
import { stockHref } from '@/constants/routes';
import type { ScreenerResult } from '@/lib/screener/screenerRow';
import { cn } from '@/lib/utils';
import { DASH, formatMoney, formatSignedPercent } from '@/utils/format';
import { SCORE_TEXT_CLASS, scoreTone } from '@/utils/score';
import { countByVerdict, sortResults } from '../utils';

interface Props {
  results: ScreenerResult[];
}

/** Column headings; `wide` columns only show on larger screens */
const COLUMNS: { key: string; numeric?: boolean; wide?: 'sm' | 'md' }[] = [
  { key: 'scrColVerdict' },
  { key: 'scrColScore' },
  { key: 'scrColTicker' },
  { key: 'scrColCompany', wide: 'sm' },
  { key: 'scrColPrice', numeric: true },
  { key: 'scrColFairValue', numeric: true, wide: 'md' },
  { key: 'scrColUpside', numeric: true, wide: 'md' },
];

const WIDE_CLASS = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell' } as const;

/** Upside of more than ±5% gets an arrow; smaller moves count as flat */
function UpsideIcon({ upside }: { upside: number }) {
  if (upside > 5) {
    return <TrendingUp className="w-3 h-3 text-up" />;
  }
  if (upside < -5) {
    return <TrendingDown className="w-3 h-3 text-down" />;
  }
  return <Minus className="w-3 h-3 text-muted-foreground" />;
}

export function ScreenerResultsTable({ results }: Props) {
  const t = useTranslations('common');
  const sorted = sortResults(results);
  if (sorted.length === 0) {
    return null;
  }
  const counts = countByVerdict(sorted);

  return (
    <div className="w-full space-y-4">
      <div className="flex gap-3 flex-wrap text-sm">
        {(['BUY', 'WAIT', 'AVOID'] as const).map((v) => (
          <span key={v} className="inline-flex items-center gap-1.5 font-medium">
            <span className="tabular-nums">{counts[v]}</span>
            <VerdictBadge recommendation={v} />
          </span>
        ))}
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40">
              {COLUMNS.map((col) => (
                <TableHead key={col.key} className={cn('uppercase tracking-wide', col.numeric && 'text-right', col.wide && WIDE_CLASS[col.wide])}>
                  {t(col.key)}
                </TableHead>
              ))}
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map((r) => (
              <TableRow key={r.ticker} className={cn(r.error && 'opacity-40')}>
                <TableCell>
                  {r.error ? (
                    <span className="text-xs text-muted-foreground">{DASH}</span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <VerdictBadge recommendation={r.recommendation} />
                      {r.dataWarnings > 0 && (
                        <span title={t('dataWarningsShort', { count: r.dataWarnings })} aria-label={t('dataWarningsShort', { count: r.dataWarnings })}>
                          <AlertTriangle className="w-3.5 h-3.5 text-warning" />
                        </span>
                      )}
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  <span className={cn('font-semibold tabular-nums', SCORE_TEXT_CLASS[scoreTone(r.score)])}>
                    {r.error ? DASH : r.score.toFixed(1)}
                  </span>
                </TableCell>
                <TableCell className="font-mono font-medium">{r.ticker.replace('.T', '')}</TableCell>
                <TableCell className={cn('text-muted-foreground', WIDE_CLASS.sm)}>{r.name}</TableCell>
                <TableCell className="text-right tabular-nums">{r.currentPrice > 0 ? formatMoney(r.currentPrice, r.currency) : DASH}</TableCell>
                <TableCell className={cn('text-right tabular-nums text-muted-foreground', WIDE_CLASS.md)}>
                  {formatMoney(r.fairValue, r.currency, { max: 0 })}
                </TableCell>
                <TableCell className={cn('text-right', WIDE_CLASS.md)}>
                  {r.upside !== null ? (
                    <span className={cn('flex items-center justify-end gap-1', r.upside > 0 ? 'text-up' : 'text-down')}>
                      <UpsideIcon upside={r.upside} />
                      <span className="tabular-nums">{formatSignedPercent(r.upside, 0)}</span>
                    </span>
                  ) : DASH}
                </TableCell>
                <TableCell className="text-right">
                  {!r.error && (
                    <Button asChild variant="outline" size="sm" className="gap-1 px-2 text-xs sm:px-3">
                      <Link href={stockHref(r.ticker)}>
                        {/* Icon only on phones so the row fits at 390 px; the word stays as the link's name */}
                        <span className="sr-only sm:not-sr-only">{t('scrAnalyze')}</span>
                        <ExternalLink className="w-3 h-3" aria-hidden />
                      </Link>
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
