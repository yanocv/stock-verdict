'use client';

import { JapaneseYen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { StockVerdictResponse } from '@/types';
import { formatPercent, formatPerShare } from '@/utils/format';

/** Dividend per share for a full year and its yield, with the statement figure as a cross-check */
export function DividendLine({ financials, currency }: { financials: StockVerdictResponse['financials']; currency: string }) {
  const t = useTranslations('common');
  const dps = financials.dividendPerShare;
  if (dps == null) {
    return null;
  }
  return (
    <div className="flex flex-col gap-1 text-note">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <JapaneseYen className="size-3.5 shrink-0" aria-hidden />
          {dps > 0 ? t('dividendRow', { perShare: formatPerShare(dps, currency), per100: formatPerShare(dps * 100, currency) }) : t('noDividend')}
        </span>
        {dps > 0 && financials.dividendYield !== null && <span className="font-semibold tabular-nums">{formatPercent(financials.dividendYield)}</span>}
      </div>
      {financials.dividendPerSharePaid != null && (
        <p className="text-caption text-subtle-foreground">{t('dividendPaidCheck', { amount: formatPerShare(financials.dividendPerSharePaid, currency) })}</p>
      )}
      {financials.dividendStatus === 'raised' && <p className="text-caption text-subtle-foreground">{t('dividendRaisedNote')}</p>}
      {financials.dividendStatus === 'replaced' && financials.dividendPerShareYahoo != null && (
        <p className="text-caption text-warning">{t('dividendReplaced', { yahoo: formatPerShare(financials.dividendPerShareYahoo, currency) })}</p>
      )}
      {financials.dividendStatus === 'disagree' && <p className="text-caption text-warning">{t('dividendMismatch')}</p>}
    </div>
  );
}
