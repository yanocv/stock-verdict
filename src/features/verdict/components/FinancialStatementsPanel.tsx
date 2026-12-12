'use client';

import { useState } from 'react';
import { TableIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { FinancialHistory, FinancialPeriod } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ChoiceGroup } from '@/components/common/ChoiceGroup';
import { type Frequency, type StatementKind, STATEMENTS } from '../financialRows';
import { StatementTable } from './StatementTable';

interface FinancialStatementsPanelProps {
  history: FinancialHistory;
  currency: string;
}

export function FinancialStatementsPanel({ history, currency }: FinancialStatementsPanelProps) {
  const t = useTranslations('common');
  const [freq, setFreq] = useState<Frequency>('annual');
  const [kind, setKind] = useState<StatementKind>('income');

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-base flex items-center gap-2">
            <TableIcon className="h-4 w-4" />
            {t('financials')}
          </CardTitle>
          <ChoiceGroup
            label={t('fsFrequency')}
            value={freq}
            onChange={setFreq}
            options={[{ value: 'annual', label: t('fsAnnual') }, { value: 'quarterly', label: t('fsQuarterly') }]}
          />
        </div>
      </CardHeader>
      <CardContent>
        <Tabs value={kind} onValueChange={(v) => setKind(v as StatementKind)}>
          <TabsList className="mb-4">
            {STATEMENTS.map((s) => (
              <TabsTrigger key={s.kind} value={s.kind}>{t(s.labelKey)}</TabsTrigger>
            ))}
          </TabsList>
          {STATEMENTS.map((s) => (
            <TabsContent key={s.kind} value={s.kind}>
              <StatementTable periods={history[s.periods[freq]] as FinancialPeriod[]} rows={s.rows} currency={currency} />
              {s.kind === 'cashflow' && <p className="mt-3 text-xs text-muted-foreground">{t('fcfNote')}</p>}
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  );
}
