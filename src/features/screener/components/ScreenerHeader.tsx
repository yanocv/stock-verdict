import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

/**
 * Top of the screener (Figma 01, Screener · wide): title and what the page
 * does on the left, the scan actions on the right; one column on a phone.
 */
export function ScreenerHeader({ actions }: { actions?: ReactNode }) {
  const t = useTranslations('common');
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[28px] font-bold leading-9 tracking-[-0.01em] md:text-[32px] md:leading-10">{t('scrTitle')}</h1>
        <p className="text-body text-muted-foreground">{t('scrSubtitle')}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
  );
}
