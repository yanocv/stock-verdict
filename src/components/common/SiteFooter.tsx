'use client';

import { useTranslations } from 'next-intl';
import { BRAND } from '@/constants/brand';
import { EXTERNAL_LINKS } from '@/constants/routes';

/**
 * Figma part "Footer": the disclaimer (required on every page), Docs and the
 * copyright. Terms and Privacy join when the /legal page exists.
 */
export function SiteFooter() {
  const t = useTranslations('common');
  return (
    <footer className="flex flex-col gap-1.5 border-t bg-card px-page-mobile py-3.5 text-caption text-subtle-foreground md:flex-row md:gap-5 md:px-page">
      <p>{t('footerDisclaimer')}</p>
      <div className="flex gap-4">
        <a href={EXTERNAL_LINKS.DOCS} target="_blank" rel="noopener noreferrer" className="hover:text-foreground hover:underline">
          {t('footerDocs')}
        </a>
        <span>© {new Date().getFullYear()} {BRAND.NAME}</span>
      </div>
    </footer>
  );
}
