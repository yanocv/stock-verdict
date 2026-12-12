'use client';

import { useTranslations } from 'next-intl';
import { PageHeader } from '@/components/common/PageHeader';

export function SimulatorHeader() {
  const t = useTranslations('common');
  return <PageHeader title={t('simPageTitle')} subtitle={t('simSubtitle')} />;
}
