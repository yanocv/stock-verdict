'use client';

import Link from 'next/link';
import { AlertTriangle, ArrowRight, Info } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ROUTES } from '@/constants/routes';
import { BuyChecksList } from '@/features/how-it-works/components/BuyChecksList';
import { buyCheckFacts, buyChecks, gatesMatchVerdict } from '@/lib/explain/buyChecks';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';
import type { StockVerdictResponse } from '@/types';
import { useVerdictWord, VerdictBadge } from './VerdictBadge';

const { weakQualityMax } = DEFAULT_ENGINE_PARAMS.verdict.gates;

/**
 * The stock check's "How it works" tab: the BUY checks from the engine
 * params, with this stock's pass or fail (CALCULATIONS §6.4, read back by
 * `buyChecks`), and a link to the full page. The checks are shown only when
 * they agree with the verdict (they always do while the split model is off).
 */
export function HowItWorksPanel({ data }: { data: StockVerdictResponse }) {
  const t = useTranslations('common');
  const word = useVerdictWord();
  const facts = buyCheckFacts(data);
  const gates = buyChecks(facts);
  const { recommendation } = data.verdict;
  const showChecks = gatesMatchVerdict({ recommendation, quality: facts.quality, gates });
  const failed = gates.filter((g) => !g.passed).length;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Info className="size-4" aria-hidden />
          {t('howTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <p className="text-muted-foreground">
          {t('howSummaryIntro', { buy: word('BUY'), avoid: word('AVOID'), wait: word('WAIT'), weak: weakQualityMax })}
        </p>

        {showChecks && (
          <>
            <dl className="flex flex-col">
              <BuyChecksList facts={facts} gates={gates} currency={data.overview.currency} />
            </dl>
            <div className="flex items-center gap-3">
              <VerdictBadge recommendation={recommendation} />
              <p className="text-note text-muted-foreground">{t('howSummaryResult', { n: failed })}</p>
            </div>
          </>
        )}

        <Button asChild variant="outline" className="self-start">
          <Link href={ROUTES.HOW_IT_WORKS}>
            {t('howReadFull')}
            <ArrowRight aria-hidden />
          </Link>
        </Button>

        <p className="flex items-start gap-1.5 border-t pt-3 text-xs text-muted-foreground">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden />
          <span>
            <span className="font-medium">{t('howDisclaimerLabel')}</span> {t('howDisclaimerBody')}
          </span>
        </p>
      </CardContent>
    </Card>
  );
}
