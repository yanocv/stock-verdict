'use client';

import { useState } from 'react';
import { FileSearch, ScanLine, SearchX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { DataBadge } from '@/components/common/DataBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { SavedScan } from '@/lib/demo/savedData';
import { formatSavedDate } from '@/lib/demo/savedDate';
import { lowCoverage } from '@/lib/screener/fieldCoverage';
import { useScreenerScan } from '../hooks/useScreenerScan';
import { FIELD_LABEL_KEYS, PAGE_SIZE } from '../constants';
import { countByVerdict, failedCount, filterResults, isFiltered, NO_FILTER, pageOf, industryGroupsOf, sortResults, type ScreenerFilter } from '../utils';
import { BasketCard } from './BasketCard';
import { HowToReadCard } from './HowToReadCard';
import { ScanPanel } from './ScanPanel';
import { ScreenerFilters } from './ScreenerFilters';
import { ScreenerHeader } from './ScreenerHeader';
import { ScreenerResultsTable } from './ScreenerResultsTable';
import { ScreenerTiles } from './ScreenerTiles';
import { TablePager } from './TablePager';

interface Props {
  /** The saved scan, read on the server; shown first so the page is never empty */
  saved: SavedScan | null;
  /** False on the live site, which always shows the saved scan (CALCULATIONS §1.2) */
  canRunLive: boolean;
}

/**
 * Screener (Figma 01, Screener · wide): title and actions, verdict tiles, then
 * the filter bar and table beside a panel that stays in view (scan progress,
 * basket so far, how to read this). The panel goes under the table below 1,024 px.
 */
export function ScreenerView({ saved, canRunLive }: Props) {
  const t = useTranslations('common');
  const scan = useScreenerScan(saved);
  const [filter, setFilter] = useState<ScreenerFilter>(NO_FILTER);
  const [page, setPage] = useState(1);
  // A new filter starts again on the first page
  const changeFilter = (next: ScreenerFilter) => {
    setFilter(next);
    setPage(1);
  };

  const sorted = sortResults(scan.results);
  const counts = countByVerdict(sorted);
  const failed = failedCount(sorted);
  const rows = filterResults(sorted, filter);
  const shown = pageOf(rows, page, PAGE_SIZE);
  // Skeleton rows only while more stocks can still arrive on this page
  const loading = scan.scanning && !isFiltered(filter) && shown.page === shown.pages;
  const nothingYet = scan.results.length === 0;
  // Live scan only: a key input most stocks lack means the data source changed (CALCULATIONS §1.2)
  const missingFields = lowCoverage(scan.results);

  const actions = scan.savedAsOf ? (
    <>
      <DataBadge type="sample">{t('sampleDataScan', { date: formatSavedDate(scan.savedAsOf) })}</DataBadge>
      {canRunLive && (
        <Button onClick={() => void scan.start()}>
          <ScanLine aria-hidden />
          {t('scrRunNew')}
        </Button>
      )}
    </>
  ) : (
    <>
      <Badge variant="tag" className="rounded-sm">{t('scrLiveScan')}</Badge>
      {saved && (
        <Button variant="outline" onClick={scan.loadSaved}>
          <FileSearch aria-hidden />
          {t('scrLoadSaved')}
        </Button>
      )}
    </>
  );

  return (
    <div className="flex w-full flex-col gap-6">
      <ScreenerHeader actions={actions} />
      <ScreenerTiles scan={scan} counts={counts} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <ScreenerFilters filter={filter} onChange={changeFilter} counts={counts} checked={sorted.length - failed} industries={industryGroupsOf(sorted)} />

          {scan.fatalError === 'busy' && (
            <Alert variant="warning" title={t('scrBusyTitle')}>
              {t('scrBusyBody')}
            </Alert>
          )}
          {scan.fatalError && scan.fatalError !== 'busy' && (
            <Alert
              variant="error"
              title={t('scrStoppedTitle')}
              action={canRunLive && <Button variant="outline" size="sm" onClick={() => void scan.start()}>{t('errorPageRetry')}</Button>}
            >
              {t('scrStoppedBody', { processed: scan.processed, total: scan.total })}
            </Alert>
          )}
          {failed > 0 && !scan.scanning && (
            <Alert variant="warning" title={t('scrPartlyFailedTitle', { n: failed, total: scan.total })}>
              {t('scrPartlyFailedBody')}
            </Alert>
          )}

          {missingFields.length > 0 && (
            <Alert variant="warning" title={t('scrFieldsTitle')}>
              <p>{t('scrFieldsBody')}</p>
              <ul className="mt-1 list-disc pl-5">
                {missingFields.map((c) => (
                  <li key={c.field}>{t('scrFieldsLine', { field: t(FIELD_LABEL_KEYS[c.field]), have: c.have, of: c.of })}</li>
                ))}
              </ul>
            </Alert>
          )}

          <Card className="overflow-hidden p-0">
            {rows.length > 0 || (scan.scanning && !isFiltered(filter)) ? (
              <>
                <ScreenerResultsTable rows={shown.rows} loading={loading} />
                {rows.length > 0 && <TablePager {...shown} count={rows.length} onPage={setPage} />}
              </>
            ) : nothingYet ? (
              <EmptyState icon={ScanLine} title={t('scrEmptyTitle')} body={t(canRunLive ? 'scrEmptyBody' : 'scrEmptyBodyLive')} />
            ) : (
              <EmptyState
                icon={SearchX}
                title={t('scrNoMatchTitle')}
                body={t('scrNoMatchBody')}
                action={<Button variant="outline" size="sm" onClick={() => changeFilter(NO_FILTER)}>{t('scrClearFilters')}</Button>}
              />
            )}
          </Card>
        </div>

        {/* Stays in view while the table scrolls, 24 px under the header */}
        <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-[calc(var(--spacing-header)+24px)]">
          <ScanPanel scan={scan} canRunLive={canRunLive} />
          <BasketCard results={scan.results} done={!scan.scanning && scan.done} />
          <HowToReadCard />
        </aside>
      </div>
    </div>
  );
}
