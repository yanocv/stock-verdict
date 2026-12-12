'use client';

import { Calculator } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { DCFAnalysis } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { StatTile } from '@/components/common/StatTile';
import { cn } from '@/lib/utils';
import { formatMoney, formatRatio } from '@/utils/format';

interface DCFSensitivityCardProps {
  dcf: DCFAnalysis;
  currentPrice: number;
  currency: string;
}

/** Cell colour by how far the fair value is from today's price (margin of safety) */
const BANDS: { min: number; className: string; legendKey?: string; dotClass?: string }[] = [
  { min: 0.3, className: 'bg-green-100 text-green-800 font-semibold', legendKey: 'dcfLegendCheap', dotClass: 'bg-green-500' },
  { min: 0.1, className: 'bg-green-50 text-green-700' },
  { min: -0.05, className: 'bg-yellow-50 text-yellow-800', legendKey: 'dcfLegendNear', dotClass: 'bg-yellow-400' },
  { min: -0.2, className: 'bg-red-50 text-red-700' },
  { min: -Infinity, className: 'bg-red-100 text-red-800', legendKey: 'dcfLegendDear', dotClass: 'bg-red-500' },
];

function cellClass(fairValue: number, currentPrice: number): string {
  const mos = (fairValue - currentPrice) / fairValue;
  return BANDS.find((b) => mos > b.min)?.className ?? BANDS[BANDS.length - 1]!.className;
}

const wholeMoney = (v: number | null, currency: string) => formatMoney(v, currency, { max: 0 });

export function DCFSensitivityCard({ dcf, currentPrice, currency }: DCFSensitivityCardProps) {
  const t = useTranslations('common');
  const table = dcf.sensitivityTable ?? [];
  const firstRow = table[0];
  const mos = dcf.marginOfSafety;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Calculator className="h-4 w-4" />
          {t('dcfTitle')}
          {dcf.wacc !== null && <span className="text-muted-foreground text-sm font-normal">{t('dcfWacc', { pct: formatRatio(dcf.wacc) })}</span>}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          <StatTile label={t('fairValue')} value={wholeMoney(dcf.baseCase, currency)} valueClassName="font-semibold" />
          <StatTile
            label={t('dcfMarginOfSafety')}
            value={formatRatio(mos)}
            valueClassName={cn('font-semibold', mos !== null && (mos > 0 ? 'text-green-600' : 'text-red-600'))}
          />
          <StatTile label={t('dcfGrowthRate')} value={formatRatio(dcf.growthRate)} />
          <StatTile label={t('dcfTerminalRate')} value={formatRatio(dcf.terminalGrowthRate)} />
        </div>

        {firstRow && (
          <div>
            <div className="text-xs text-muted-foreground mb-2">{t('dcfSensitivityTitle')}</div>
            <Table className="text-xs">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="h-auto p-1.5">{t('dcfCorner')}</TableHead>
                  {firstRow.map((cell) => (
                    <TableHead key={cell.growthRate} className="h-auto p-1.5 text-center">{formatRatio(cell.growthRate, 0)}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {table.map((row, ri) => (
                  <TableRow key={row[0]?.wacc ?? ri} className="border-0 hover:bg-transparent">
                    <TableCell className="p-1.5 text-muted-foreground font-medium border-r">{row[0] ? formatRatio(row[0].wacc) : ''}</TableCell>
                    {row.map((cell) => {
                      const isBase =
                        dcf.wacc !== null && dcf.growthRate !== null &&
                        Math.abs(cell.wacc - dcf.wacc) < 0.001 && Math.abs(cell.growthRate - dcf.growthRate) < 0.001;
                      return (
                        <TableCell key={cell.growthRate} className={cn('p-1.5 text-center rounded-sm', cellClass(cell.fairValue, currentPrice), isBase && 'ring-2 ring-primary ring-inset')}>
                          {wholeMoney(cell.fairValue, currency)}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="text-xs text-muted-foreground mt-1.5 flex flex-wrap gap-3">
              {BANDS.filter((b) => b.legendKey).map((b) => (
                <span key={b.legendKey} className="inline-flex items-center gap-1.5">
                  <span className={cn('h-2 w-2 rounded-full', b.dotClass)} aria-hidden />
                  {t(b.legendKey!)}
                </span>
              ))}
            </div>
          </div>
        )}

        {dcf.baseCase === null && (
          <p className="text-sm text-muted-foreground">
            {dcf.currencyMismatch
              ? t('dcfCurrencyMismatch', { financial: dcf.currencyMismatch.financial, price: dcf.currencyMismatch.price })
              : t('dcfNoData')}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
