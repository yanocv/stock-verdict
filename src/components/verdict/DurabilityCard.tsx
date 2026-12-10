'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ShieldCheck, ShieldAlert } from 'lucide-react';
import type { Durability } from '@/lib/edinet/durability';

/**
 * Five-year record from the annual report (CALCULATIONS §2.3.2): net income,
 * operating cash flow and ROE per year, and whether the record passes
 * (no net loss in 2 or more years). Tokyo stocks with a saved filing only.
 */
export function DurabilityCard({ durability }: { durability: Durability }) {
  const t = useTranslations('common');
  const locale = useLocale();
  // Yen for EDINET reports, dollars for SEC 10-Ks
  const fmt = new Intl.NumberFormat(locale, { style: 'currency', currency: durability.source === 'SEC' ? 'USD' : 'JPY', notation: 'compact', maximumFractionDigits: 1 });
  const money = (v: number | null) => (v == null ? '—' : fmt.format(v));
  const pct = (v: number | null) => (v == null ? '—' : `${(v * 100).toFixed(1)}%`);
  const red = (v: number | null) => (v != null && v < 0 ? 'text-red-600' : '');

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          {durability.passes ? <ShieldCheck className="h-4 w-4 text-green-600" /> : <ShieldAlert className="h-4 w-4 text-red-500" />}
          {t('durTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <table className="w-full text-right tabular-nums">
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th className="text-left font-normal">{t('durYearEnd')}</th>
              <th className="font-normal">{t('durNetIncome')}</th>
              <th className="font-normal">{t('durCashFlow')}</th>
              <th className="font-normal">ROE</th>
            </tr>
          </thead>
          <tbody>
            {durability.years.map((y) => (
              <tr key={y.periodEnd}>
                <td className="text-left">{y.periodEnd.slice(0, 7)}</td>
                <td className={red(y.netIncome)}>{money(y.netIncome)}</td>
                <td className={red(y.operatingCashFlow)}>{money(y.operatingCashFlow)}</td>
                <td className={red(y.roe)}>{pct(y.roe)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={durability.passes ? 'text-muted-foreground' : 'text-red-600'}>
          {durability.passes
            ? t('durPasses', { losses: durability.lossYears, years: durability.judgedYears })
            : t('durFails', { losses: durability.lossYears, years: durability.judgedYears })}
          {durability.medianRoe != null && ` ${t('durMedianRoe', { roe: pct(durability.medianRoe) })}`}
        </p>
        <p className="text-xs text-muted-foreground">{t(durability.source === 'SEC' ? 'durSourceSec' : 'durSource')}</p>
      </CardContent>
    </Card>
  );
}
