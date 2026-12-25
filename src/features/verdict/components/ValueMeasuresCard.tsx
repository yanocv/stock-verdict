'use client';

import { useTranslations } from 'next-intl';
import { Scale } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Stat } from '@/components/common/Stat';
import type { ValueMeasures } from '@/lib/formulas/valueMeasures';
import { formatNumber, formatRatio, formatSignedRatio } from '@/utils/format';
import { VALUE_MEASURES } from '../constants';

const SHOW = {
  ratio: (v: number | null) => formatRatio(v),
  signed: (v: number | null) => formatSignedRatio(v),
  times: (v: number | null) => formatNumber(v, 1),
} as const;

/**
 * Wider value measures (CALCULATIONS §7.4): FCF yield, EV/EBIT, P/E against
 * the stock's own year-end P/Es, and a note when a Tokyo stock trades under
 * its book value. Display only: none of them changes the verdict.
 */
export function ValueMeasuresCard({ measures }: { measures: ValueMeasures }) {
  const t = useTranslations('common');

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-1">
          <Scale className="h-4 w-4" /> {t('vmTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          {VALUE_MEASURES.map((m) => (
            <Stat
              key={m.labelKey}
              label={t(m.labelKey)}
              value={SHOW[m.kind](m.value(measures))}
              note={m.labelKey === 'vmPeMedian' && measures.peHistory ? t('vmPeYears', { years: measures.peHistory.years }) : undefined}
            />
          ))}
        </div>
        {measures.pbBelowOne && <p className="mt-3 text-sm">{t('vmPbBelowOne')}</p>}
        <p className="mt-3 text-xs text-muted-foreground">{t('vmNote')}</p>
      </CardContent>
    </Card>
  );
}
