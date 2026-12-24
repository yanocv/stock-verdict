'use client';

import { ArrowRight, Calculator } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { DCFAnalysis } from '@/types';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { formatMoney, formatRatio, formatSignedPercent } from '@/utils/format';
import { dcfGridVsPrice } from '../utils';

/** Cell colour by how far the fair value is from today's price (margin of safety, as a share of the fair value) */
const BANDS: { min: number; className: string; legendKey?: string; dotClass?: string }[] = [
  { min: 0.3, className: 'bg-buy text-buy-foreground font-semibold', legendKey: 'dcfLegendCheap', dotClass: 'bg-up' },
  { min: 0.1, className: 'bg-success text-success-foreground' },
  { min: -0.05, className: 'bg-wait text-wait-foreground', legendKey: 'dcfLegendNear', dotClass: 'bg-chart-sma50' },
  { min: -0.2, className: 'bg-error text-down' },
  { min: -Infinity, className: 'bg-avoid text-avoid-foreground', legendKey: 'dcfLegendDear', dotClass: 'bg-down' },
];

function cellClass(fairValue: number, currentPrice: number): string {
  const mos = (fairValue - currentPrice) / fairValue;
  return BANDS.find((b) => mos > b.min)?.className ?? BANDS[BANDS.length - 1]!.className;
}

/** DCF numbers beside the sensitivity table (fair value at each discount rate and growth rate) */
export function DCFSensitivityCard({ dcf, currentPrice, currency }: { dcf: DCFAnalysis; currentPrice: number; currency: string }) {
  const t = useTranslations('common');
  const table = dcf.sensitivityTable ?? [];
  const firstRow = table[0];
  // Already a percent (CALCULATIONS §5): −69.0, not −0.69
  const mos = dcf.marginOfSafety;
  const grid = dcfGridVsPrice(table.flat().map((c) => c.fairValue), currentPrice);

  const facts = [
    { key: 'fairValue', value: <span>{formatMoney(dcf.baseCase, currency)}</span> },
    { key: 'dcfMarginOfSafety', value: <span className={cn(mos !== null && (mos > 0 ? 'text-up' : 'text-down'))}>{formatSignedPercent(mos)}</span> },
    { key: 'dcfDiscountRate', value: <span>{formatRatio(dcf.wacc)}</span> },
    {
      key: 'dcfGrowthTerminal',
      value: (
        <span className="flex items-center gap-1">
          {formatRatio(dcf.growthRate)}
          <ArrowRight className="size-3.5" aria-hidden />
          {formatRatio(dcf.terminalGrowthRate)}
        </span>
      ),
    },
  ];

  return (
    <Card className="flex flex-col gap-4 px-5 py-4 md:px-6 md:py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="flex items-center gap-2 text-subheading font-semibold">
          <Calculator className="size-4" aria-hidden />
          {t('dcfTitle')}
        </h3>
        {firstRow && <span className="text-caption text-subtle-foreground">{t('dcfSensitivityTitle')}</span>}
      </div>

      {dcf.baseCase === null ? (
        <p className="text-note text-muted-foreground">
          {dcf.currencyMismatch
            ? t('dcfCurrencyMismatch', { financial: dcf.currencyMismatch.financial, price: dcf.currencyMismatch.price })
            : t('dcfNoData')}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[240px_minmax(0,1fr)]">
          <dl className="flex flex-col gap-2">
            {facts.map((f) => (
              <div key={f.key} className="flex items-center justify-between gap-3 rounded-md bg-subtle px-3 py-2.5 text-note">
                <dt className="text-muted-foreground">{t(f.key)}</dt>
                <dd className="font-semibold tabular-nums">{f.value}</dd>
              </div>
            ))}
          </dl>

          {firstRow && (
            <div className="min-w-0 overflow-x-auto">
              <Table className="text-caption md:text-note">
                <TableHeader>
                  <TableRow className="border-0 hover:bg-transparent">
                    <TableHead className="h-auto px-1 py-1.5 font-normal text-muted-foreground md:px-2">{t('dcfCorner')}</TableHead>
                    {firstRow.map((cell) => (
                      <TableHead key={cell.growthRate} className="h-auto px-1 py-1.5 text-center font-normal text-muted-foreground md:px-2">{formatRatio(cell.growthRate, 0)}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {table.map((row, ri) => (
                    <TableRow key={row[0]?.wacc ?? ri} className="border-0 hover:bg-transparent">
                      <TableCell className="px-1 py-1.5 text-muted-foreground md:px-2">{row[0] ? formatRatio(row[0].wacc) : ''}</TableCell>
                      {row.map((cell) => {
                        const isBase =
                          dcf.wacc !== null && dcf.growthRate !== null &&
                          Math.abs(cell.wacc - dcf.wacc) < 0.001 && Math.abs(cell.growthRate - dcf.growthRate) < 0.001;
                        return (
                          <TableCell
                            key={cell.growthRate}
                            className={cn('border-2 border-card px-1 py-1.5 text-center tabular-nums md:px-2', cellClass(cell.fairValue, currentPrice), isBase && 'border-primary font-semibold')}
                          >
                            {formatMoney(cell.fairValue, currency, { max: 0 })}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      )}

      {grid && dcf.baseCase !== null && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-muted-foreground">
          <span>{t(grid === 'allBelow' ? 'dcfAllBelow' : grid === 'allAbove' ? 'dcfAllAbove' : 'dcfMixed', { price: formatMoney(currentPrice, currency) })}</span>
          <span className="flex flex-wrap gap-3">
            {BANDS.filter((b) => b.legendKey).map((b) => (
              <span key={b.legendKey} className="inline-flex items-center gap-1.5">
                <span className={cn('size-2 rounded-full', b.dotClass)} aria-hidden />
                {t(b.legendKey!)}
              </span>
            ))}
          </span>
        </div>
      )}
    </Card>
  );
}
