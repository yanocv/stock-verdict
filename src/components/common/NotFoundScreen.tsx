'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants/routes';
import { ErrorState } from './ErrorState';

/** Unknown URL, and the local-only pages on the live site */
export function NotFoundScreen() {
  const t = useTranslations('common');
  return (
    <ErrorState
      tone="neutral"
      code="404"
      title={t('notFoundTitle')}
      body={t('notFoundBody')}
      actions={
        <Button asChild>
          <Link href={ROUTES.HOME}>{t('goHome')}</Link>
        </Button>
      }
    />
  );
}
