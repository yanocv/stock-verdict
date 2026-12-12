'use client';

import { useTranslations } from 'next-intl';

/**
 * Home's title and one-line purpose (04 Screen Transitions, Home 1). Centred on
 * desktop, left-aligned on phones (Figma 01 Home). The other pages are in the header.
 */
export function HomeHeader() {
  const t = useTranslations('common');
  return (
    // auto-phrase: Japanese lines break between phrases (明確な株の判定を、/ 理由とともに。), not mid-word
    <header className="flex w-full flex-col gap-3 [word-break:auto-phrase] md:items-center md:gap-5 md:text-center">
      <h1 className="text-[26px] leading-8 font-bold tracking-[-0.01em] md:text-display">{t('homeTitle')}</h1>
      <p className="text-body text-muted-foreground md:text-base">{t('homeLead')}</p>
    </header>
  );
}
