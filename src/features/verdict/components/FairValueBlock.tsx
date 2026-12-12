'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { StockVerdictResponse } from '@/types';
import type { PositionSize } from '@/lib/portfolio/positionSize';
import { simulatorHref } from '@/constants/routes';
import { formatMoney, formatPerShare } from '@/utils/format';
import { NO_VALUE_TEXT } from '../constants';
import { ExitPlan } from './ExitPlan';
import { PositionSizeLine } from './PositionSizeLine';

/** Fair value, buy-below, exit levels, your size and the simulator link; or why there is no fair value */
export function FairValueBlock({ data, positionSize }: { data: StockVerdictResponse; positionSize: PositionSize | null }) {
  const t = useTranslations('common');
  const { overview, verdict, fairValueEstimate, dcfAnalysis } = data;
  const currency = overview.currency;

  if (verdict.fairValue === null) {
    return fairValueEstimate.noValueReason ? (
      <div className="max-w-xs text-right text-sm">
        <div className="font-medium">{t('noFairValueTitle')}</div>
        <div className="text-xs text-muted-foreground">{t(NO_VALUE_TEXT[fairValueEstimate.noValueReason])}</div>
      </div>
    ) : null;
  }

  const { cyclical } = dcfAnalysis;
  return (
    <div className="text-right text-sm">
      <div>
        {t('fairValue')}: <span className="font-semibold">{formatMoney(verdict.fairValue, currency)}</span>
      </div>
      {fairValueEstimate.bear !== null && fairValueEstimate.bull !== null && (
        <div className="text-xs text-muted-foreground">
          {t('fairValueRange')}: {formatMoney(fairValueEstimate.bear, currency)} – {formatMoney(fairValueEstimate.bull, currency)}
        </div>
      )}
      {verdict.suggestedBuyPrice !== null && (
        <div className="text-muted-foreground">
          {t('buyBelow')}: {formatMoney(verdict.suggestedBuyPrice, currency)}
        </div>
      )}
      {verdict.exitLevels && <ExitPlan levels={verdict.exitLevels} price={data.decisionPrice.price} currency={currency} />}
      {positionSize && verdict.recommendation === 'BUY' && <PositionSizeLine size={positionSize} currency={currency} />}
      <Link
        href={simulatorHref({
          ticker: overview.ticker,
          currency: currency === 'USD' ? 'USD' : 'JPY',
          buy: String(overview.currentPrice),
          ...(verdict.exitLevels ? { sell: String(Math.round(verdict.exitLevels.takeProfit1 * 100) / 100) } : {}),
          ...(positionSize?.status === 'ok' && positionSize.shares > 0 ? { shares: String(positionSize.shares) } : {}),
        })}
        className="mt-1 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
      >
        {t('simCardLink')}
      </Link>
      {cyclical && (
        <div className="mt-1 max-w-xs text-xs text-muted-foreground">
          {cyclical.average !== null && cyclical.years !== null && cyclical.eps !== null
            ? t(cyclical.basis === 'average' ? 'cyclicalNoteAverage' : 'cyclicalNoteTrailing', {
                years: cyclical.years,
                eps: formatPerShare(cyclical.eps, currency),
                average: formatPerShare(cyclical.average, currency),
              })
            : t('cyclicalNoteShort')}
        </div>
      )}
    </div>
  );
}
