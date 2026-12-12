'use client';

import { useTranslations } from 'next-intl';
import { DollarSign } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Stat } from '@/components/common/Stat';
import type { StockVerdictResponse } from '@/types';
import { formatNumber, formatPercent } from '@/utils/format';
import { KEY_METRICS } from '../constants';

/**
 * Ratios we calculate ourselves (CALCULATIONS §2.1); Yahoo's figure is shown
 * under ours only when the two disagree (DATA_PLAN.md §3).
 */
export function KeyMetricsCard({ financials, dataChecks }: Pick<StockVerdictResponse, 'financials' | 'dataChecks'>) {
  const t = useTranslations('common');
  const sharesCheck = dataChecks?.find((c) => c.key === 'sharesOutstanding');

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-1">
          <DollarSign className="h-4 w-4" /> {t('keyMetrics')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 text-sm">
          {KEY_METRICS.map((m) => {
            const show = (v: number | null | undefined) => (m.kind === 'percent' ? formatPercent(v, m.digits) : formatNumber(v, m.digits));
            const check = m.check ? dataChecks?.find((c) => c.key === m.check) : undefined;
            const label = m.labelKey === 'metricEps' && financials.epsBasis ? `${t('metricEps')} (${t(`epsBasis_${financials.epsBasis}`)})` : t(m.labelKey);
            return (
              <Stat
                key={m.labelKey}
                label={label}
                value={show(m.value(financials))}
                note={check?.disagree ? <span className="text-amber-600">{t('yahooFigure', { value: show(check.yahoo) })}</span> : undefined}
              />
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{t('ownRatiosNote')}</p>
        {sharesCheck?.disagree && (
          <p className="mt-1 text-xs font-medium text-amber-600">
            {t('sharesMismatch', {
              quote: Math.round(sharesCheck.yahoo ?? 0).toLocaleString(),
              statement: Math.round(sharesCheck.ours ?? 0).toLocaleString(),
            })}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
