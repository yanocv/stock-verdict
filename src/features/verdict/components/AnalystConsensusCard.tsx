'use client';

import { Minus, TrendingDown, TrendingUp, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { AnalystConsensus } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StatTile } from '@/components/common/StatTile';
import { cn } from '@/lib/utils';
import { formatMoney, formatSignedPercent } from '@/utils/format';

interface AnalystConsensusCardProps {
  consensus: AnalystConsensus;
  currentPrice: number;
  currency: string;
}

type RatingKey = 'strongBuy' | 'buy' | 'hold' | 'sell' | 'strongSell';

/** Analysts' ratings from Yahoo, from most to least positive. These are third-party ratings, not our verdict. */
const RATINGS: { key: RatingKey; labelKey: string; variant: 'buy' | 'wait' | 'avoid'; barClass: string }[] = [
  { key: 'strongBuy', labelKey: 'anStrongBuy', variant: 'buy', barClass: 'bg-green-600' },
  { key: 'buy', labelKey: 'anBuy', variant: 'buy', barClass: 'bg-green-400' },
  { key: 'hold', labelKey: 'anHold', variant: 'wait', barClass: 'bg-yellow-400' },
  { key: 'sell', labelKey: 'anSell', variant: 'avoid', barClass: 'bg-orange-400' },
  { key: 'strongSell', labelKey: 'anStrongSell', variant: 'avoid', barClass: 'bg-red-600' },
];

function RatingBadge({ ratingKey }: { ratingKey: string | null }) {
  const t = useTranslations('common');
  if (!ratingKey) {
    return null;
  }
  const rating = RATINGS.find((r) => r.key === ratingKey);
  return rating ? <Badge variant={rating.variant}>{t(rating.labelKey)}</Badge> : <Badge variant="default">{ratingKey}</Badge>;
}

export function AnalystConsensusCard({ consensus, currency }: AnalystConsensusCardProps) {
  const t = useTranslations('common');
  const total = RATINGS.reduce((sum, r) => sum + consensus[r.key], 0);
  const bullish = consensus.strongBuy + consensus.buy;
  const bearish = consensus.sell + consensus.strongSell;
  const upside = consensus.upsideToTarget;
  const hasTarget = consensus.targetMeanPrice !== null;
  const upsideClass = upside === null || upside === 0 ? '' : upside > 0 ? 'text-green-600 font-medium' : 'text-red-600 font-medium';
  const UpsideIcon = upside !== null && upside > 0 ? TrendingUp : upside !== null && upside < 0 ? TrendingDown : Minus;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Users className="h-4 w-4" />
          {t('anTitle')}
          {consensus.numberOfAnalysts !== null && (
            <span className="text-muted-foreground text-sm font-normal">{t('anCount', { n: consensus.numberOfAnalysts })}</span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <RatingBadge ratingKey={consensus.recommendationKey} />
          {hasTarget && (
            <div className="flex items-center gap-1.5 text-sm">
              <UpsideIcon className={cn('h-4 w-4', upsideClass || 'text-muted-foreground')} />
              {upside !== null && <span className={upsideClass}>{t('anUpside', { pct: formatSignedPercent(upside, 1) })}</span>}
            </div>
          )}
        </div>

        {hasTarget && (
          <div className="grid grid-cols-3 gap-3 text-sm">
            <StatTile label={t('anLowTarget')} value={formatMoney(consensus.targetLowPrice, currency)} />
            <StatTile label={t('anMeanTarget')} value={formatMoney(consensus.targetMeanPrice, currency)} highlight />
            <StatTile label={t('anHighTarget')} value={formatMoney(consensus.targetHighPrice, currency)} />
          </div>
        )}

        {total > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs text-muted-foreground">{t('anDistribution', { n: total })}</div>
            <div className="flex h-3 rounded-full overflow-hidden gap-px">
              {RATINGS.filter((r) => consensus[r.key] > 0).map((r) => (
                <div
                  key={r.key}
                  className={r.barClass}
                  style={{ width: `${(consensus[r.key] / total) * 100}%` }}
                  title={`${t(r.labelKey)}: ${consensus[r.key]}`}
                />
              ))}
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span className="text-green-600">{t('anBullishCount', { n: bullish })}</span>
              <span>{t('anHoldCount', { n: consensus.hold })}</span>
              <span className="text-red-600">{t('anBearishCount', { n: bearish })}</span>
            </div>
          </div>
        )}

        {total === 0 && consensus.targetMeanPrice === null && <p className="text-sm text-muted-foreground">{t('anNone')}</p>}
      </CardContent>
    </Card>
  );
}
