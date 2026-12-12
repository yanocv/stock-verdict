'use client';

import { useTranslations } from 'next-intl';
import { PageHeader } from '@/components/common/PageHeader';

export function PortfolioHeader() {
  const t = useTranslations('common');
  return (
    <PageHeader title={t('pfTitle')} subtitle={t('pfSubtitle')}>
      <p className="text-xs text-muted-foreground">{t('pfLocalOnly')}</p>
    </PageHeader>
  );
}
