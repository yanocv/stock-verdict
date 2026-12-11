'use client';

import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import type { VerdictRecommendation } from '@/types';

const VARIANT = { BUY: 'buy', WAIT: 'wait', AVOID: 'avoid' } as const;
const KEY = { BUY: 'recommendationBuy', WAIT: 'recommendationWait', AVOID: 'recommendationAvoid' } as const;

/** The verdict as a tinted pill, in the user's language (買い / COMPRAR …), the same on every screen */
export function VerdictBadge({ recommendation, className }: { recommendation: VerdictRecommendation; className?: string }) {
  const t = useTranslations('common');
  return (
    <Badge variant={VARIANT[recommendation]} className={className}>
      {t(KEY[recommendation])}
    </Badge>
  );
}

/** The verdict word alone, translated (for inline text) */
export function useVerdictWord(): (r: VerdictRecommendation) => string {
  const t = useTranslations('common');
  return (r) => t(KEY[r]);
}
