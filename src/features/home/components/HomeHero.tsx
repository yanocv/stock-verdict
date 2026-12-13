'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { TRUST_POINTS } from '../constants';

/**
 * Home's hero (Figma 01, Home · wide): badge, title, lead, the search (passed
 * in, with its checking and error notes) and three trust points.
 */
export function HomeHero({ children, className }: { children: ReactNode; className?: string }) {
  const t = useTranslations('common');
  return (
    // auto-phrase: Japanese lines break between phrases, not mid-word
    <div className={cn('flex min-w-0 flex-col gap-4 [word-break:auto-phrase]', className)}>
      <span className="w-fit rounded-sm bg-info px-2 py-0.5 text-label text-info-foreground">{t('homeBadge')}</span>
      <h1 className="max-w-[720px] text-[32px] leading-[1.1] font-extrabold tracking-[-0.01em] md:text-[48px]">{t('homeTitle')}</h1>
      <p className="max-w-[620px] text-base text-muted-foreground md:text-[18px] md:leading-[27px]">{t('homeLead')}</p>
      <div className="flex flex-col gap-3 pt-2">{children}</div>
      <ul className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:gap-x-6">
        {TRUST_POINTS.map(({ icon: Icon, key }) => (
          <li key={key} className="flex items-center gap-1.5 text-note text-muted-foreground">
            <Icon className="size-4 shrink-0" aria-hidden />
            {t(key)}
          </li>
        ))}
      </ul>
    </div>
  );
}
