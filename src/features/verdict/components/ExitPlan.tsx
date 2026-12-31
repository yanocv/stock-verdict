'use client';

import { Flag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ExitLevels } from '@/types';
import { exitPlanApplies } from '@/utils/exitPlan';
import { formatMoney } from '@/utils/format';

const pct = (v: number) => Math.round(v * 100);

/**
 * Exit plan as price levels (ENGINE_SPEC 5z option A). Levels only, in the
 * user's own terms, never "sell now" (FIEA). Once the price is at or over
 * take-profit 1 the plan doesn't fit a buy at today's price, so a note takes
 * the place of the levels (CALCULATIONS §6.5a).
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
      {exitPlanApplies(levels, price) ? (
        <dl className="flex flex-col gap-2 text-note">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">{r.label}</dt>
              <dd className="font-semibold tabular-nums">{formatMoney(r.level, currency)}</dd>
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
      ) : (
        <p className="text-note text-muted-foreground">{t('exitNotApplicable', { value: formatMoney(levels.takeProfit1, currency) })}</p>
      )}
    </section>
  );
}
