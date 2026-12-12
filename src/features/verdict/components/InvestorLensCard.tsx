'use client';

import { CheckCircle2, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { InvestorVerdict } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatNumber } from '@/utils/format';
import { lensInfo } from '../constants';
import { VerdictBadge } from './VerdictBadge';

/** One investor's checklist (Buffett, Graham, Lynch): each check, passed or not, and the lens's own fair value */
export function InvestorLensCard({ verdict }: { verdict: InvestorVerdict }) {
  const t = useTranslations('common');
  const lens = lensInfo(verdict.lens);
  const LensIcon = lens.icon;
  const passedCount = verdict.checks.filter((c) => c.passed).length;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <LensIcon className="h-4 w-4" aria-hidden />
            {lens.full}
          </CardTitle>
          <VerdictBadge recommendation={verdict.recommendation} />
        </div>
        <p className="text-xs text-muted-foreground">{t('lensChecksPassed', { n: passedCount, total: verdict.checks.length })}</p>
      </CardHeader>
      <CardContent className="space-y-2">
        {verdict.checks.map((check) => (
          <div key={check.label} className="flex items-start gap-2 text-sm">
            {check.passed ? (
              <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0">
              <span className={check.passed ? 'text-foreground' : 'text-muted-foreground'}>{check.label}</span>
              <span className="text-muted-foreground text-xs ml-1">{t('lensCheckValue', { value: check.value, threshold: check.threshold })}</span>
            </div>
          </div>
        ))}

        {verdict.fairValue === null && verdict.fairValueNote === 'slow-grower' && (
          <div className="mt-3 pt-3 border-t text-sm text-muted-foreground">{t('lynchSlowGrower')}</div>
        )}
        {verdict.fairValue !== null && (
          <div className="mt-3 pt-3 border-t text-sm text-muted-foreground">
            {t('fairValue')}: <span className="font-semibold text-foreground">{formatNumber(verdict.fairValue)}</span>
            {verdict.buyBelow !== null && (
              <>
                {' · '}{t('buyBelow')}: <span className="font-semibold text-foreground">{formatNumber(verdict.buyBelow)}</span>
              </>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
