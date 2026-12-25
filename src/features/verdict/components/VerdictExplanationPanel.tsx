'use client';

import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { AlertTriangle, CheckCircle2, Gauge, Info, TrendingDown, TrendingUp, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { InvestorVerdict, Verdict } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Stat } from '@/components/common/Stat';
import { cn } from '@/lib/utils';
import { formatMoney, formatWeight } from '@/utils/format';
import { confidenceLabelKey, SCORE_COLOR, SCORE_TEXT_COLOR, scoreLabelKey, scoreTone } from '@/utils/score';
import { lensInfo, LYNCH_CATEGORY_KEY, SCORE_DIMENSIONS } from '../constants';
import { VerdictBadge, useVerdictWord } from './VerdictBadge';
import { SplitModelCard } from './SplitModelCard';

interface VerdictExplanationPanelProps {
  verdict: Verdict;
  /** The stock's price currency, for the price levels */
  currency: string;
  investorVerdicts: {
    buffett: InvestorVerdict;
    graham: InvestorVerdict;
    lynch: InvestorVerdict;
  };
}

const hexFor = (score: number) => SCORE_COLOR[scoreTone(score)];
const textFor = (score: number) => SCORE_TEXT_COLOR[scoreTone(score)];
/** A theme colour at a given opacity (the colours are CSS variables, so no hex alpha suffix) */
const tint = (color: string, pct: number) => `color-mix(in srgb, ${color} ${pct}%, transparent)`;

