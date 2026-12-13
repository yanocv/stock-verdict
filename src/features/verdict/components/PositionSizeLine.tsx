'use client';

import { useTranslations } from 'next-intl';
import type { PositionSize } from '@/lib/portfolio/positionSize';
import { formatMoney, formatRatio } from '@/utils/format';

/** "Your size" on a BUY, from the user's own portfolio rules (CALCULATIONS §11) */
export function PositionSizeLine({ size, currency }: { size: PositionSize; currency: string }) {
  const t = useTranslations('common');
  if (size.status === 'no-rate') {
    return null;
  }
  return (
    <div className="flex flex-col gap-0.5 text-caption text-muted-foreground">
      <p className="font-semibold text-foreground">{t('sizeTitle')}</p>
      {size.status === 'no-portfolio' ? (
        <p>{t('sizeNoPortfolio')}</p>
      ) : size.shares === 0 ? (
        <p>{t('sizeBelowLot', { lot: size.lot, risk: formatRatio(size.riskPerTradePct) })}</p>
      ) : (
        <>
          <p>
            {t('sizeShares', {
              shares: size.shares.toLocaleString(),
              cost: formatMoney(size.cost, currency),
              stop: Math.round(size.stopPct * 100),
              sized: Math.round(size.sizingStopPct * 1000) / 10,
              loss: formatMoney(size.lossToStopJpy, 'JPY'),
              lossPct: formatRatio(size.lossPct),
              risk: formatRatio(size.riskPerTradePct),
            })}
          </p>
          {size.limitedBy === 'stock-cap' && <p>{t('sizeCapped')}</p>}
        </>
      )}
      {size.status === 'ok' && size.heldShares > 0 && <p>{t('sizeHeld', { held: size.heldShares.toLocaleString() })}</p>}
    </div>
  );
}
