'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

/** Top of the track record (design track-record-wide): title and what it is on the left, prices and Refresh on the right */
export function TrackRecordHeader({ actions }: { actions?: ReactNode }) {
  const t = useTranslations('common');
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[28px] font-bold leading-9 tracking-[-0.01em] md:text-[32px] md:leading-10">{t('trTitle')}</h1>
        <p className="text-body text-muted-foreground">{t('trSubtitle')}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
  );
}
