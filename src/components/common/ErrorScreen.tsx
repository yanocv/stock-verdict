'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants/routes';
import { useReportError } from '@/hooks/useReportError';
import { ErrorState } from './ErrorState';

type Props = {
  error: Error & { digest?: string };
  retry: () => void;
};

/** Whole page that couldn't load, with Try again; shared by app/error.tsx and app/global-error.tsx */
export function ErrorScreen({ error, retry }: Props) {
  const t = useTranslations('common');
  useReportError(error);
  return (
    <ErrorState
      tone="error"
      code={t('errorPageCode')}
      title={t('errorPageTitle')}
      body={t('errorPageBody')}
      // Server errors reach the browser without details; the digest matches the server log
      detail={error.digest ? t('errorPageId', { id: error.digest }) : undefined}
      actions={
        <>
          <Button onClick={retry}>{t('errorPageRetry')}</Button>
          <Button variant="outline" asChild>
            <Link href={ROUTES.HOME}>{t('goHome')}</Link>
          </Button>
        </>
      }
    />
  );
}
