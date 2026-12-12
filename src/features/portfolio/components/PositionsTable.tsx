'use client';

import { Fragment, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { VerdictBadge } from '@/features/verdict/components/VerdictBadge';
import type { PositionView } from '@/lib/portfolio/portfolioView';
import { DASH, formatMoney, formatSignedRatio, signClass } from '@/utils/format';
import { cn } from '@/lib/utils';
import { SaleForm } from './SaleForm';

interface Props {
  positions: PositionView[];
  salePending: boolean;
  onSale: (sale: { positionId: number; soldOn: string; shares: number; price: number }) => void;
}

/** Column headings in order; numbers are right-aligned */
const COLUMNS: { key: string; numeric?: boolean }[] = [
  { key: 'pfColTicker' },
  { key: 'pfColAccount' },
  { key: 'pfColShares', numeric: true },
  { key: 'pfColBuy', numeric: true },
  { key: 'pfColPrice', numeric: true },
  { key: 'pfColGain', numeric: true },
  { key: 'pfColStop', numeric: true },
  { key: 'pfColTp1', numeric: true },
  { key: 'pfColTp2', numeric: true },
  { key: 'pfColTrail', numeric: true },
  { key: 'pfColVerdict' },
];

/** A price level, or a short note when the level doesn't exist yet */
function Level({ value, currency, missingNote }: { value: number | null; currency: string; missingNote?: string }) {
  if (value === null) {
    return missingNote ? <span className="text-xs text-muted-foreground">{missingNote}</span> : <>{DASH}</>;
  }
  return <>{formatMoney(value, currency)}</>;
}

export function PositionsTable({ positions, salePending, onSale }: Props) {
  const t = useTranslations('common');
  // Which row has its sale form open (UI-only state)
  const [selling, setSelling] = useState<number | null>(null);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t('pfPositions')}</CardTitle>
      </CardHeader>
      <CardContent>
        {positions.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('pfEmpty')}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                {COLUMNS.map((col) => (
                  <TableHead key={col.key} className={cn(col.numeric && 'text-right')}>{t(col.key)}</TableHead>
                ))}
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {positions.map((p) => {
                const c = p.currency;
                return (
                  <Fragment key={p.id}>
                    <TableRow>
                      <TableCell className="font-medium">{p.ticker}</TableCell>
                      <TableCell>{t(p.account === 'nisa' ? 'pfNisa' : 'pfTaxable')}</TableCell>
                      <TableCell className="text-right">
                        {p.sharesHeld.toLocaleString()}
                        {p.sharesHeld !== p.sharesBought && <span className="text-xs text-muted-foreground"> / {p.sharesBought.toLocaleString()}</span>}
                      </TableCell>
                      <TableCell className="text-right">{formatMoney(p.buyPrice, c)}</TableCell>
                      <TableCell className="text-right">{formatMoney(p.price, c)}</TableCell>
                      <TableCell className={cn('text-right', signClass(p.gainPct))}>
                        {formatSignedRatio(p.gainPct)}
                        <div className="text-xs">{formatMoney(p.gainAmount, c)}</div>
                      </TableCell>
                      <TableCell className="text-right"><Level value={p.levels.stopLoss} currency={c} /></TableCell>
                      <TableCell className="text-right"><Level value={p.levels.takeProfit1} currency={c} missingNote={t('pfNoFairValue')} /></TableCell>
                      <TableCell className="text-right"><Level value={p.levels.takeProfit2} currency={c} /></TableCell>
                      <TableCell className="text-right"><Level value={p.levels.trailingStop} currency={c} missingNote={t('pfTrailNotArmed')} /></TableCell>
                      <TableCell>{p.verdict ? <VerdictBadge recommendation={p.verdict.recommendation} /> : DASH}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={() => setSelling(selling === p.id ? null : p.id)}>
                          {t('pfSell')}
                        </Button>
                      </TableCell>
                    </TableRow>
                    {selling === p.id && (
                      <TableRow>
                        <TableCell colSpan={COLUMNS.length + 1} className="py-3">
                          <SaleForm
                            sharesHeld={p.sharesHeld}
                            defaultPrice={p.price}
                            pending={salePending}
                            onCancel={() => setSelling(null)}
                            onSave={(s) => {
                              onSale({ positionId: p.id, ...s });
                              setSelling(null);
                            }}
                          />
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
