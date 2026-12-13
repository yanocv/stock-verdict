'use client';

import { useTranslations } from 'next-intl';
import { Card } from '@/components/ui/card';
import { EXTERNAL_LINKS } from '@/constants/routes';
import { VERDICT_STEPS } from '../constants';
import { HomeSection } from './HomeSection';

/** "How a verdict is made" on Home: the four steps, and a link to How it works (docs site) */
export function VerdictSteps() {
  const t = useTranslations('common');
  return (
    <HomeSection
      id="steps-title"
      title={t('homeStepsTitle')}
      lead={t('homeStepsLead')}
      link={{ href: EXTERNAL_LINKS.HOW_IT_WORKS, label: t('homeStepsLink'), external: true }}
    >
      <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {VERDICT_STEPS.map(({ icon: Icon, titleKey, bodyKey }, i) => (
          <li key={titleKey}>
            <Card className="flex h-full flex-col gap-2 px-6 py-5">
              <div className="flex items-center gap-2.5">
                <span className="rounded-md bg-info p-[7px] text-info-foreground">
                  <Icon className="size-[18px]" aria-hidden />
                </span>
                <span className="text-label text-subtle-foreground">{t('homeStep', { n: i + 1 })}</span>
              </div>
              <h3 className="text-subheading font-semibold">{t(titleKey)}</h3>
              <p className="text-note text-muted-foreground">{t(bodyKey)}</p>
            </Card>
          </li>
        ))}
      </ol>
    </HomeSection>
  );
}
