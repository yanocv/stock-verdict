'use client';

import { TrendingDown, TrendingUp, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { AnalystConsensus } from '@/types';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { formatMoney, formatSignedPercent } from '@/utils/format';
import { analystCount, analystRatingKey } from '../utils';

/** Bar segments: bullish (strong buy + buy), hold, bearish (sell + strong sell) */
const SEGMENTS = [
  { key: 'bullish', className: 'bg-up' },
  { key: 'hold', className: 'bg-chart-sma50' },
  { key: 'bearish', className: 'bg-down' },
] as const;

/**
 * Analysts' consensus from Yahoo (third-party ratings, not our verdict): the
 * rating in words, price targets, and how the ratings split. The count in the
 * title is the ratings counted in the bar (`analystCount`).
 */
export function AnalystConsensusCard({ consensus, currency }: { consensus: AnalystConsensus; currency: string }) {
  const t = useTranslations('common');
  const bullish = consensus.strongBuy + consensus.buy;
  const bearish = consensus.sell + consensus.strongSell;
  const counts = { bullish, hold: consensus.hold, bearish };
  const total = bullish + consensus.hold + bearish;
  const count = analystCount(consensus);
  const ratingKey = analystRatingKey(consensus.recommendationKey);
  const upside = consensus.upsideToTarget;
  const targets = [
    { key: 'anLowTarget', value: consensus.targetLowPrice },
    { key: 'anMeanTarget', value: consensus.targetMeanPrice, highlight: true },
    { key: 'anHighTarget', value: consensus.targetHighPrice },
  ];

  return (
    <Card className="flex flex-col gap-4 px-5 py-4 md:px-6 md:py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="flex items-center gap-2 text-subheading font-semibold">
          <Users className="size-4" aria-hidden />
          {t('anTitle')}
          {count !== null && <span className="font-normal text-subtle-foreground">{t('anCountShort', { n: count })}</span>}
        </h3>
        {upside !== null && (
          <span className={cn('flex items-center gap-1 text-note font-semibold', upside >= 0 ? 'text-up' : 'text-down')}>
            {upside >= 0 ? <TrendingUp className="size-4" aria-hidden /> : <TrendingDown className="size-4" aria-hidden />}
            {t('anUpside', { pct: formatSignedPercent(upside, 1) })}
          </span>
        )}
      </div>

      {consensus.targetMeanPrice !== null && (
        <div className="grid grid-cols-3 gap-2">
          {targets.map((x) => (
            <div key={x.key} className={cn('flex flex-col items-center rounded-md px-2 py-2.5 text-center', x.highlight ? 'bg-info' : 'bg-subtle')}>
              <span className="text-caption text-muted-foreground">{t(x.key)}</span>
              <span className="text-heading tabular-nums">{formatMoney(x.value, currency)}</span>
            </div>
          ))}
        </div>
      )}

      {total > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="flex h-1.5 overflow-hidden rounded-full" aria-hidden>
            {SEGMENTS.filter((s) => counts[s.key] > 0).map((s) => (
              <span key={s.key} className={s.className} style={{ width: `${(counts[s.key] / total) * 100}%` }} />
            ))}
          </div>
          <div className="flex justify-between gap-2 text-caption">
            <span className="text-up">{[ratingKey && t(ratingKey), t('anBullishCount', { n: bullish })].filter(Boolean).join(' · ')}</span>
            <span className="text-muted-foreground">{t('anHoldCount', { n: consensus.hold })}</span>
            <span className="text-down">{t('anBearishCount', { n: bearish })}</span>
          </div>
        </div>
      )}

      {total === 0 && consensus.targetMeanPrice === null && <p className="text-note text-muted-foreground">{t('anNone')}</p>}
    </Card>
  );
}
