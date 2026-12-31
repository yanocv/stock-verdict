'use client';

import { useId } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { InvestorVerdict } from '@/types';
import { Card } from '@/components/ui/card';
import { formatMoney } from '@/utils/format';
import { LENS_FOCUS_KEY, lensInfo } from '../constants';
import { VerdictBadge } from './VerdictBadge';

/**
 * One investor's checklist (Buffett, Graham, Lynch): the lens's own verdict and
 * how many checks passed (`lensVerdict`, CALCULATIONS §7), each check with its
 * value, then the lens's own fair value and buy-below. The lens verdict is that
 * investor's view only; the main verdict comes from the gates (§6.4). A group
 * named by its heading, so a screen reader announces which lens it is in.
 */
export function InvestorLensCard({ verdict, currency }: { verdict: InvestorVerdict; currency: string }) {
  const t = useTranslations('common');
  const lens = lensInfo(verdict.lens);
  const focus = LENS_FOCUS_KEY[verdict.lens];
  const passed = verdict.checks.filter((c) => c.passed).length;
  const caption = [focus && t(focus), verdict.checks.length > 0 && t('lensChecksCount', { passed, total: verdict.checks.length })].filter(Boolean).join(' · ');
  const headingId = useId();

  return (
    <Card role="group" aria-labelledby={headingId} className="flex flex-col gap-3 px-5 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 id={headingId} className="text-subheading font-semibold">{lens.short}</h3>
          {caption && <p className="text-caption text-subtle-foreground">{caption}</p>}
        </div>
        <VerdictBadge recommendation={verdict.recommendation} />
      </div>
      <ul className="flex flex-1 flex-col gap-1.5">
        {verdict.checks.map((check) => (
          <li key={check.label} className="flex items-start gap-2 text-note">
            {check.passed
              ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-up" aria-label={t('lensPassed')} />
              : <XCircle className="mt-0.5 size-4 shrink-0 text-down" aria-label={t('lensFailed')} />}
            <span>
              {check.label} <span className="text-subtle-foreground">({check.value})</span>
            </span>
          </li>
        ))}
      </ul>
      {verdict.fairValue === null && verdict.fairValueNote === 'slow-grower' && (
        <p className="border-t pt-3 text-note text-muted-foreground">{t('lynchSlowGrower')}</p>
      )}
      {verdict.fairValue !== null && (
        <dl className="flex flex-wrap justify-between gap-x-3 gap-y-1 border-t pt-3 text-note text-muted-foreground">
          <div className="flex gap-1">
            <dt>{t('fairValue')}</dt>
            <dd className="font-semibold text-foreground tabular-nums">{formatMoney(verdict.fairValue, currency)}</dd>
          </div>
          {verdict.buyBelow !== null && (
            <div className="flex gap-1">
              <dt>{t('buyBelow')}</dt>
              <dd className="font-semibold text-foreground tabular-nums">{formatMoney(verdict.buyBelow, currency)}</dd>
            </div>
          )}
        </dl>
      )}
    </Card>
  );
}
