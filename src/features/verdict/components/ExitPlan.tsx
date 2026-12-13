'use client';

import { Flag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import type { ExitLevels } from '@/types';
import { formatMoney } from '@/utils/format';

const pct = (v: number) => Math.round(v * 100);

/**
 * Exit plan as price levels (ENGINE_SPEC 5z option A). Levels only, in the
 * user's own terms, never "sell now" (FIEA); a take-profit level the price is
 * already over is marked Reached.
 */
export function ExitPlan({ levels, price, currency }: { levels: ExitLevels; price: number; currency: string }) {
  const t = useTranslations('common');
  const rows = [
    { label: t('exitTp1Label', { share: pct(levels.firstShare) }), level: levels.takeProfit1 },
    { label: t('exitTp2Label', { step: pct(levels.takeProfit2 / levels.takeProfit1 - 1), share: pct(levels.secondShareOfRest) }), level: levels.takeProfit2 },
  ];
  return (
    <section className="flex flex-col gap-2.5" aria-labelledby="exit-plan-title">
      <div className="flex items-center justify-between gap-3">
        <h3 id="exit-plan-title" className="flex items-center gap-2 text-subheading font-semibold">
          <Flag className="size-4" aria-hidden />
          {t('exitPlanHeading')}
        </h3>
        <span className="text-caption text-subtle-foreground">{t('exitPlanNote')}</span>
      </div>
      <dl className="flex flex-col gap-2 text-note">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">{r.label}</dt>
            <dd className="flex items-center gap-1.5 font-semibold tabular-nums">
              {formatMoney(r.level, currency)}
              {price >= r.level && <Badge variant="buy" className="rounded-sm font-medium">{t('exitReachedBadge')}</Badge>}
            </dd>
          </div>
        ))}
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">{t('exitRestLabel')}</dt>
          <dd>{t('exitRestValue')}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">{t('exitStopLabel', { pct: pct(1 - levels.stopLoss / price) })}</dt>
          <dd className="font-semibold text-down tabular-nums">{formatMoney(levels.stopLoss, currency)}</dd>
        </div>
      </dl>
    </section>
  );
}
