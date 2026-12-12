'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ROUTES } from '@/constants/routes';
import { FullPageMessage } from './PageMessage';

/** Unknown URL, and the local-only pages on the live site */
export function NotFoundScreen() {
  const t = useTranslations('common');
  return (
    <FullPageMessage
      type="notFound"
      title={t('notFoundTitle')}
      lines={[t('notFoundBody')]}
      action={
        <Link href={ROUTES.HOME} className="flex items-center gap-1 text-sm underline underline-offset-2 hover:text-foreground">
          <ArrowLeft className="w-3.5 h-3.5" />
          {t('pfBack')}
        </Link>
      }
    />
  );
}
