'use client';

import { useTranslations } from 'next-intl';
import type { StockVerdictResponse } from '@/types';
import { Alert } from '@/components/ui/alert';
import { formatMoney } from '@/utils/format';
import { dataWarningMessage } from '../utils';

/** Fields missing, data warnings (CALCULATIONS §6.4a) and figures the annual report corrected (§2.3.1) */
export function DataNotes({ data }: { data: StockVerdictResponse }) {
  const t = useTranslations('common');
  const { verdict, filingCorrections } = data;
  const currency = data.overview.currency;
  const first = filingCorrections?.[0];

  return (
    <>
      {verdict.missingData.length > 0 && (
        <p className="mt-1 text-xs text-muted-foreground">{t('missingData', { fields: verdict.missingData.join(', ') })}</p>
      )}
      {verdict.dataWarnings && verdict.dataWarnings.length > 0 && (
        <Alert variant="warning" title={t('dataWarningsTitle')} className="mt-2 text-note">
          <ul className="list-disc pl-4">
            {verdict.dataWarnings.map((w) => {
              const m = dataWarningMessage(w);
              return <li key={w.code}>{t(m.key, m.values)}</li>;
            })}
          </ul>
        </Alert>
      )}
      {filingCorrections && first && (
        <div className="mt-2 rounded-md border bg-background p-2 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">
            {t('filingFixTitle', { date: first.periodEnd.slice(0, 10), source: t(first.source === 'SEC' ? 'filingSourceSec' : 'filingSourceEdinet') })}
          </p>
          <ul className="mt-1 list-disc pl-4">
            {filingCorrections.map((c) => (
              <li key={c.field}>
                {t('filingFixRow', {
                  field: t(`filingFixField_${c.field}`),
                  filing: formatMoney(c.filing, currency),
                  yahoo: formatMoney(c.yahoo, currency),
                })}
                {c.quarterAdjusted ? ` ${t('filingFixQuarter')}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
