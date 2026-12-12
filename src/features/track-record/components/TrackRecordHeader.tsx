'use client';

import { useTranslations } from 'next-intl';
import { PageHeader } from '@/components/common/PageHeader';
import { TRACK_RULES } from '@/lib/track/evaluate';

export function TrackRecordHeader() {
  const t = useTranslations('common');
  return (
    <PageHeader
      title={t('trTitle')}
      subtitle={t('trSubtitle', { stop: TRACK_RULES.stopPct * 100, cost: TRACK_RULES.costPerSide * 100 })}
    >
      <p className="text-xs text-muted-foreground">{t('trHowToRun')}</p>
    </PageHeader>
  );
}
