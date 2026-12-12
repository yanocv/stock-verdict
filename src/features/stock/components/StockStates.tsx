'use client';

import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';

/** While the full analysis runs (about 10–20 s): skeletons shaped like the verdict card, and what is happening */
export function AnalyzingState({ ticker }: { ticker: string }) {
  const t = useTranslations('common');
  return (
    <div className="flex w-full max-w-4xl flex-col gap-4" aria-live="polite">
      <p className="text-note text-muted-foreground">
        {t('analyzing', { ticker: ticker.toUpperCase() })} {t('analyzingSubtitle')}
      </p>
      <div className="flex flex-col gap-4 rounded-lg border bg-card p-5 shadow-card">
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-6 w-56" />
            <Skeleton className="h-3.5 w-40" />
          </div>
          <Skeleton className="h-8 w-28" />
        </div>
        <Skeleton className="h-[72px] w-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    </div>
  );
}

/** The check failed: message at the top of the content (05 Design, server errors before login) */
export function StockError({ message }: { message?: string }) {
  const t = useTranslations('common');
  return (
    <Alert variant="error" title={t('errorTitle')} className="max-w-lg">
      {message || t('errorFallback')}
    </Alert>
  );
}

/** Before any search */
export function SearchHint() {
  const t = useTranslations('common');
  return (
    <div className="space-y-2 py-8 text-center text-muted-foreground">
      <p>{t('emptyState')}</p>
      <p className="text-caption">{t('emptyStateHint')}</p>
    </div>
  );
}
