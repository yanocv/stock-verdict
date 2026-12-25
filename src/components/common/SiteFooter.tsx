'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { BRAND } from '@/constants/brand';
import { EXTERNAL_LINKS, LEGAL_HREF } from '@/constants/routes';

const LINK_CLASS = 'hover:text-foreground hover:underline';

/**
 * Figma part "Footer": the disclaimer (required on every page), Terms of use,
 * Privacy policy (#29), Docs and the copyright.
 */
export function SiteFooter() {
  const t = useTranslations('common');
  return (
    <footer className="border-t bg-card text-caption text-subtle-foreground">
      {/* Same width as the page content (max 1,680 px, 05 Design §2) */}
      <div className="mx-auto flex max-w-content flex-col gap-1.5 px-page-mobile py-3.5 md:flex-row md:gap-5 md:px-page">
        <p>{t('footerDisclaimer')}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <Link href={LEGAL_HREF.TERMS} className={LINK_CLASS}>{t('footerTerms')}</Link>
          <Link href={LEGAL_HREF.PRIVACY} className={LINK_CLASS}>{t('footerPrivacy')}</Link>
          <a href={EXTERNAL_LINKS.DOCS} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
            {t('footerDocs')}
          </a>
          <span>© {new Date().getFullYear()} {BRAND.NAME}</span>
        </div>
      </div>
    </footer>
  );
}
