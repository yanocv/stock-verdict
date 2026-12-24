'use client';

import { useTranslations } from 'next-intl';
import type { FinancialPeriod } from '@/types';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { formatBigMoney, formatNumber } from '@/utils/format';
import type { StatementRow } from '../financialRows';

/** One statement: a row per line item, a column per period, newest first (on a phone the newest year is the one in view, #31) */
export function StatementTable({ periods: oldestFirst, rows, currency }: { periods: FinancialPeriod[]; rows: StatementRow[]; currency: string }) {
  const t = useTranslations('common');
  const periods = [...oldestFirst].reverse();
  if (periods.length === 0) {
    return <p className="text-sm text-muted-foreground py-4 text-center">{t('fsNoData')}</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="min-w-[140px] md:min-w-[180px]">{t('fsBreakdown')}</TableHead>
          {periods.map((p) => (
            <TableHead key={p.period + p.endDate} className="text-right min-w-[100px] text-foreground">{p.period}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.key}>
            <TableCell className={cn('text-muted-foreground', row.indent && 'pl-6')}>{t(row.labelKey)}</TableCell>
            {periods.map((p) => {
              const value = p[row.key] as number | null | undefined;
              return (
                <TableCell key={p.period + p.endDate} className="text-right tabular-nums">
                  {row.format === 'currency' ? formatBigMoney(value, currency) : formatNumber(value, row.decimals ?? 2)}
                </TableCell>
              );
            })}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
