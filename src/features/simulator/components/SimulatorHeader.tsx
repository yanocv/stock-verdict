'use client';

import { useTranslations } from 'next-intl';

/** Top of the simulator (design simulator-wide): title and what the page does, on the left */
export function SimulatorHeader() {
  const t = useTranslations('common');
  return (
    <header className="flex flex-col gap-1.5">
      <h1 className="text-[28px] font-bold leading-9 tracking-[-0.01em] md:text-[32px] md:leading-10">{t('simPageTitle')}</h1>
      <p className="text-body text-muted-foreground">{t('simSubtitle')}</p>
    </header>
  );
}
