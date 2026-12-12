'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ROUTES } from '@/constants/routes';

type Props = {
  title: string;
  subtitle?: ReactNode;
  /** Shown above the title (e.g. the verdict legend) */
  eyebrow?: ReactNode;
  /** Extra lines under the subtitle */
  children?: ReactNode;
};

/** Title, subtitle and "Back to search" link at the top of every sub-page */
export function PageHeader({ title, subtitle, eyebrow, children }: Props) {
  const t = useTranslations('common');
  return (
    <header className="flex flex-col items-center gap-2 text-center pt-8">
      {eyebrow}
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      {subtitle && <p className="text-muted-foreground text-sm max-w-2xl">{subtitle}</p>}
      {children}
      <Link href={ROUTES.HOME} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="w-3.5 h-3.5" />
        {t('pfBack')}
      </Link>
    </header>
  );
}
