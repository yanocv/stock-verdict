'use client';

import { useTranslations } from 'next-intl';
import type { VerdictScore } from '@/types';
import { cn } from '@/lib/utils';
import { formatScore, formatWeight } from '@/utils/format';
import { SCORE_TEXT_CLASS, scoreTone } from '@/utils/score';
import { SCORE_DIMENSIONS } from '../constants';

export function ScoreBreakdown({ scores }: { scores: VerdictScore }) {
  const t = useTranslations('common');
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">{t('scoreBreakdown')}</h3>
      {SCORE_DIMENSIONS.map((dim) => {
        const score = scores[dim.key];
        return (
          <div key={dim.key} className="space-y-1">
            <div className="flex justify-between text-sm">
              <span>
                {t(dim.labelKey)} <span className="text-muted-foreground text-xs">({formatWeight(dim.weight)})</span>
              </span>
              <span className={cn('font-semibold', SCORE_TEXT_CLASS[scoreTone(score)])}>{formatScore(score)}</span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div className={cn('h-full rounded-full transition-all duration-500', dim.barClass)} style={{ width: `${Math.min(score * 10, 100)}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
