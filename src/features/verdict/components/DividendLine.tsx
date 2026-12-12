'use client';

import { useTranslations } from 'next-intl';
import type { StockVerdictResponse } from '@/types';
import { formatPercent, formatPerShare } from '@/utils/format';

/** Dividend per share for a full year, with the statement figure as a cross-check */
export function DividendLine({ financials, currency }: { financials: StockVerdictResponse['financials']; currency: string }) {
  const t = useTranslations('common');
  const dps = financials.dividendPerShare;
  if (dps == null) {
    return null;
  }
  return (
    <div className="mt-3 text-sm">
      {dps > 0 ? (
        <span>
          {t('dividendPerYear', { perShare: formatPerShare(dps, currency), per100: formatPerShare(dps * 100, currency) })}
          {financials.dividendYield !== null && (
            <span className="text-muted-foreground"> · {t('dividendYieldShort')} {formatPercent(financials.dividendYield)}</span>
          )}
        </span>
      ) : (
        <span>{t('noDividend')}</span>
      )}
      {financials.dividendPerSharePaid != null && (
        <div className="text-xs text-muted-foreground">{t('dividendPaidCheck', { amount: formatPerShare(financials.dividendPerSharePaid, currency) })}</div>
      )}
      {financials.dividendStatus === 'raised' && <div className="text-xs text-muted-foreground">{t('dividendRaisedNote')}</div>}
      {financials.dividendStatus === 'replaced' && financials.dividendPerShareYahoo != null && (
        <div className="text-xs font-medium text-amber-600">{t('dividendReplaced', { yahoo: formatPerShare(financials.dividendPerShareYahoo, currency) })}</div>
      )}
      {financials.dividendStatus === 'disagree' && <div className="text-xs font-medium text-amber-600">{t('dividendMismatch')}</div>}
    </div>
  );
}
