'use client';

import { useTranslations } from 'next-intl';
import type { ExitLevels } from '@/types';
import { formatMoney } from '@/utils/format';

const pct = (v: number) => Math.round(v * 100);

/**
 * Exit plan as price levels (ENGINE_SPEC 5z option A). Levels only, in the
 * user's own terms, never "sell now" (FIEA); a level the price is already
 * above is marked as reached.
 */
export function ExitPlan({ levels, price, currency }: { levels: ExitLevels; price: number; currency: string }) {
  const t = useTranslations('common');
  const reached = (level: number) => (price >= level ? ` (${t('exitReached')})` : '');
  return (
    <div className="mt-2 max-w-xs text-xs text-muted-foreground">
      <p className="font-medium">{t('exitPlanTitle')}</p>
      <p>
        {t('exitTakeProfit1', { share: pct(levels.firstShare), price: formatMoney(levels.takeProfit1, currency) })}
        {reached(levels.takeProfit1)}
      </p>
      <p>
        {t('exitTakeProfit2', {
          step: pct(levels.takeProfit2 / levels.takeProfit1 - 1),
          share: pct(levels.secondShareOfRest),
          price: formatMoney(levels.takeProfit2, currency),
        })}
        {reached(levels.takeProfit2)}
      </p>
      <p>{t('exitTrailing')}</p>
      <p>{t('exitStopLoss', { pct: pct(1 - levels.stopLoss / price), price: formatMoney(levels.stopLoss, currency) })}</p>
    </div>
  );
}
