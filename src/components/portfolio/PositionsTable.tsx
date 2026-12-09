'use client';

import { Fragment, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { PositionView } from '@/lib/portfolio/portfolioView';
import { SaleForm } from './SaleForm';
import { money, percent } from './format';

interface Props {
  positions: PositionView[];
  salePending: boolean;
  onSale: (sale: { positionId: number; soldOn: string; shares: number; price: number }) => void;
}

const VERDICT_VARIANT = { BUY: 'buy', WAIT: 'wait', AVOID: 'avoid' } as const;

export function PositionsTable({ positions, salePending, onSale }: Props) {
  const t = useTranslations('common');
  // Which row has its sale form open (UI-only state)
  const [selling, setSelling] = useState<number | null>(null);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t('pfPositions')}</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {positions.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('pfEmpty')}</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground border-b">
                <th className="py-2 pr-3">{t('pfColTicker')}</th>
                <th className="py-2 pr-3">{t('pfColAccount')}</th>
                <th className="py-2 pr-3 text-right">{t('pfColShares')}</th>
                <th className="py-2 pr-3 text-right">{t('pfColBuy')}</th>
                <th className="py-2 pr-3 text-right">{t('pfColPrice')}</th>
                <th className="py-2 pr-3 text-right">{t('pfColGain')}</th>
                <th className="py-2 pr-3 text-right">{t('pfColStop')}</th>
                <th className="py-2 pr-3 text-right">{t('pfColTp1')}</th>
                <th className="py-2 pr-3 text-right">{t('pfColTp2')}</th>
                <th className="py-2 pr-3 text-right">{t('pfColTrail')}</th>
                <th className="py-2 pr-3">{t('pfColVerdict')}</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {positions.map((p) => {
                const c = p.currency;
                const gainClass = p.gainPct === null ? '' : p.gainPct >= 0 ? 'text-green-600' : 'text-red-500';
                return (
                  <Fragment key={p.id}>
                    <tr className="border-b last:border-0">
                      <td className="py-2 pr-3 font-medium">{p.ticker}</td>
                      <td className="py-2 pr-3">{t(p.account === 'nisa' ? 'pfNisa' : 'pfTaxable')}</td>
                      <td className="py-2 pr-3 text-right">
                        {p.sharesHeld.toLocaleString()}
                        {p.sharesHeld !== p.sharesBought && <span className="text-xs text-muted-foreground"> / {p.sharesBought.toLocaleString()}</span>}
                      </td>
                      <td className="py-2 pr-3 text-right">{money(p.buyPrice, c)}</td>
                      <td className="py-2 pr-3 text-right">{money(p.price, c)}</td>
                      <td className={`py-2 pr-3 text-right ${gainClass}`}>
                        {percent(p.gainPct)}
                        <div className="text-xs">{money(p.gainAmount, c)}</div>
                      </td>
                      <td className="py-2 pr-3 text-right">{money(p.levels.stopLoss, c)}</td>
                      <td className="py-2 pr-3 text-right">{p.levels.takeProfit1 === null ? <span className="text-xs text-muted-foreground">{t('pfNoFairValue')}</span> : money(p.levels.takeProfit1, c)}</td>
                      <td className="py-2 pr-3 text-right">{p.levels.takeProfit2 === null ? '—' : money(p.levels.takeProfit2, c)}</td>
                      <td className="py-2 pr-3 text-right">{p.levels.trailingStop === null ? <span className="text-xs text-muted-foreground">{t('pfTrailNotArmed')}</span> : money(p.levels.trailingStop, c)}</td>
                      <td className="py-2 pr-3">{p.verdict ? <Badge variant={VERDICT_VARIANT[p.verdict.recommendation]}>{p.verdict.recommendation}</Badge> : '—'}</td>
                      <td className="py-2 text-right">
                        <Button variant="outline" size="sm" onClick={() => setSelling(selling === p.id ? null : p.id)}>
                          {t('pfSell')}
                        </Button>
                      </td>
                    </tr>
                    {selling === p.id && (
                      <tr className="border-b">
                        <td colSpan={12} className="py-3">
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
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}
