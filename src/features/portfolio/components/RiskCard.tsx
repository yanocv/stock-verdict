'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ShieldAlert } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { PortfolioRisk } from '@/lib/portfolio/risk';
import type { UserRules } from '@/lib/portfolio/dailyCheck';
import { FormField } from '@/components/common/FormField';
import { Stat } from '@/components/common/Stat';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatMoney, formatRatio } from '@/utils/format';

interface Props {
  risk: PortfolioRisk;
  rules: UserRules;
  usdJpy: number | null;
  cashPending: boolean;
  onSaveCash: (cashJpy: number) => void;
}

const pct = (v: number | null) => formatRatio(v);
const yen = (v: number | null) => formatMoney(v, 'JPY');

/** Portfolio value and risk against the user's own limits (5c step 1). Levels, not advice. */
export function RiskCard({ risk, rules, usdJpy, cashPending, onSaveCash }: Props) {
  const t = useTranslations('common');
  const [cash, setCash] = useState(String(Math.round(risk.cashJpy)));
  const cashValue = Number(cash);
  const warnings: string[] = [
    ...risk.positions
      .filter((p) => p.overStockCap)
      .map((p) => t('riskOverStock', { ticker: p.ticker, weight: pct(p.weight), cap: pct(rules.maxStockPct) })),
    ...risk.sectors
      .filter((s) => s.overCap)
      .map((s) => t('riskOverSector', { sector: s.sector, weight: pct(s.weight), cap: pct(rules.maxSectorPct) })),
    ...risk.positions
      .filter((p) => p.overRiskPerTrade)
      .map((p) => t('riskOverPerTrade', { ticker: p.ticker, loss: pct(p.lossToStopPct), cap: pct(rules.riskPerTradePct) })),
  ];

  const swings = risk.positions.filter((p) => p.volatility !== null || p.worstDrop !== null);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldAlert className="w-4 h-4" />
          {t('riskTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          <Stat label={t('riskTotal')} value={yen(risk.totalJpy)} />
          <Stat label={t('riskInvested')} value={yen(risk.investedJpy)} />
          <Stat label={t('riskCash')} value={yen(risk.cashJpy)} note={`(${pct(risk.cashWeight)})`} />
          <Stat label={t('riskAllStops')} value={yen(risk.lossIfAllStopsJpy)} note={`(${pct(risk.lossIfAllStopsPct)})`} />
        </div>

        {warnings.length > 0 && (
          <ul className="list-disc pl-5 text-sm text-warning space-y-1">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}

        {risk.sectors.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground">{t('riskSectors', { cap: pct(rules.maxSectorPct) })}</p>
            {risk.sectors.map((s) => (
              <div key={s.sector} className="flex items-center gap-2 text-xs">
                <span className="w-40 truncate">{s.sector}</span>
                <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${s.overCap ? 'bg-score-fair' : 'bg-primary'}`} style={{ width: `${Math.min(100, s.weight * 100)}%` }} />
                </div>
                <span className="w-12 text-right">{pct(s.weight)}</span>
              </div>
            ))}
          </div>
        )}

        {swings.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground">{t('riskSwingsTitle')}</p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('riskSwingsStock')}</TableHead>
                  <TableHead className="text-right">{t('riskVolatility')}</TableHead>
                  <TableHead className="text-right">{t('riskWorstDrop')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {swings.map((p) => (
                  <TableRow key={p.ticker}>
                    <TableCell>{p.ticker}</TableCell>
                    <TableCell className="text-right">{pct(p.volatility)}</TableCell>
                    <TableCell className="text-right">{pct(p.worstDrop)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p className="text-xs text-muted-foreground">{t('riskSwingsNote')}</p>
          </div>
        )}

        {risk.correlated.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground">{t('riskCorrTitle')}</p>
            <ul className="list-disc pl-5 text-sm space-y-0.5">
              {risk.correlated.map((c) => (
                <li key={`${c.a}-${c.b}`}>{t('riskCorrLine', { a: c.a, b: c.b, value: c.correlation.toFixed(2) })}</li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">{t('riskCorrNote')}</p>
          </div>
        )}

        {risk.unpriced.length > 0 && <p className="text-xs text-muted-foreground">{t('riskUnpriced', { tickers: risk.unpriced.join(', ') })}</p>}
        {usdJpy !== null && <p className="text-xs text-muted-foreground">{t('riskFx', { rate: usdJpy.toFixed(2) })}</p>}

        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (cashValue >= 0) {onSaveCash(cashValue);}
          }}
        >
          <FormField id="risk-cash" label={t('riskCashInput')}>
            <Input id="risk-cash" type="number" min={0} step={1} value={cash} onChange={(e) => setCash(e.target.value)} className="w-40" />
          </FormField>
          <Button type="submit" size="sm" disabled={!(cashValue >= 0) || cash === '' || cashPending}>
            {t('pfSave')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
