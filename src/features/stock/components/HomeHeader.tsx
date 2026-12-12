'use client';

import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { Briefcase, Calculator, LineChart, ScanLine } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { VerdictLegend } from '@/features/verdict/components/VerdictLegend';
import { LOCAL_FEATURES } from '@/lib/localFeatures';
import { ROUTES } from '@/constants/routes';

type PageLink = { href: string; icon: LucideIcon; labelKey: string; localOnly?: boolean };

/** Portfolio and track record are hidden on the live site (CALCULATIONS §1.2) */
const PAGE_LINKS: PageLink[] = [
  { href: ROUTES.SCREENER, icon: ScanLine, labelKey: 'screenerLink' },
  { href: ROUTES.PORTFOLIO, icon: Briefcase, labelKey: 'portfolioLink', localOnly: true },
  { href: ROUTES.TRACK_RECORD, icon: LineChart, labelKey: 'trackRecordLink', localOnly: true },
  { href: ROUTES.SIMULATOR, icon: Calculator, labelKey: 'simulatorLink' },
];

/** App name, tagline and links to the other pages */
export function HomeHeader() {
  const t = useTranslations('common');
  const links = PAGE_LINKS.filter((l) => LOCAL_FEATURES || !l.localOnly);

  return (
    <header className="flex flex-col items-center gap-3 text-center w-full max-w-lg pt-8">
      <VerdictLegend />
      <h1 className="text-4xl font-bold tracking-tight">{t('appTitle')}</h1>
      <p className="text-muted-foreground text-base">{t('appSubtitle')}</p>
      <nav className="flex w-full flex-wrap justify-center gap-2">
        {links.map(({ href, icon: Icon, labelKey }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-full border border-border hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
          >
            <Icon className="w-3.5 h-3.5" />
            {t(labelKey)}
          </Link>
        ))}
      </nav>
    </header>
  );
}
