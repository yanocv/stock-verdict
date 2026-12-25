'use client';

import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowRight, Compass, Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { formatSignedPercent } from '@/utils/format';
import type { StockVerdictResponse } from '@/types/api';

/**
 * What moves this company (CALCULATIONS §7.1): outside factors that tend to
 * raise or cut profit, so the reader knows what news to watch. Display only.
 */
export function CompanyDriversCard({ drivers }: { drivers: StockVerdictResponse['drivers'] }) {
  const t = useTranslations('common');
  const yen = drivers.yen ?? null;
  if (drivers.drivers.length === 0 && !yen) {
    return null;
  }
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Compass className="h-4 w-4" /> {t('drvTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <ul className="space-y-2">
          {drivers.drivers.map((d) => (
            <li key={`${d.factor}-${d.why}`} className="flex gap-2">
              {d.effect === 'helps' ? (
                <TrendingUp className="h-4 w-4 mt-0.5 shrink-0 text-up" />
              ) : (
                <TrendingDown className="h-4 w-4 mt-0.5 shrink-0 text-down" />
              )}
              <span>
                <span className="font-medium">
                  {t(`drvFactor_${d.factor}`)} <ArrowRight className="inline h-3 w-3" aria-hidden /> {t(d.effect === 'helps' ? 'drvHelps' : 'drvHurts')}
                </span>
                <span className="text-muted-foreground">: {t(d.why)}</span>
              </span>
            </li>
          ))}
        </ul>
        {yen && (
          <p className="flex gap-2">
            {yen.link === 'helps' ? (
              <TrendingUp className="h-4 w-4 mt-0.5 shrink-0 text-up" aria-hidden />
            ) : yen.link === 'hurts' ? (
              <TrendingDown className="h-4 w-4 mt-0.5 shrink-0 text-down" aria-hidden />
            ) : (
              <Minus className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" aria-hidden />
            )}
            <span>
              {yen.link === 'unclear'
                ? t('drvYenUnclear', { weeks: yen.weeks })
                : t('drvYenMeasured', { weeks: yen.weeks, value: formatSignedPercent(yen.perWeakerYenPct, 2) })}
            </span>
          </p>
        )}
        <p className="text-xs text-muted-foreground">{t('drvNote')}</p>
      </CardContent>
    </Card>
  );
}
