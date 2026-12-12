'use client';

import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/alert';

/**
 * Home, Checking (Figma 01 Home): under the search while the analysis runs
 * (about 10–20 s). The button spins and the loading bar runs under the header.
 */
export function CheckingNote({ name }: { name: string }) {
  const t = useTranslations('common');
  return (
    <p className="text-note text-muted-foreground md:text-center" aria-live="polite">
      {/* "SoftBank Group Corp." + "…" would read "Corp.…" */}
      {t('searchCheckingNote', { name: name.replace(/\.$/, '') })}
    </p>
  );
}

/** The check failed: message at the top of the content (05 Design, server errors before login) */
export function StockError({ message }: { message?: string }) {
  const t = useTranslations('common');
  return (
    <Alert variant="error" title={t('errorTitle')} className="mx-auto max-w-[648px]">
      {message || t('errorFallback')}
    </Alert>
  );
}
