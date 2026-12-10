'use client';

import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { TrackSummary } from '@/lib/track/evaluate';
import { pctClass, signedPct } from './format';

interface Props {
  title: string;
  summary: TrackSummary;
  minCohorts: number;
  minBuys: number;
}

const JUDGEMENT_KEY = { preliminary: 'trPreliminary', works: 'trWorks', 'does-not-work': 'trDoesNotWork' } as const;

export function TrackSummaryCard({ title, summary, minCohorts, minBuys }: Props) {
  const t = useTranslations('common');
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className={summary.judgement === 'preliminary' ? 'text-muted-foreground' : 'font-medium'}>
          {t(JUDGEMENT_KEY[summary.judgement], { cohorts: minCohorts, buys: minBuys })}
        </p>
        <p className="text-xs text-muted-foreground">
          {t('trCounts', { counted: summary.counted, buys: summary.buys, empty: summary.emptyMonths })}
        </p>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground border-b">
              <th className="py-2 pr-3">{t('trHold')}</th>
              <th className="py-2 pr-3 text-right">{t('trFinished')}</th>
              <th className="py-2 pr-3 text-right">{t('trAvgVsTopix')}</th>
              <th className="py-2 pr-3 text-right">{t('trAvgNoStop')}</th>
              <th className="py-2 pr-3 text-right">{t('trBeatShare')}</th>
              <th className="py-2 text-right">{t('trWorstDrawdown')}</th>
            </tr>
          </thead>
          <tbody>
            {summary.horizons.map((h) => (
              <tr key={h.months} className="border-b last:border-0">
                <td className="py-2 pr-3">{t('trMonths', { n: h.months })}</td>
                <td className="py-2 pr-3 text-right">{h.completeCohorts}</td>
                <td className={`py-2 pr-3 text-right ${pctClass(h.avgExcess)}`}>{signedPct(h.avgExcess)}</td>
                <td className={`py-2 pr-3 text-right ${pctClass(h.avgExcessNoStop)}`}>{signedPct(h.avgExcessNoStop)}</td>
                <td className="py-2 pr-3 text-right">{h.beatShare === null ? '—' : `${Math.round(h.beatShare * 100)}%`}</td>
                <td className="py-2 text-right">{h.worstDrawdown === null ? '—' : signedPct(-h.worstDrawdown)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
