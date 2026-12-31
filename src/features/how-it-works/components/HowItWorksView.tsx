'use client';

import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/alert';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { EXTERNAL_LINKS } from '@/constants/routes';
import { companyName } from '@/utils/companyName';
import { displayTicker } from '@/utils/search';
import type { ExplainedRules, WorkedExample } from '@/lib/explain/workedExample';
import { StepsMenu } from './StepsMenu';
import { ConfidenceStep, ExitStep, FairValueStep, GatesStep, LensesStep, ScoresStep, SettingsStep, SourcesStep, type StepProps } from './Steps';

/** In page order; the menu (constants STEPS) lists the same eight */
const STEP_VIEWS = [SourcesStep, ScoresStep, GatesStep, FairValueStep, ExitStep, ConfidenceStep, LensesStep, SettingsStep];

/**
 * How it works (#26): title and the "Show formulas" switch (off at first),
 * the under-review notice, the menu that stays in view, and the eight steps,
 * each with a worked example on the saved check of one stock. Every rule and
 * number comes from the server (engine params and the saved verdict).
 */
export function HowItWorksView({ example, rules }: { example: WorkedExample | null; rules: ExplainedRules }) {
  const t = useTranslations('common');
  const locale = useLocale();
  const [formulas, setFormulas] = useState(false);
  const stepProps: StepProps = {
    ex: example,
    rules,
    formulas,
    title: example ? `${displayTicker(example.ticker)} ${companyName(example.ticker, example.name, locale)}` : '',
    tag: example?.closeDate ? t('hiwCloseTag', { date: example.closeDate }) : null,
  };

  return (
    <>
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[28px] font-bold leading-9 tracking-[-0.01em] md:text-[32px] md:leading-10">{t('hiwTitle')}</h1>
          <p className="text-body text-muted-foreground">{t('hiwSubtitle')}</p>
        </div>
        <div className="flex items-center gap-3">
          <Label htmlFor="hiw-formulas" className="text-note text-muted-foreground">{t('hiwShowFormulas')}</Label>
          <Switch id="hiw-formulas" checked={formulas} onCheckedChange={setFormulas} />
        </div>
      </header>

      <Alert variant="warning">
        <span className="font-semibold">{t('hiwReviewTitle')}</span> {t('hiwReviewBody')}{' '}
        <a href={EXTERNAL_LINKS.CHANGE_LOG} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">
          {t('hiwReviewLink')}
        </a>
      </Alert>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
        <aside className="hidden lg:sticky lg:top-[calc(var(--spacing-header)+24px)] lg:block">
          <StepsMenu />
        </aside>
        <div className="flex min-w-0 flex-col gap-6">
          {STEP_VIEWS.map((Step, i) => (
            <Step key={i} n={i + 1} {...stepProps} />
          ))}
          <p className="flex items-start gap-1.5 border-t pt-4 text-caption text-muted-foreground">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden />
            <span>
              <span className="font-medium">{t('howDisclaimerLabel')}</span> {t('howDisclaimerBody')}
            </span>
          </p>
        </div>
      </div>
    </>
  );
}
