'use client';

import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Calendar, Globe } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { CalendarData, MacroData } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { InfoRow } from '@/components/common/InfoRow';
import { DASH, formatDate, formatNumber } from '@/utils/format';
import { daysUntil, type VixBand, vixBand } from '../utils';

interface MacroCalendarPanelProps {
  macroData: MacroData;
  calendarData: CalendarData;
  currency: string;
}

const VIX_STYLE: Record<VixBand, { labelKey: string; className: string }> = {
  calm: { labelKey: 'vixCalm', className: 'text-green-600' },
  normal: { labelKey: 'vixNormal', className: 'text-yellow-600' },
  elevated: { labelKey: 'vixElevated', className: 'text-red-600' },
  fear: { labelKey: 'vixFear', className: 'text-red-600' },
};

/** A macro value with its unit: $6,800.00, 155.20 ¥ */
const macroValue = (value: number | null, prefix = '', suffix = '') => (value === null ? DASH : `${prefix}${formatNumber(value)}${suffix}`);

function PanelCard({ title, icon: Icon, children }: { title: string; icon: LucideIcon; children: ReactNode }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Icon className="h-4 w-4" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function VixValue({ vix }: { vix: number | null }) {
  const t = useTranslations('common');
  if (vix === null) {
    return <span className="text-muted-foreground">{DASH}</span>;
  }
  const style = VIX_STYLE[vixBand(vix)];
  return (
    <span className={style.className}>
      {vix.toFixed(2)} <span className="text-xs">{t(style.labelKey)}</span>
    </span>
  );
}

/** A date and how far away it is: 12 Jan 2027 (in 31 days) */
function DateRow({ label, iso }: { label: string; iso: string | null }) {
  const t = useTranslations('common');
  const days = daysUntil(iso);
  const when = days === null ? '' : days < 0 ? t('dayPast') : days === 0 ? t('dayToday') : t('dayIn', { n: days });
  return (
    <InfoRow label={label}>
      {formatDate(iso)} <span className="text-xs text-muted-foreground">{when}</span>
    </InfoRow>
  );
}

export function MacroCalendarPanel({ macroData, calendarData, currency }: MacroCalendarPanelProps) {
  const t = useTranslations('common');
  const { earningsAverage, earningsLow, earningsHigh } = calendarData;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <PanelCard title={t('macroTitle')} icon={Globe}>
        <div className="space-y-2 text-sm">
          <InfoRow label={t('macroVix')}><VixValue vix={macroData.vix} /></InfoRow>
          <InfoRow label="S&P 500">{macroValue(macroData.sp500, '$')}</InfoRow>
          {currency === 'JPY' && <InfoRow label="Nikkei 225">{macroValue(macroData.nikkei225, '¥')}</InfoRow>}
          <InfoRow label="USD/JPY">{macroValue(macroData.usdJpy, '', ' ¥')}</InfoRow>
          <InfoRow label={t('macroOil')}>{macroValue(macroData.oilPrice, '$')}</InfoRow>
          <InfoRow label={t('macroGold')}>{macroValue(macroData.goldPrice, '$')}</InfoRow>
        </div>
        {macroData.asOf && <p className="mt-3 text-xs text-muted-foreground">{t('macroAsOf', { date: macroData.asOf.slice(0, 10) })}</p>}
      </PanelCard>

      <PanelCard title={t('calTitle')} icon={Calendar}>
        <div className="space-y-2 text-sm">
          <DateRow label={t('calEarnings')} iso={calendarData.earningsDate} />
          {earningsAverage !== null && (
            <InfoRow label={t('calEpsEstimate')}>
              {earningsAverage.toFixed(2)}
              {earningsLow !== null && earningsHigh !== null && (
                <span className="text-xs text-muted-foreground ml-1">({earningsLow.toFixed(2)}–{earningsHigh.toFixed(2)})</span>
              )}
            </InfoRow>
          )}
          <DateRow label={t('calExDividend')} iso={calendarData.exDividendDate} />
          <DateRow label={t('calDividendPay')} iso={calendarData.dividendDate} />
        </div>
      </PanelCard>
    </div>
  );
}
