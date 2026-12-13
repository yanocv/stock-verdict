'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { DataBadge } from '@/components/common/DataBadge';
import { Card } from '@/components/ui/card';
import { ROUTES, stockHref } from '@/constants/routes';
import { displayTicker } from '@/features/stock/utils';
import { VerdictBadge } from '@/features/verdict/components/VerdictBadge';
import type { ScreenerResult } from '@/lib/screener/screenerRow';
import { formatDate, formatMoney } from '@/utils/format';
import { highlightReason } from '../utils';
import { HomeSection } from './HomeSection';

function ScanCard({ row }: { row: ScreenerResult }) {
  const t = useTranslations('common');
  const reason = highlightReason(row);
  return (
    <Link href={stockHref(row.ticker)} className="group min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-ring">
      <Card className="flex h-full flex-col gap-2.5 px-6 py-5 transition-colors group-hover:border-border-strong">
        <div className="flex items-center justify-between gap-2">
          <VerdictBadge recommendation={row.recommendation} />
          <span className="text-caption text-subtle-foreground">
            {t('homeScore')} <span className="text-body font-semibold text-foreground">{row.score.toFixed(1)}</span>/10
          </span>
        </div>
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="flex min-w-0 gap-1.5 text-subheading">
            <span className="truncate font-semibold">{row.name}</span>
            <span className="shrink-0 font-medium text-subtle-foreground">{displayTicker(row.ticker)}</span>
          </p>
          <span className="truncate text-caption text-subtle-foreground">{row.sector}</span>
        </div>
        {/* Money uses the browser's locale (¥ or ￥), so the server's text may differ: React keeps it */}
        <dl className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-note text-muted-foreground">
          <div className="flex gap-1">
            <dt>{t('homeCardPrice')}</dt>
            <dd className="font-semibold text-foreground tabular-nums" suppressHydrationWarning>{formatMoney(row.currentPrice, row.currency)}</dd>
          </div>
          <div className="flex gap-1">
            <dt>{t('homeCardFairValue')}</dt>
            <dd className="font-semibold text-foreground tabular-nums" suppressHydrationWarning>{formatMoney(row.fairValue, row.currency)}</dd>
          </div>
        </dl>
        <p className="text-note text-muted-foreground">{t(reason.key, reason.values)}</p>
      </Card>
    </Link>
  );
}

/**
 * "From the latest Nikkei 225 scan" on Home: four cards from the saved scan
 * (CALCULATIONS §1.2, pick rule in `scanHighlights`), each opening that stock.
 * Hidden when there is no saved scan.
 */
export function ScanHighlights({ rows, takenAt }: { rows: readonly ScreenerResult[]; takenAt: string | null }) {
  const t = useTranslations('common');
  if (rows.length === 0) {
    return null;
  }
  return (
    <HomeSection
      id="scan-title"
      title={t('homeScanTitle')}
      lead={t('homeScanLead')}
      extra={takenAt && <DataBadge type="sample">{t('sampleDataScan', { date: formatDate(takenAt, 'JST') })}</DataBadge>}
      link={{ href: ROUTES.SCREENER, label: t('homeScanLink') }}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {rows.map((row) => <ScanCard key={row.ticker} row={row} />)}
      </div>
    </HomeSection>
  );
}
