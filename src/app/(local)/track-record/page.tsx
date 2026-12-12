'use client';

import Link from 'next/link';
import { ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useTrackRecord } from '@/features/track-record/hooks/useTrackRecord';
import { TrackSummaryCard } from '@/features/track-record/components/TrackSummaryCard';
import { CohortCard } from '@/features/track-record/components/CohortCard';
import { TRACK_RULES } from '@/lib/track/evaluate';

/** TOPIX track record (CALCULATIONS §12): fetched and judged on the server; cards render. */
export default function TrackRecordPage() {
  const t = useTranslations('common');
  const { data, isLoading, isFetching, error, refetch } = useTrackRecord();
  const limits = { minCohorts: TRACK_RULES.minCompleteCohorts, minBuys: TRACK_RULES.minBuys };

  return (
    <div className="min-h-screen flex flex-col items-center p-6 sm:p-8 gap-6">
      <header className="flex flex-col items-center gap-2 text-center w-full max-w-4xl pt-8">
        <h1 className="text-3xl font-bold tracking-tight">{t('trTitle')}</h1>
        <p className="text-muted-foreground text-sm max-w-2xl">
          {t('trSubtitle', { stop: TRACK_RULES.stopPct * 100, cost: TRACK_RULES.costPerSide * 100 })}
        </p>
        <p className="text-xs text-muted-foreground">{t('trHowToRun')}</p>
        <Link href="/" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          {t('pfBack')}
        </Link>
      </header>

      <div className="w-full max-w-4xl flex flex-col gap-6">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching} className="gap-2">
            {isFetching ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {t('trRefresh')}
          </Button>
          {data && (
            <span className="text-xs text-muted-foreground">
              {t('trUpdated', { time: new Date(data.generatedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) })}
            </span>
          )}
        </div>

        {isLoading && <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />}
        {error && <p className="text-sm text-red-500">{t('trError', { message: error.message })}</p>}
        {data?.benchmarkMissing && <p className="text-sm text-amber-600">{t('trNoBenchmark')}</p>}

        {data && (
          <>
            <TrackSummaryCard title={t('trAllCounted')} summary={data.summary} {...limits} />
            {data.perVersion.map((v) => (
              <TrackSummaryCard key={String(v.engineVersionId)} title={t('trEngine', { v: v.engineVersionId ?? '?' })} summary={v.summary} {...limits} />
            ))}
            <h2 className="text-lg font-semibold">{t('trCohorts')}</h2>
            {data.results.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('trNoCohorts')}</p>
            ) : (
              data.results.map((r) => <CohortCard key={r.cohort.id} result={r} />)
            )}
          </>
        )}
        <p className="text-xs text-muted-foreground text-center">{t('trDisclaimer')}</p>
      </div>
    </div>
  );
}
