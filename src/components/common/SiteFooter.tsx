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
    <footer className="border-t bg-card text-caption text-subtle-foreground">
      {/* Same width as the page content (max 1,680 px, 05 Design §2) */}
      <div className="mx-auto flex max-w-content flex-col gap-1.5 px-page-mobile py-3.5 md:flex-row md:gap-5 md:px-page">
        <p>{t('footerDisclaimer')}</p>
        <div className="flex gap-4">
          <a href={EXTERNAL_LINKS.DOCS} target="_blank" rel="noopener noreferrer" className="hover:text-foreground hover:underline">
            {t('footerDocs')}
          </a>
          <span>© {new Date().getFullYear()} {BRAND.NAME}</span>
        </div>
      </div>
    </footer>
  );
}
