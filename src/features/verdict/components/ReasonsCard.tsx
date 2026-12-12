'use client';

import { useTranslations } from 'next-intl';
import { AlertTriangle, Minus, Plus, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { StockVerdictResponse } from '@/types';

/** One side of the analysis: heading, then one line per reason */
function ReasonList({ titleKey, reasons, icon: Icon, bullet: Bullet, className }: {
  titleKey: string;
  reasons: string[];
  icon: LucideIcon;
  bullet: LucideIcon;
  className: string;
}) {
  const t = useTranslations('common');
  if (reasons.length === 0) {
    return null;
  }
  return (
    <div>
      <h4 className={`text-sm font-semibold flex items-center gap-1 mb-2 ${className}`}>
        <Icon className="h-4 w-4" /> {t(titleKey)}
      </h4>
      <ul className="space-y-1">
        {reasons.map((r) => (
          <li key={r} className="text-sm text-muted-foreground flex items-start gap-2">
            <Bullet className={`h-3 w-3 mt-1 shrink-0 ${className}`} aria-hidden /> {r}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Bullish and bearish reasons from the engine (English, written on the server) */
export function ReasonsCard({ reasons }: { reasons: StockVerdictResponse['verdict']['reasons'] }) {
  const t = useTranslations('common');
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{t('analysis')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <ReasonList titleKey="bullish" reasons={reasons.bullish} icon={TrendingUp} bullet={Plus} className="text-green-600" />
        <ReasonList titleKey="bearish" reasons={reasons.bearish} icon={TrendingDown} bullet={Minus} className="text-red-600" />
        {reasons.bullish.length === 0 && reasons.bearish.length === 0 && (
          <p className="text-sm text-muted-foreground">
            <AlertTriangle className="h-4 w-4 inline mr-1" />
            {t('insufficientData')}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
