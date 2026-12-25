'use client';

import { useTranslations } from 'next-intl';
import { Layers, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { Verdict } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatNumber, formatWeight } from '@/utils/format';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';
import { SCORE_COLOR, SCORE_TEXT_COLOR, scoreTone } from '@/utils/score';
import { CAP_GATE_KEY, SPLIT_SCORES } from '../constants';
import { VerdictBadge } from './VerdictBadge';

type Split = NonNullable<Verdict['split']>;

const W = DEFAULT_ENGINE_PARAMS.split.weights;

/** Bar for one split score; Expectations is coloured the other way round (high = a risk for new buying) */
function SplitBar({ score, inverted }: { score: number; inverted: boolean }) {
  const tone = scoreTone(inverted ? 10 - score : score);
  return (
    <div className="flex items-center gap-2 w-full">
      <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, score * 10)}%`, background: SCORE_COLOR[tone] }} />
      </div>
      <span className="text-xs font-bold tabular-nums w-8 text-right" style={{ color: SCORE_TEXT_COLOR[tone] }}>{score.toFixed(1)}</span>
    </div>
  );
}

/**
 * Split model (CALCULATIONS §6.8): Quality, Value and Expectations, the blended
 * overall, and every gate that held the verdict down. Shown only on a verdict
 * from the split model (`verdict.split`); hidden while `split.enabled` is off.
 */
export function SplitModelCard({ split, caps }: { split: Split; caps: Verdict['caps'] }) {
  const t = useTranslations('common');
  const held = caps ?? [];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Layers className="h-4 w-4" /> {t('splitTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {SPLIT_SCORES.map(({ key, labelKey, descKey, weight, inverted }) => (
          <div key={key} className="space-y-1">
            <div className="flex items-center gap-1.5 text-sm">
              <span className="font-medium">{t(labelKey)}</span>
              <span className="text-[11px] text-muted-foreground">{t('weightOf', { weight: formatWeight(weight) })}</span>
            </div>
            <SplitBar score={split[key]} inverted={inverted} />
            <p className="text-[11px] text-muted-foreground">{t(descKey)}</p>
          </div>
        ))}

        <div className="pt-3 border-t text-[11px] text-muted-foreground space-y-1">
          <p className="font-medium text-foreground text-xs">{t('splitOverallTitle')}</p>
          <p>
            {t('splitOverallFormula', {
              wq: formatNumber(W.quality, 1),
              wv: formatNumber(W.value, 1),
              we: formatNumber(W.expectations, 1),
              quality: split.quality.toFixed(1),
              value: split.value.toFixed(1),
              expectations: split.expectations.toFixed(1),
            })}{' '}
            = <span className="font-bold text-foreground">{split.overall.toFixed(1)}/10</span>
          </p>
          <p>{t('splitOverallNote')}</p>
        </div>

        <div className="pt-3 border-t space-y-2">
          <p className="text-sm font-medium flex items-center gap-1.5">
            {held.length > 0 ? <ShieldAlert className="h-4 w-4 text-warning" /> : <ShieldCheck className="h-4 w-4 text-up" />}
            {t('splitCapsTitle')}
          </p>
          {held.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('splitNoCaps')}</p>
          ) : (
            <ul className="space-y-2">
              {held.map((c) => (
                <li key={`${c.gate}-${c.reason}`} className="flex items-start gap-2 text-sm">
                  <VerdictBadge recommendation={c.to} size="sm" />
                  <span>
                    <span className="font-medium">{t(CAP_GATE_KEY[c.gate])}</span>
                    <span className="text-muted-foreground">: {c.reason}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
