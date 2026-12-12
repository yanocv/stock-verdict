'use client';

import { RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useReportError } from '@/hooks/useReportError';
import { FullPageMessage } from './PageMessage';

type Props = {
  error: Error & { digest?: string };
  retry: () => void;
};

/** Full-screen error with Retry; shared by app/error.tsx and app/global-error.tsx */
export function ErrorScreen({ error, retry }: Props) {
  const t = useTranslations('common');
  useReportError(error);
  // Server errors reach the browser without details; the digest matches the server log
  const lines = [t('errorPageBody'), ...(error.digest ? [t('errorPageId', { id: error.digest })] : [])];

  return (
    <FullPageMessage
      type="error"
      title={t('errorPageTitle')}
      lines={lines}
      action={
        <Button onClick={retry} className="gap-2">
          <RotateCcw className="w-4 h-4" />
          {t('errorPageRetry')}
        </Button>
      }
    />
  );
}