function ScoreBar({ score, max = 10 }: { score: number; max?: number }) {
  return (
    <div className="flex items-center gap-2 w-full">
      <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, (score / max) * 100)}%`, background: hexFor(score) }} />
      </div>
      <span className="text-xs font-bold tabular-nums w-8 text-right" style={{ color: textFor(score) }}>{score.toFixed(1)}</span>
    </div>
  );
}

/** Small uppercase heading over one figure in the summary strip */
function SummaryItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-muted-foreground uppercase tracking-wide font-medium">{label}</span>
      {children}
    </div>
  );
}

/** Bullish or bearish reasons, each with its icon, or a line when there are none */
function SignalCard({ title, titleClass, icon: TitleIcon, items, itemIcon: ItemIcon, itemClass, empty, emptyIcon }: {
  title: string;
  titleClass: string;
  icon: LucideIcon;
  items: string[];
  itemIcon: LucideIcon;
  itemClass: string;
  empty: string;
  emptyIcon: ReactNode;
}) {
  const t = useTranslations('common');
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className={cn('text-base flex items-center gap-2', titleClass)}>
          <TitleIcon className="h-4 w-4" /> {title}
          <span className="ml-auto text-xs font-normal text-muted-foreground">{t('signalsFound', { n: items.length })}</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground flex items-center gap-1">{emptyIcon} {empty}</p>
        ) : (
          <ul className="space-y-2">
            {items.map((r) => (
              <li key={r} className="flex items-start gap-2 text-sm">
                <ItemIcon className={cn('h-4 w-4 shrink-0 mt-0.5', itemClass)} />
                <span>{r}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function VerdictExplanationPanel({ verdict, investorVerdicts, currency }: VerdictExplanationPanelProps) {
  const t = useTranslations('common');
  const verdictWord = useVerdictWord();
  const { recommendation, confidence, scores, reasons, lynchCategory, fairValue, suggestedBuyPrice, split, caps } = verdict;
  const lenses = [investorVerdicts.buffett, investorVerdicts.graham, investorVerdicts.lynch];
  const agreeing = lenses.filter((l) => l.recommendation === recommendation).length;
  const overallHex = hexFor(scores.overall);

  return (
    <div className="space-y-4">
      <Card className="border-l-4" style={{ borderLeftColor: overallHex }}>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-wrap items-start gap-4">
            <div className="flex items-center gap-3">
              <VerdictBadge recommendation={recommendation} size="lg" />
              <div>
                <span className="text-2xl font-bold tabular-nums">{scores.overall.toFixed(1)}</span>
                <span className="text-muted-foreground text-sm">/10</span>
              </div>
            </div>

            <SummaryItem label={t('confidence')}>
              <div className="flex items-center gap-2">
                <div className="w-24 h-2 rounded-full bg-muted overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${confidence}%`, background: hexFor(confidence / 10) }} />
                </div>
                <span className="text-sm font-semibold tabular-nums">{confidence}%</span>
              </div>
              <span className="text-[11px] text-muted-foreground">{t(confidenceLabelKey(confidence))}</span>
            </SummaryItem>

            <SummaryItem label={t('lensAgreement')}>
              <div className="flex gap-1.5 mt-1">
                {lenses.map((l) => {
                  const agrees = l.recommendation === recommendation;
                  return (
                    <span
                      key={l.lens}
                      className="text-[11px] px-2 py-0.5 rounded-full font-semibold"
                      style={{
                        background: agrees ? tint(overallHex, 13) : 'transparent',
                        color: agrees ? textFor(scores.overall) : 'var(--subtle-foreground)',
                        border: `1px solid ${agrees ? tint(overallHex, 33) : 'var(--border)'}`,
                      }}
                    >
                      {lensInfo(l.lens).short} {verdictWord(l.recommendation)}
                    </span>
                  );
                })}
              </div>
              <span className="text-[11px] text-muted-foreground">
                {t('lensAgreementCount', { n: agreeing, total: lenses.length, verdict: verdictWord(recommendation) })}
              </span>
            </SummaryItem>

            <SummaryItem label={t('stockType')}>
              <span className="text-sm font-semibold">{t(LYNCH_CATEGORY_KEY[lynchCategory])}</span>
            </SummaryItem>
          </div>
        </CardContent>
      </Card>

      {split && <SplitModelCard split={split} caps={caps} />}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Gauge className="h-4 w-4" /> {t('scoreBreakdown')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {SCORE_DIMENSIONS.map(({ key, weight, labelKey, descKey, icon: Icon }) => (
            <div key={key} className="space-y-1">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-1.5">
                  <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="font-medium">{t(labelKey)}</span>
                  <span className="text-[11px] text-muted-foreground">{t('weightOf', { weight: formatWeight(weight) })}</span>
                </div>
                <span className="text-xs font-semibold" style={{ color: textFor(scores[key]) }}>{t(scoreLabelKey(scores[key]))}</span>
              </div>
              <ScoreBar score={scores[key]} />
              <p className="text-[11px] text-muted-foreground">{t(descKey)}</p>
            </div>
          ))}

          {/* With the split model on, the overall is the blended score above, not this average */}
          {!split && <div className="mt-3 pt-3 border-t text-[11px] text-muted-foreground space-y-1">
            <p className="font-medium text-foreground text-xs">{t('overallFormulaTitle')}</p>
            <p>
              {SCORE_DIMENSIONS.map(({ key, weight }) => `(${scores[key].toFixed(1)} × ${formatWeight(weight)})`).join(' + ')} ={' '}
              <span className="font-bold text-foreground">{scores.overall.toFixed(2)}/10</span>
            </p>
          </div>}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SignalCard
          title={t('bullishSignals')}
          titleClass="text-up"
          icon={TrendingUp}
          items={reasons.bullish}
          itemIcon={CheckCircle2}
          itemClass="text-up"
          empty={t('noBullishSignals')}
          emptyIcon={<AlertTriangle className="h-4 w-4" />}
        />
        <SignalCard
          title={t('bearishSignals')}
          titleClass="text-down"
          icon={TrendingDown}
          items={reasons.bearish}
          itemIcon={XCircle}
          itemClass="text-down"
          empty={t('noBearishSignals')}
          emptyIcon={<CheckCircle2 className="h-4 w-4 text-up" />}
        />
      </div>

      {(fairValue !== null || suggestedBuyPrice !== null) && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Info className="h-4 w-4" /> {t('priceTargets')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 text-sm">
              {fairValue !== null && (
                <div>
                  <Stat label={t('fairValueEstimate')} value={<span className="text-lg">{formatMoney(fairValue, currency)}</span>} />
                  <p className="text-[11px] text-muted-foreground">{t('fairValueEstimateNote')}</p>
                </div>
              )}
              {suggestedBuyPrice !== null && (
                <div>
                  <Stat label={t('buyBelow')} value={<span className="text-lg text-up">{formatMoney(suggestedBuyPrice, currency)}</span>} />
                  <p className="text-[11px] text-muted-foreground">{t('buyBelowNote')}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <p className="flex items-start gap-1.5 px-1 text-[11px] text-muted-foreground">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-warning" aria-hidden />
        {t('explanationDisclaimer')}
      </p>
    </div>
  );
}
