'use client';

import { useTranslations } from 'next-intl';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import type { Durability } from '@/lib/edinet/durability';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatMoney, formatRatio } from '@/utils/format';

type Year = Durability['years'][number];

const COLUMNS: { labelKey: string; value: (y: Year) => number | null; kind: 'money' | 'ratio' }[] = [
  { labelKey: 'durNetIncome', value: (y) => y.netIncome, kind: 'money' },
  { labelKey: 'durCashFlow', value: (y) => y.operatingCashFlow, kind: 'money' },
  { labelKey: 'durRoe', value: (y) => y.roe, kind: 'ratio' },
];

const lossClass = (v: number | null) => (v != null && v < 0 ? 'text-down' : '');

/**
 * Five-year record from the annual report (CALCULATIONS §2.3.2): net income,
 * operating cash flow and ROE per year, and whether the record passes
 * (no net loss in 2 or more years). Tokyo stocks with a saved filing only.
 */
export function DurabilityCard({ durability }: { durability: Durability }) {
  const t = useTranslations('common');
  // Yen for EDINET reports, dollars for SEC 10-Ks
  const currency = durability.source === 'SEC' ? 'USD' : 'JPY';
  const show = (v: number | null, kind: 'money' | 'ratio') => (kind === 'money' ? formatMoney(v, currency, { compact: true, max: 1 }) : formatRatio(v));
  const counts = { losses: durability.lossYears, years: durability.judgedYears };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          {durability.passes ? <ShieldCheck className="h-4 w-4 text-up" /> : <ShieldAlert className="h-4 w-4 text-down" />}
          {t('durTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <Table className="tabular-nums">
          <TableHeader>
            <TableRow>
              <TableHead>{t('durYearEnd')}</TableHead>
              {COLUMNS.map((c) => <TableHead key={c.labelKey} className="text-right">{t(c.labelKey)}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {durability.years.map((y) => (
              <TableRow key={y.periodEnd}>
                <TableCell className="whitespace-nowrap">{y.periodEnd.slice(0, 7)}</TableCell>
                {COLUMNS.map((c) => (
                  <TableCell key={c.labelKey} className={`text-right ${lossClass(c.value(y))}`}>{show(c.value(y), c.kind)}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className={durability.passes ? 'text-muted-foreground' : 'text-down'}>
          {t(durability.passes ? 'durPasses' : 'durFails', counts)}
          {durability.medianRoe != null && ` ${t('durMedianRoe', { roe: formatRatio(durability.medianRoe) })}`}
        </p>
        <p className="text-xs text-muted-foreground">{t(durability.source === 'SEC' ? 'durSourceSec' : 'durSource')}</p>
      </CardContent>
    </Card>
  );
}
