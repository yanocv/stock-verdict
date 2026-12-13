'use client';

import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

/**
 * AI summary (written by Claude in the user's language), or "Summary
 * unavailable" with Retry when the AI didn't answer (Figma 02 Stock check · AI
 * summary failed). The verdict never depends on it.
 */
export function AINarrativeCard({ narrative, failed, onRetry }: { narrative: string | null; failed: boolean; onRetry?: () => void }) {
  const t = useTranslations('common');
  if (!narrative && !failed) {
    return null;
  }
  return (
    <Card className="flex flex-col gap-3 px-5 py-4 md:px-6 md:py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-subheading font-semibold">{t('aiSummaryTitle')}</h3>
        <span className="text-caption text-subtle-foreground">{t('aiSummaryBy')}</span>
      </div>
      {narrative ? (
        <p className="text-body leading-relaxed">{narrative}</p>
      ) : (
        <Alert
          variant="error"
          title={t('aiSummaryFailedTitle')}
          action={onRetry && <Button variant="outline" size="sm" onClick={onRetry}>{t('errorPageRetry')}</Button>}
        >
          {t('aiSummaryFailedBody')}
        </Alert>
      )}
    </Card>
  );
}
