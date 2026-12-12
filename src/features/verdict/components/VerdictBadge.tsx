'use client';

import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import type { VerdictRecommendation } from '@/types';

const COLOR = {
  BUY: 'bg-buy text-buy-foreground',
  WAIT: 'bg-wait text-wait-foreground',
  AVOID: 'bg-avoid text-avoid-foreground',
} as const;
const KEY = { BUY: 'recommendationBuy', WAIT: 'recommendationWait', AVOID: 'recommendationAvoid' } as const;

/** S in tables and lists, L on the verdict card */
const SIZE = {
  sm: 'px-2.5 py-[3px] text-label font-bold uppercase',
  lg: 'px-[18px] py-1.5 text-[22px] leading-[30px] font-bold tracking-[-0.01em]',
} as const;

/**
 * Figma part "Verdict pill": the verdict word on its colour, always in the
 * user's language (買い / COMPRAR …), never colour alone.
 */
export function VerdictBadge({ recommendation, size = 'sm', className }: {
  recommendation: VerdictRecommendation;
  size?: keyof typeof SIZE;
  className?: string;
}) {
  const t = useTranslations('common');
  return (
    <span className={cn('inline-flex items-center justify-center whitespace-nowrap rounded-full', COLOR[recommendation], SIZE[size], className)}>
      {t(KEY[recommendation])}
    </span>
  );
}

/** The verdict word alone, translated (for inline text) */
export function useVerdictWord(): (r: VerdictRecommendation) => string {
  const t = useTranslations('common');
  return (r) => t(KEY[r]);
}
