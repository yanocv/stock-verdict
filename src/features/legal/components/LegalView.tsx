'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Card } from '@/components/ui/card';
import { EXTERNAL_LINKS } from '@/constants/routes';
import { LEGAL_EFFECTIVE_DATE, LEGAL_PARTS, type LegalSection } from '../constants';

const LINKS = { issues: EXTERNAL_LINKS.ISSUES } as const;

/** "On this page": both parts and their sections; stays in view from 1,024 px */
function LegalMenu() {
  const t = useTranslations('common');
  return (
    <Card className="p-3">
      <nav aria-labelledby="legal-menu-title" className="flex flex-col gap-3">
        <p id="legal-menu-title" className="px-3 pt-2 text-label uppercase text-subtle-foreground">{t('legalOnThisPage')}</p>
        {LEGAL_PARTS.map((part) => (
          <div key={part.id} className="flex flex-col gap-0.5">
            <a href={`#${part.id}`} className="rounded-md px-3 py-1.5 text-note font-semibold text-foreground hover:bg-hover">{t(part.titleKey)}</a>
            <ol className="flex flex-col gap-0.5">
              {part.sections.map((s, i) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="block rounded-md px-3 py-1 text-caption text-muted-foreground hover:bg-hover">
                    {i + 1}. {t(s.titleKey)}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </nav>
    </Card>
  );
}

function Section({ section, n }: { section: LegalSection; n: number }) {
  const t = useTranslations('common');
  const href = section.link ? LINKS[section.link] : null;
  const body = href
    ? t.rich(section.bodyKey, {
        link: (chunks: ReactNode) => (
          <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-link hover:underline">{chunks}</a>
        ),
      })
    : t(section.bodyKey);
  return (
    <section id={section.id} aria-labelledby={`${section.id}-title`} className="flex scroll-mt-[calc(var(--spacing-header)+24px)] flex-col gap-1.5">
      <h3 id={`${section.id}-title`} className="text-subheading font-semibold break-keep wrap-anywhere">
        {n}. {t(section.titleKey)}
      </h3>
      <p className="text-body text-muted-foreground">{body}</p>
    </section>
  );
}

/** Terms of use and privacy policy (#29): title and effective date, a menu, then both parts */
export function LegalView() {
  const t = useTranslations('common');
  return (
    <>
      <header className="flex flex-col gap-1.5">
        {/* Japanese words stay whole; <wbr> in the Japanese title marks where it may break (#31) */}
        <h1 className="text-[28px] font-bold leading-9 tracking-[-0.01em] break-keep wrap-anywhere md:text-[32px] md:leading-10">
          {t.rich('legalTitle', { wbr: () => <wbr /> })}
        </h1>
        <p className="text-body text-muted-foreground">{t('legalSubtitle')}</p>
        <p className="text-caption text-subtle-foreground">{t('legalEffective', { date: LEGAL_EFFECTIVE_DATE })}</p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
        <aside className="hidden lg:sticky lg:top-[calc(var(--spacing-header)+24px)] lg:block">
          <LegalMenu />
        </aside>
        <div className="flex min-w-0 max-w-[760px] flex-col gap-6">
          {LEGAL_PARTS.map((part) => (
            <Card key={part.id} id={part.id} aria-labelledby={`${part.id}-title`} className="flex scroll-mt-[calc(var(--spacing-header)+24px)] flex-col gap-5 p-5 md:p-7">
              <h2 id={`${part.id}-title`} className="text-heading font-bold">{t(part.titleKey)}</h2>
              {part.sections.map((s, i) => (
                <Section key={s.id} section={s} n={i + 1} />
              ))}
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}
