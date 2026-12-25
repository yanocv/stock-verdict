'use client';

import { CalendarClock, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { TRACK_RULES } from '@/lib/track/evaluate';
import { errorKey } from '@/utils/apiError';
import { formatDateTime } from '@/utils/format';
import { useTrackRecord } from '../hooks/useTrackRecord';
import { TRACK_ERROR_KEYS } from '../constants';
import { hasFinishedHold } from '../utils';
import { CohortCard } from './CohortCard';
import { TrackRecordHeader } from './TrackRecordHeader';
import { TrackRulesCard, TrackWhyCard } from './TrackRulesCard';
import { TrackSummaryCard } from './TrackSummaryCard';
import { TrackTiles } from './TrackTiles';

const LIMITS = { minCohorts: TRACK_RULES.minCompleteCohorts, minBuys: TRACK_RULES.minBuys };

/**
 * Track record vs TOPIX (design track-record-wide; CALCULATIONS §12), judged
 * on the server with live prices. Main column: the judgement note, tiles,
 * results by hold once a hold has finished, then every cohort; the fixed
 * rules beside it (stays in view from 1,024 px, under it below).
 */
export function TrackRecordView() {
  const t = useTranslations('common');
  const { data, isLoading, isFetching, error, refetch } = useTrackRecord();

  const actions = (
    <>
      {data && <span className="text-note text-muted-foreground">{t('trUpdated', { time: formatDateTime(data.generatedAt) })}</span>}
      <Button variant="outline" onClick={() => refetch()} loading={isFetching}>
        {!isFetching && <RefreshCw aria-hidden />}
        {t('trRefresh')}
      </Button>
    </>
  );

  return (
    <>
      <TrackRecordHeader actions={actions} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="flex min-w-0 flex-col gap-6">
          {error && (
            <Alert variant="error" title={t('trErrorTitle')} action={<Button size="sm" variant="outline" onClick={() => refetch()}>{t('errorPageRetry')}</Button>}>
              {t('trError', { message: t(errorKey(error, TRACK_ERROR_KEYS)) })}
            </Alert>
          )}
          {data?.benchmarkMissing && <Alert variant="warning">{t('trNoBenchmark')}</Alert>}

          {isLoading && (
            <>
              <Skeleton className="h-16 w-full" />
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
                {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
              </div>
              <Skeleton className="h-48 w-full" />
            </>
          )}

          {data && (
            <>
              {data.summary.judgement === 'preliminary' ? (
                <Alert variant="warning">
                  <span className="font-semibold">{t('trTooEarlyTitle')}</span>{' '}
                  {t('trTooEarlyBody', { counted: data.summary.counted, cohorts: TRACK_RULES.minCompleteCohorts, buys: TRACK_RULES.minBuys })}
                </Alert>
              ) : (
                <Alert variant={data.summary.judgement === 'works' ? 'success' : 'info'}>
                  {t(data.summary.judgement === 'works' ? 'trWorks' : 'trDoesNotWork')}
                </Alert>
              )}

              <TrackTiles summary={data.summary} />

              {hasFinishedHold(data.summary) && <TrackSummaryCard title={t('trResultsByHold')} summary={data.summary} {...LIMITS} />}
              {data.perVersion.length > 1 &&
                data.perVersion.map((v) => (
                  <TrackSummaryCard key={String(v.engineVersionId)} title={t('trEngine', { v: v.engineVersionId ?? '?' })} summary={v.summary} {...LIMITS} />
                ))}

              <section className="flex flex-col gap-4" aria-labelledby="tr-cohorts">
                <h2 id="tr-cohorts" className="text-[22px] font-bold leading-[26px] tracking-[-0.01em]">{t('trCohorts')}</h2>
                {data.results.length === 0 ? (
                  <Card>
                    <EmptyState icon={CalendarClock} title={t('trNoCohortsTitle')} body={t('trNoCohorts')} />
                  </Card>
                ) : (
                  data.results.map((r) => <CohortCard key={r.cohort.id} result={r} />)
                )}
              </section>
            </>
          )}
          <p className="text-caption text-subtle-foreground">{t('trDisclaimer')}</p>
        </div>

        <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-[calc(var(--spacing-header)+24px)]">
          <TrackRulesCard />
          <TrackWhyCard />
        </aside>
      </div>
    </>
  );
}
