'use client';

import { ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { StockVerdictResponse } from '@/types';
import { Alert } from '@/components/ui/alert';
import { formatBigMoney } from '@/utils/format';
import { dataWarningMessage } from '../utils';

/** Data warnings (CALCULATIONS §6.4a) and figures the official annual report corrected (§2.3.1) */
export function DataNotes({ data }: { data: StockVerdictResponse }) {
  const t = useTranslations('common');
  const { verdict, filingCorrections } = data;
  const currency = data.overview.currency;
  const first = filingCorrections?.[0];

  return (
    <>
      {verdict.dataWarnings && verdict.dataWarnings.length > 0 && (
        <Alert variant="warning" title={t('dataWarningsTitle')} className="text-note">
          <ul className="list-disc pl-4">
            {verdict.dataWarnings.map((w) => {
              const m = dataWarningMessage(w);
              return <li key={w.code}>{t(m.key, m.values)}</li>;
            })}
          </ul>
        </Alert>
      )}
      {filingCorrections && first && (
        <div className="flex gap-2.5 rounded-md border bg-subtle p-3 text-caption text-muted-foreground">
          <ShieldCheck className="mt-px size-4 shrink-0 text-up" aria-hidden />
          <p>
            {t.rich('filingFixLine', {
              b: (chunks) => <strong className="font-semibold text-foreground">{chunks}</strong>,
              source: t(first.source === 'SEC' ? 'filingSourceSec' : 'filingSourceEdinet'),
              date: first.periodEnd.slice(0, 10),
              rows: filingCorrections
                .map((c) => t('filingFixRowShort', { field: t(`filingFixField_${c.field}`), filing: formatBigMoney(c.filing, currency), yahoo: formatBigMoney(c.yahoo, currency) }))
                .join('; '),
            })}
            {filingCorrections.some((c) => c.quarterAdjusted) && ` ${t('filingFixQuarter')}`}
          </p>
        </div>
      )}
    </>
  );
}
