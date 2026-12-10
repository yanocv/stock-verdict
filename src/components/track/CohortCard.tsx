'use client';

import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { CohortResult, ExitReason } from '@/lib/track/evaluate';
import { pctClass, signedPct } from './format';

const STATUS_KEY = { complete: 'trStatusComplete', 'in-progress': 'trStatusInProgress', 'not-started': 'trStatusNotStarted' } as const;
const EXIT_KEY: Record<ExitReason, string> = { held: 'trExitHeld', stop: 'trExitStop', delisted: 'trExitDelisted', 'to-date': 'trExitToDate' };

export function CohortCard({ result }: { result: CohortResult }) {
  const t = useTranslations('common');
  const c = result.cohort;
  const counted = !c.pilot && result.onSchedule;
  // The longest hold shows each stock's path so far
  const last = result.horizons[result.horizons.length - 1]!;

  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          {c.month}
          <span className="text-sm font-normal text-muted-foreground">{t('trBuys', { n: c.tickers.length })}</span>
          {c.pilot && <Badge variant="wait">{t('trPilot')}</Badge>}
          {!c.pilot && !result.onSchedule && <Badge variant="wait">{t('trLate')}</Badge>}
          {counted && <Badge variant="buy">{t('trCounted')}</Badge>}
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          {t('trRunEntry', {
            run: new Date(c.runAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }),
            entry: result.entryDate ?? t('trEntryPending'),
          })}
          {c.engineVersionId !== null && ` · ${t('trEngine', { v: c.engineVersionId })}`}
        </p>
      </CardHeader>
      <CardContent className="space-y-3 text-sm overflow-x-auto">
        {c.tickers.length === 0 ? (
          <p className="text-muted-foreground">{t('trNoBuy')}</p>
        ) : (
          <>
            <table className="w-full">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b">
                  <th className="py-2 pr-3">{t('trHold')}</th>
                  <th className="py-2 pr-3">{t('trStatus')}</th>
                  <th className="py-2 pr-3 text-right">{t('trBasket')}</th>
                  <th className="py-2 pr-3 text-right">{t('trBasketNoStop')}</th>
                  <th className="py-2 pr-3 text-right">TOPIX</th>
                  <th className="py-2 pr-3 text-right">{t('trVsTopix')}</th>
                  <th className="py-2 text-right">{t('trDrawdown')}</th>
                </tr>
              </thead>
              <tbody>
                {result.horizons.map((h) => (
                  <tr key={h.months} className="border-b last:border-0">
                    <td className="py-2 pr-3">{t('trMonths', { n: h.months })}</td>
                    <td className="py-2 pr-3 text-xs">
                      {t(STATUS_KEY[h.status])}
                      {h.endDate && <span className="text-muted-foreground"> ({h.endDate})</span>}
                    </td>
                    <td className={`py-2 pr-3 text-right ${pctClass(h.basket)}`}>{signedPct(h.basket)}</td>
                    <td className={`py-2 pr-3 text-right ${pctClass(h.basketNoStop)}`}>{signedPct(h.basketNoStop)}</td>
                    <td className={`py-2 pr-3 text-right ${pctClass(h.benchmark)}`}>{signedPct(h.benchmark)}</td>
                    <td className={`py-2 pr-3 text-right font-medium ${pctClass(h.excess)}`}>{signedPct(h.excess)}</td>
                    <td className="py-2 text-right">{h.maxDrawdown === null ? '—' : signedPct(-h.maxDrawdown)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
              {last.stocks.map((s) => (
                <span key={s.ticker}>
                  <span className="font-medium">{s.ticker}</span>{' '}
                  <span className={pctClass(s.ret)}>{signedPct(s.ret)}</span>
                  {s.exitReason && (s.exitReason === 'stop' || s.exitReason === 'delisted') && (
                    <span className="text-muted-foreground"> ({t(EXIT_KEY[s.exitReason])} {s.exitDate})</span>
                  )}
                </span>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
