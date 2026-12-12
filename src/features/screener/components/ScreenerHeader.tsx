'use client';

import { useTranslations } from 'next-intl';
import { PageHeader } from '@/components/common/PageHeader';
import { VerdictLegend } from '@/features/verdict/components/VerdictLegend';
import { NIKKEI_UNIVERSE } from '@/lib/screener/nikkeiUniverse';

export function ScreenerHeader() {
  const t = useTranslations('common');
  return (
    <PageHeader
      eyebrow={<VerdictLegend />}
      title={t('scrTitle')}
      subtitle={t('scrSubtitle', { total: NIKKEI_UNIVERSE.length })}
    />
  );
}
