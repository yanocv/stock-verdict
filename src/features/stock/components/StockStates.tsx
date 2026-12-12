'use client';

import { AlertCircle, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

/** While the full analysis runs (about 10–20 s) */
export function AnalyzingState({ ticker }: { ticker: string }) {
  const t = useTranslations('common');
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-muted-foreground">
      <Loader2 className="h-8 w-8 animate-spin" />
      <p className="text-sm">{t('analyzing', { ticker: ticker.toUpperCase() })}</p>
      <p className="text-xs">{t('analyzingSubtitle')}</p>
    </div>
  );
}

export function StockError({ message }: { message?: string }) {
  const t = useTranslations('common');
  return (
    <div className="flex items-start gap-3 p-4 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive w-full max-w-lg">
      <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
      <div>
        <p className="font-semibold text-sm">{t('errorTitle')}</p>
        <p className="text-sm mt-1">{message || t('errorFallback')}</p>
      </div>
    </div>
  );
}

/** Before any search */
export function EmptyState() {
  const t = useTranslations('common');
  return (
    <div className="text-center text-muted-foreground text-sm py-8 space-y-2">
      <p>{t('emptyState')}</p>
      <p className="text-xs">{t('emptyStateHint')}</p>
    </div>
  );
}
