'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ShieldAlert } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { PortfolioRisk } from '@/lib/portfolio/risk';
import type { UserRules } from '@/lib/portfolio/dailyCheck';
import { money } from './format';

interface Props {
  risk: PortfolioRisk;
  rules: UserRules;
  usdJpy: number | null;
  cashPending: boolean;
  onSaveCash: (cashJpy: number) => void;
}

const pct = (v: number | null) => (v === null ? '—' : `${(v * 100).toFixed(1)}%`);
const yen = (v: number | null) => money(v, 'JPY');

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
          <div>
            <p className="text-xs text-muted-foreground">{t('riskTotal')}</p>
            <p className="font-semibold">{yen(risk.totalJpy)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t('riskInvested')}</p>
            <p className="font-semibold">{yen(risk.investedJpy)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t('riskCash')}</p>
            <p className="font-semibold">{yen(risk.cashJpy)} <span className="text-xs font-normal text-muted-foreground">({pct(risk.cashWeight)})</span></p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t('riskAllStops')}</p>
            <p className="font-semibold">{yen(risk.lossIfAllStopsJpy)} <span className="text-xs font-normal text-muted-foreground">({pct(risk.lossIfAllStopsPct)})</span></p>
          </div>
        </div>

        {warnings.length > 0 && (
          <ul className="text-sm text-amber-600 dark:text-amber-400 space-y-1">
            {warnings.map((w) => (
              <li key={w}>• {w}</li>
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
                  <div className={`h-full rounded-full ${s.overCap ? 'bg-amber-500' : 'bg-primary'}`} style={{ width: `${Math.min(100, s.weight * 100)}%` }} />
                </div>
                <span className="w-12 text-right">{pct(s.weight)}</span>
              </div>
            ))}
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
          <label className="text-xs space-y-1">
            <span>{t('riskCashInput')}</span>
            <Input type="number" min={0} step={1} value={cash} onChange={(e) => setCash(e.target.value)} className="w-40" />
          </label>
          <Button type="submit" size="sm" disabled={!(cashValue >= 0) || cash === '' || cashPending}>
            {t('pfSave')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
