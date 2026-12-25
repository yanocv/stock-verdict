'use client';

import { Loader2, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import type { PortfolioPayload, usePortfolioActions } from '../hooks/usePortfolio';
import { formatDateTime } from '@/utils/format';
import { portfolioErrorMessage } from '../utils';

type Props = {
  data: PortfolioPayload | undefined;
  check: ReturnType<typeof usePortfolioActions>['runCheck'];
};

/** "Check now" against the user's rules, the result, and when the last check ran (CALCULATIONS §11) */
export function CheckBar({ data, check }: Props) {
  const t = useTranslations('common');
  const checkError = check.error ? portfolioErrorMessage(check.error) : null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => check.mutate()} disabled={check.isPending || !data} className="gap-2">
          {check.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          {check.isPending ? t('pfChecking') : t('pfCheckNow')}
        </Button>
        {check.data && (
          <span className="text-sm text-muted-foreground">
            {t('pfCheckResult', { checked: check.data.summary.checked, alerts: check.data.summary.alerts.length })}
            {check.data.summary.noPrice.length > 0 && ` · ${t('pfNoPrice', { tickers: check.data.summary.noPrice.join(', ') })}`}
          </span>
        )}
        {checkError && <span className="text-sm text-destructive">{t(checkError.key, checkError.values)}</span>}
        {!check.data && data?.autoCheck && (
          <span className="text-sm text-muted-foreground">
            {t('pfAutoChecked', { checked: data.autoCheck.checked, alerts: data.autoCheck.alerts.length })}
          </span>
        )}
      </div>
      {data && (
        <p className="text-xs text-muted-foreground">
          {data.lastCheck
            ? t('pfLastChecked', {
                time: formatDateTime(data.lastCheck.checkedAt),
                how: t(data.lastCheck.trigger === 'auto' ? 'pfCheckAuto' : 'pfCheckManual'),
              })
            : t('pfNeverChecked')}
        </p>
      )}
    </div>
  );
}
