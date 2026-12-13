'use client';

import { useTranslations } from 'next-intl';
import type { PositionSize } from '@/lib/portfolio/positionSize';
import { formatMoney } from '@/utils/format';

/** Buying in steps while the price is under both moving averages (falling, CALCULATIONS §11) */
export function FallingPlan({ sma50, sma200, size, currency }: {
  sma50: number | null;
  sma200: number | null;
  size: PositionSize | null;
  currency: string;
}) {
  const t = useTranslations('common');
  const steps = size?.status === 'ok' ? size.steps : null;
  const part = (i: number) =>
    steps && steps[i] !== undefined ? t('fallingPartShares', { shares: steps[i].toLocaleString() }) : t('fallingPartThird');
  // Later steps wait for the price to climb back over its averages, lower one first
  const levels = [
    { key: 'fallingStep50', level: sma50 },
    { key: 'fallingStep200', level: sma200 },
  ].filter((x): x is { key: string; level: number } => x.level !== null).sort((a, b) => a.level - b.level);
  const oneLot = steps !== null && steps.length === 1;

  return (
    <div className="flex flex-col gap-0.5 rounded-md bg-warning-bg p-3 text-caption">
      <p className="font-semibold text-warning-foreground">{t('fallingKnife')}</p>
      {oneLot ? (
        <p className="text-muted-foreground">{t('fallingOneLot', { shares: steps[0]!.toLocaleString() })}</p>
      ) : (
        <div className="text-muted-foreground">
          <p>{t('fallingStepsTitle')}</p>
          <p>{t('fallingStepNow', { part: part(0) })}</p>
          {levels.map((l, i) =>
            steps && steps[i + 1] === undefined ? null : (
              <p key={l.key}>{t(l.key, { n: i + 2, level: formatMoney(l.level, currency), part: part(i + 1) })}</p>
            ),
          )}
          <p>{t('fallingStepsNote')}</p>
        </div>
      )}
    </div>
  );
}
