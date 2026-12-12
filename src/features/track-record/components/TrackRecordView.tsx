'use client';

import { Loader2, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { ErrorText, LoadingSpinner } from '@/components/common/StatusMessage';
import { TRACK_RULES } from '@/lib/track/evaluate';
import { useTrackRecord } from '../hooks/useTrackRecord';
import { TrackSummaryCard } from './TrackSummaryCard';
import { CohortCard } from './CohortCard';

const LIMITS = { minCohorts: TRACK_RULES.minCompleteCohorts, minBuys: TRACK_RULES.minBuys };

/** Judged on the server (CALCULATIONS §12); summary per engine version, then every cohort */
export function TrackRecordView() {
  const t = useTranslations('common');
  const { data, isLoading, isFetching, error, refetch } = useTrackRecord();

  return (
    <>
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

      {isLoading && <LoadingSpinner />}
      {error && <ErrorText>{t('trError', { message: error.message })}</ErrorText>}
      {data?.benchmarkMissing && <p className="text-sm text-warning">{t('trNoBenchmark')}</p>}

      {data && (
        <>
          <TrackSummaryCard title={t('trAllCounted')} summary={data.summary} {...LIMITS} />
          {data.perVersion.map((v) => (
            <TrackSummaryCard key={String(v.engineVersionId)} title={t('trEngine', { v: v.engineVersionId ?? '?' })} summary={v.summary} {...LIMITS} />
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
    </>
  );
}
