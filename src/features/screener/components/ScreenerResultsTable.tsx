'use client';

import Link from 'next/link';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { VerdictBadge } from '@/features/verdict/components/VerdictBadge';
import { stockHref } from '@/constants/routes';
import type { ScreenerResult } from '@/lib/screener/screenerRow';
import { cn } from '@/lib/utils';
import { companyName } from '@/utils/companyName';
import { DASH, formatMoney, formatSignedPercent } from '@/utils/format';
import { SCORE_BAR_CLASS, scoreTone } from '@/utils/score';
import { displayTicker } from '@/utils/search';
import { SKELETON_ROWS } from '../constants';
import { useIndustryLabel } from '../hooks/useIndustryLabel';
import { industryGroupOf, upsideBar } from '../utils';

/**
 * Columns hidden where the table is narrow: phones (390 px), and 1,024–1,279 px
 * where the side panel takes 400 px of the row
 */
const HIDE = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', fair: 'hidden md:table-cell lg:hidden xl:table-cell' } as const;

function ScoreCell({ score }: { score: number }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="w-7 font-semibold tabular-nums">{score.toFixed(1)}</span>
      <span className="hidden h-1.5 w-14 overflow-hidden rounded-full bg-subtle sm:block" aria-hidden>
        <span className={cn('block h-full rounded-full', SCORE_BAR_CLASS[scoreTone(score)])} style={{ width: `${Math.min(100, score * 10)}%` }} />
      </span>
    </span>
  );
}

function UpsideCell({ upside }: { upside: number }) {
  const bar = upsideBar(upside);
  return (
    <span className="flex items-center justify-end gap-3">
      <span className={cn('font-semibold tabular-nums', bar.up ? 'text-up' : 'text-down')}>{formatSignedPercent(upside, 0)}</span>
      {/* Bar only from 1,280 px, where the row has room for it */}
      <span className="relative hidden h-1.5 w-24 rounded-full bg-subtle xl:block" aria-hidden>
        <span className="absolute inset-y-[-2px] left-1/2 w-px bg-border-strong" />
        <span className={cn('absolute inset-y-0 rounded-full', bar.up ? 'bg-up' : 'bg-down')} style={{ left: `${bar.left}%`, width: `${bar.width}%` }} />
      </span>
    </span>
  );
}

/**
 * The ranked table (Figma 01, Screener · wide): verdict with a data-warning
 * mark, score with bar, company, price, fair value, upside with bar, Open.
 * While a scan runs, skeleton rows stand for the stocks still to come.
 */
export function ScreenerResultsTable({ rows, loading }: { rows: ScreenerResult[]; loading: boolean }) {
  const t = useTranslations('common');
  const locale = useLocale();
  const industryLabel = useIndustryLabel();
  const columns = [
    { key: 'scrColVerdict' },
    { key: 'scrColScore', className: HIDE.sm },
    { key: 'scrColCompany' },
    { key: 'scrColPrice', className: 'text-right' },
    { key: 'scrColFairValue', className: cn('text-right', HIDE.fair) },
    { key: 'scrColUpside', className: cn('text-right', HIDE.md) },
  ];

  return (
    <Table>
      <TableHeader>
        <TableRow>
          {columns.map((c) => (
            <TableHead key={c.key} className={c.className}>{t(c.key)}</TableHead>
          ))}
          <TableHead><span className="sr-only">{t('scrColOpen')}</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.ticker}>
            <TableCell>
              {r.error ? (
                <span className="text-muted-foreground">{DASH}</span>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <VerdictBadge recommendation={r.recommendation} />
                  {r.dataWarnings > 0 && (
                    <AlertTriangle className="size-4 text-warning" role="img" aria-label={t('dataWarningsShort', { count: r.dataWarnings })} />
                  )}
                </span>
              )}
            </TableCell>
            <TableCell className={HIDE.sm}>{r.error ? <span className="text-muted-foreground">{DASH}</span> : <ScoreCell score={r.score} />}</TableCell>
            <TableCell className="min-w-0">
              <span className="block font-semibold">
                {companyName(r.ticker, r.name, locale)} <span className="font-normal text-subtle-foreground">{displayTicker(r.ticker)}</span>
              </span>
              <span className="block text-caption text-subtle-foreground">
                {/* Phones have no score column: the score goes under the name (Figma 01, Mobile · Screener) */}
                {!r.error && <span className="sm:hidden">{t('scrScoreShort', { score: r.score.toFixed(1) })} · </span>}
                {r.error ? t('scrRowFailed') : industryLabel(industryGroupOf(r))}
              </span>
            </TableCell>
            <TableCell className="text-right font-semibold tabular-nums">{r.currentPrice > 0 ? formatMoney(r.currentPrice, r.currency) : DASH}</TableCell>
            <TableCell className={cn('text-right tabular-nums text-muted-foreground', HIDE.fair)}>{formatMoney(r.fairValue, r.currency, { max: 0 })}</TableCell>
            <TableCell className={cn('text-right', HIDE.md)}>{r.upside !== null ? <UpsideCell upside={r.upside} /> : <span className="text-muted-foreground">{DASH}</span>}</TableCell>
            <TableCell className="text-right">
              {!r.error && (
                <Button asChild variant="link" size="sm">
                  <Link href={stockHref(r.ticker)} aria-label={t('scrOpenStock', { name: companyName(r.ticker, r.name, locale) })}>
                    {/* Arrow only on phones and at 1,024–1,279 px; the link keeps its name for screen readers */}
                    <span className="hidden sm:inline lg:hidden xl:inline">{t('scrOpen')}</span>
                    <ArrowRight aria-hidden />
                  </Link>
                </Button>
              )}
            </TableCell>
          </TableRow>
        ))}
        {loading &&
          Array.from({ length: SKELETON_ROWS }, (_, i) => (
            <TableRow key={`skeleton-${i}`} aria-hidden>
              <TableCell><Skeleton className="h-3.5 w-12" /></TableCell>
              <TableCell className={HIDE.sm}><Skeleton className="h-3.5 w-16" /></TableCell>
              <TableCell><Skeleton className="h-3.5 w-40 max-w-full" /></TableCell>
              <TableCell><Skeleton className="ml-auto h-3.5 w-14" /></TableCell>
              <TableCell className={HIDE.fair}><Skeleton className="ml-auto h-3.5 w-14" /></TableCell>
              <TableCell className={HIDE.md}><Skeleton className="ml-auto h-3.5 w-28" /></TableCell>
              <TableCell><Skeleton className="ml-auto h-3.5 w-10" /></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}
