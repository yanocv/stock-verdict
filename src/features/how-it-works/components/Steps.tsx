'use client';

import type { ReactNode } from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { lensInfo, SCORE_DIMENSIONS } from '@/features/verdict/constants';
import { verdictSummary } from '@/features/verdict/utils';
import { VerdictBadge, useVerdictWord } from '@/features/verdict/components/VerdictBadge';
import type { ExplainedRules, WorkedExample } from '@/lib/explain/workedExample';
import { DASH, formatBigMoney, formatMoney, formatRatio, formatSignedRatio } from '@/utils/format';
import { fixed, officialGap, pct, weightBar } from '../utils';
import { CheckRow, ExampleCard, ExampleRow, FormulaBox, StepSection } from './StepParts';

/** What every step gets: the saved example (null when it can't be read), the rules, the switch and the card header */
export interface StepProps {
  ex: WorkedExample | null;
  rules: ExplainedRules;
  formulas: boolean;
  /** "7011 Mitsubishi Heavy Industries", after "Worked example" */
  title: string;
  /** "Close 2026-12-11" */
  tag: string | null;
}

type T = ReturnType<typeof useTranslations>;

/** The card, or a note when the saved example is missing */
function Example({ p, children }: { p: StepProps; children: (ex: WorkedExample) => ReactNode }) {
  const t = useTranslations('common');
  if (!p.ex) {
    return <p className="rounded-lg border border-dashed p-4 text-note text-muted-foreground">{t('hiwNoExample')}</p>;
  }
  return <ExampleCard label={t('hiwExampleWord')} title={p.title} tag={p.tag}>{children(p.ex)}</ExampleCard>;
}

const money = (ex: WorkedExample, v: number | null) => formatMoney(v, ex.currency);
/** Plain number for formulas: yen without decimals, dollars with two */
const plain = (ex: WorkedExample, v: number) => fixed(v, ex.currency === 'JPY' ? 0 : 2);
const formula = (on: boolean, lines: (string | null | false | undefined)[]) => (on ? <FormulaBox lines={lines.filter((l): l is string => Boolean(l))} /> : null);

// 1. Where the numbers come from (CALCULATIONS §2, §2.3.1, §2.4)
export function SourcesStep(p: StepProps & { n: number }) {
  const t = useTranslations('common');
  const tol = pct(p.rules.correctionTolerance);
  const c = p.ex?.correction ?? null;
  const gap = c ? officialGap(c.yahoo, c.filing) : null;
  return (
    <StepSection
      id="sources"
      n={p.n}
      title={t('hiwSourcesTitle')}
      body={<p>{t('hiwSourcesBody', { pct: tol })}</p>}
      formula={formula(p.formulas, [
        t('hiwFSources', { pct: tol }),
        c && gap !== null && p.ex && `= |${formatBigMoney(c.yahoo, p.ex.currency)} − ${formatBigMoney(c.filing, p.ex.currency)}| ÷ ${formatBigMoney(c.filing, p.ex.currency)} = ${formatRatio(gap)} > ${tol}%`,
      ])}
      example={
        <Example p={p}>
          {(ex) =>
            c ? (
              <>
                <ExampleRow label={t('hiwSourcesField', { field: c.field, period: c.periodEnd.slice(0, 7), source: c.source })} value={formatBigMoney(c.filing, ex.currency)} />
                <ExampleRow label={t('hiwSourcesYahoo')} value={formatBigMoney(c.yahoo, ex.currency)} />
                <p className="flex items-center gap-2 pt-2.5 text-note">
                  <ShieldCheck className="size-4 shrink-0 text-up" aria-hidden />
                  {t('hiwSourcesUsed', { pct: tol })}
                </p>
              </>
            ) : (
              <p className="py-2.5 text-note text-muted-foreground">{t('hiwSourcesAgree', { pct: tol })}</p>
            )
          }
        </Example>
      }
    />
  );
}

// 2. Six scores (CALCULATIONS §6.2, §6.4)
export function ScoresStep(p: StepProps & { n: number }) {
  const t = useTranslations('common');
  const largest = Math.max(...p.rules.weights.map((w) => w.weight));
  const label = (key: string) => t(SCORE_DIMENSIONS.find((d) => d.key === key)?.labelKey ?? key);
  const ex = p.ex;
  return (
    <StepSection
      id="scores"
      n={p.n}
      title={t('hiwScoresTitle')}
      body={<p>{t('hiwScoresBody')}</p>}
      formula={formula(p.formulas, [
        `${t('hiwFOverall')} = ${p.rules.weights.map((w) => `${fixed(w.weight, 2)} × ${label(w.key)}`).join(' + ')}`,
        ex && `= ${ex.scores.map((s) => `${fixed(s.weight, 2)} × ${fixed(s.score, 1)}`).join(' + ')} = ${fixed(ex.overall, 1)}`,
      ])}
      example={
        <Example p={p}>
          {(e) => (
            <>
              <div className="flex justify-end gap-6 pt-2 text-caption text-subtle-foreground">
                <span>{t('hiwScoresColWeight')}</span>
                <span className="w-10 whitespace-nowrap text-right">{t('hiwScoresColScore')}</span>
              </div>
              {e.scores.map((s) => (
                <div key={s.key} className="flex items-center gap-3 py-1.5 text-note">
                  <dt className="w-24 shrink-0 text-muted-foreground">{label(s.key)}</dt>
                  <dd className="flex flex-1 items-center gap-3">
                    <span className="h-1.5 flex-1 rounded-full bg-muted" aria-hidden>
                      <span className="block h-full rounded-full bg-primary" style={{ width: weightBar(s.weight, largest) }} />
                    </span>
                    <span className="w-10 text-right font-semibold tabular-nums">{pct(s.weight)}%</span>
                    <span className="w-10 text-right tabular-nums text-muted-foreground">{fixed(s.score, 1)}</span>
                  </dd>
                </div>
              ))}
              <ExampleRow label={t('hiwScoresOverall')} value={`${fixed(e.overall, 1)} / 10`} />
            </>
          )}
        </Example>
      }
    />
  );
}

/** The detail on the right of each BUY check */
function gateDetail(t: T, ex: WorkedExample, key: WorkedExample['gates'][number]['key']): string {
  switch (key) {
    case 'quality':
      return fixed(ex.quality, 1);
    case 'valuation':
      return fixed(ex.valuationScore, 1);
    case 'fairValue':
      return ex.fairValue !== null ? money(ex, ex.fairValue) : t('hiwGateNoValue');
    case 'rewardToRisk':
      return ex.rewardToRisk !== null ? t('hiwGateRatio', { value: fixed(ex.rewardToRisk, 1) }) : t('hiwGateNoValue');
    case 'buyBelow':
      return ex.buyBelow !== null ? `${money(ex, ex.price)} ${ex.price <= ex.buyBelow ? '≤' : '>'} ${money(ex, ex.buyBelow)}` : t('hiwGateNoValue');
    case 'dataWarnings':
      return ex.warnings === 0 ? t('hiwNone') : t('hiwGateWarnings', { n: ex.warnings });
    case 'durability':
      return ex.lossYears !== null && ex.judgedYears !== null ? t('hiwGateLossYears', { loss: ex.lossYears, years: ex.judgedYears }) : t('hiwGateNotJudged');
  }
}

// 3. When it is a BUY (CALCULATIONS §6.4, §6.4a, §2.3.2)
export function GatesStep(p: StepProps & { n: number }) {
  const t = useTranslations('common');
  const word = useVerdictWord();
  const r = p.rules;
  const gateLabel: Record<WorkedExample['gates'][number]['key'], string> = {
    quality: t('hiwGateQuality', { min: fixed(r.gates.qualityMin, 1) }),
    valuation: t('hiwGateValuation', { min: r.gates.valueBuyMin }),
    fairValue: t('hiwGateFairValue'),
    rewardToRisk: t('hiwGateRewardToRisk', { n: r.minRewardToRisk }),
    buyBelow: t('hiwGateBuyBelow'),
    dataWarnings: t('hiwGateDataWarnings'),
    durability: t('hiwGateDurability', { n: r.maxLossYears }),
  };
  const ex = p.ex;
  return (
    <StepSection
      id="buy"
      n={p.n}
      title={t('hiwGatesTitle')}
      body={<p>{t('hiwGatesBody', { buy: word('BUY'), avoid: word('AVOID'), wait: word('WAIT') })}</p>}
      formula={formula(p.formulas, [
        t('hiwFQuality'),
        ex && `= (${fixed(ex.financialsScore, 1)} + ${fixed(ex.healthScore, 1)}) ÷ 2 = ${fixed(ex.quality, 1)}`,
        t('hiwFGatesBuy', { buy: word('BUY'), q: fixed(r.gates.qualityMin, 1), v: r.gates.valueBuyMin }),
        t('hiwFGatesRisk', { stop: pct(r.stopLossPct), rr: r.minRewardToRisk }),
        t('hiwFGatesRest', { n: r.maxLossYears }),
        t('hiwFGatesOther', { avoid: word('AVOID'), wait: word('WAIT'), weak: r.gates.weakQualityMax }),
      ])}
      example={
        <Example p={p}>
          {(e) => {
            const summary = verdictSummary({
              price: e.price,
              fairValue: e.fairValue,
              trendVsSma50: e.trendVsSma50,
              trendVsSma200: e.trendVsSma200,
              financialsScore: e.financialsScore,
              healthScore: e.healthScore,
            });
            return (
              <>
                {e.gates.map((g) => (
                  <CheckRow key={g.key} passed={g.passed} label={gateLabel[g.key]} detail={gateDetail(t, e, g.key)} />
                ))}
                <div className="flex items-start gap-3 pt-3">
                  <VerdictBadge recommendation={e.recommendation} />
                  <p className="text-note text-muted-foreground">
                    {t.rich('summaryPrice', { gap: summary.gap, pct: summary.pct, trend: summary.trend, b: (chunks) => <strong className="font-semibold text-foreground">{chunks}</strong> })}
                    {t('summaryQuality', { quality: summary.quality, problem: summary.problem })}
                  </p>
                </div>
              </>
            );
          }}
        </Example>
      }
    />
  );
}

// 4. Fair value (CALCULATIONS §5, §6.5)
export function FairValueStep(p: StepProps & { n: number }) {
  const t = useTranslations('common');
  const r = p.rules;
  const ex = p.ex;
  return (
    <StepSection
      id="fair-value"
      n={p.n}
      title={t('hiwFairTitle')}
      body={<p>{t('hiwFairBody')}</p>}
      formula={formula(p.formulas, [
        t('hiwFMos'),
        ex && ex.fairValue !== null && ex.marginOfSafety !== null &&
          `= (${plain(ex, ex.fairValue)} − ${plain(ex, ex.price)}) ÷ ${plain(ex, ex.fairValue)} = ${formatSignedRatio(ex.marginOfSafety)}`,
        t('hiwFBuyBelow', {
          f: fixed(r.fairValueFactor, 2),
          on: fixed(r.regimeBonus.riskOn, 2),
          neutral: fixed(r.regimeBonus.neutral, 2),
          off: fixed(r.regimeBonus.riskOff, 2),
          unc: fixed(r.uncertaintyBonus, 2),
        }),
        ex && ex.fairValue !== null && ex.buyBelow !== null &&
          `= ${plain(ex, ex.fairValue)} × (${fixed(r.fairValueFactor, 2)} − ${fixed(ex.marketCaution, 2)} − ${fixed(ex.uncertainty, 2)}) = ${plain(ex, ex.buyBelow)}`,
      ])}
      example={
        <Example p={p}>
          {(e) => (
            <>
              <ExampleRow label={t('hiwFairRate')} value={e.discountRate !== null ? formatRatio(e.discountRate) : DASH} />
              <ExampleRow
                label={t('hiwFairGrowth')}
                value={
                  e.growth !== null && e.terminalGrowth !== null ? (
                    <span className="inline-flex items-center gap-1.5">
                      {formatRatio(e.growth)}
                      <ArrowRight className="size-3.5" aria-label={t('hiwThen')} />
                      {formatRatio(e.terminalGrowth)}
                    </span>
                  ) : DASH
                }
              />
              <ExampleRow
                label={t('hiwFairRange')}
                value={e.fairValue !== null ? `${money(e, e.fairValue)}${e.bear !== null && e.bull !== null ? ` (${money(e, e.bear)} – ${money(e, e.bull)})` : ''}` : DASH}
              />
              <ExampleRow label={t('hiwFairPrice')} value={money(e, e.price)} />
              <ExampleRow
                label={t('hiwFairMos')}
                value={formatSignedRatio(e.marginOfSafety)}
                tone={e.marginOfSafety !== null && e.marginOfSafety < 0 ? 'down' : 'up'}
              />
              <ExampleRow
                label={t('hiwFairBuyBelow')}
                sub={e.marketCaution > 0 ? t('hiwFairCaution', { pct: pct(e.marketCaution) }) : null}
                value={money(e, e.buyBelow)}
              />
            </>
          )}
        </Example>
      }
    />
  );
}

// 5. Your exit plan (CALCULATIONS §6.5a)
export function ExitStep(p: StepProps & { n: number }) {
  const t = useTranslations('common');
  const xp = p.rules.exitPlan;
  const reached = (price: number, level: number) =>
    price >= level ? <Badge variant="buy" className="ml-1.5 rounded-sm font-medium">{t('exitReachedBadge')}</Badge> : null;
  return (
    <StepSection
      id="exit-plan"
      n={p.n}
      title={t('hiwExitTitle')}
      body={<p>{t('hiwExitBody')}</p>}
      formula={formula(p.formulas, [
        t('hiwFExit', { tp2: fixed(1 + xp.secondStepAbove, 2), stop: fixed(1 - p.rules.stopLossPct, 2) }),
        p.ex?.exit && p.ex.fairValue !== null &&
          `= ${plain(p.ex, p.ex.exit.takeProfit1)} · ${plain(p.ex, p.ex.fairValue)} × ${fixed(1 + xp.secondStepAbove, 2)} = ${plain(p.ex, p.ex.exit.takeProfit2)} · ${plain(p.ex, p.ex.price)} × ${fixed(1 - p.rules.stopLossPct, 2)} = ${plain(p.ex, p.ex.exit.stopLoss)}`,
      ])}
      example={
        <Example p={p}>
          {(e) =>
            e.exit ? (
              <>
                <ExampleRow label={t('exitTp1Label', { share: pct(xp.firstShare) })} value={<>{money(e, e.exit.takeProfit1)}{reached(e.price, e.exit.takeProfit1)}</>} />
                <ExampleRow label={t('exitTp2Label', { step: pct(xp.secondStepAbove), share: pct(xp.secondShareOfRest) })} value={<>{money(e, e.exit.takeProfit2)}{reached(e.price, e.exit.takeProfit2)}</>} />
                <ExampleRow label={t('exitRestLabel')} value={t('exitRestValue')} />
                <ExampleRow label={t('exitStopLabel', { pct: pct(p.rules.stopLossPct) })} value={money(e, e.exit.stopLoss)} tone="down" />
              </>
            ) : (
              <p className="py-2.5 text-note text-muted-foreground">{t('hiwGateNoValue')}</p>
            )
          }
        </Example>
      }
    />
  );
}

// 6. Confidence (CALCULATIONS §6.6)
export function ConfidenceStep(p: StepProps & { n: number }) {
  const t = useTranslations('common');
  const c = p.rules.confidence;
  const ex = p.ex;
  return (
    <StepSection
      id="confidence"
      n={p.n}
      title={t('hiwConfTitle')}
      body={<p>{t('hiwConfBody', { avoid: p.rules.lines.avoid, buy: p.rules.lines.buy })}</p>}
      formula={formula(p.formulas, [
        t('hiwFConf', { base: c.base, per: c.perScorePoint, miss: c.missingInputPenalty, warn: c.warningPenalty }),
        ex && `= ${c.base} + ${c.perScorePoint} × ${fixed(ex.distance, 1)} − ${c.missingInputPenalty} × ${ex.missing} − ${c.warningPenalty} × ${ex.warnings} = ${ex.confidence}`,
        t('hiwFConfRange', { floor: c.floor, max: c.max }),
      ])}
      example={
        <Example p={p}>
          {(e) => (
            <>
              <ExampleRow
                label={t('hiwConfDistance')}
                value={`${fixed(Math.max(e.overall, e.nearestLine), 1)} − ${fixed(Math.min(e.overall, e.nearestLine), 1)} = ${fixed(e.distance, 1)}`}
              />
              <ExampleRow label={t('hiwConfMissing')} value={e.missing === 0 ? t('hiwNone') : e.missing} />
              <ExampleRow label={t('hiwConfWarnings')} value={e.warnings === 0 ? t('hiwNone') : e.warnings} />
              <ExampleRow label={t('hiwConfValue')} value={`${e.confidence}%`} />
            </>
          )}
        </Example>
      }
    />
  );
}

// 7. Investor lenses (CALCULATIONS §7; lensVerdict.ts)
export function LensesStep(p: StepProps & { n: number }) {
  const t = useTranslations('common');
  const word = useVerdictWord();
  const l = p.rules.lenses;
  return (
    <StepSection
      id="lenses"
      n={p.n}
      title={t('hiwLensesTitle')}
      body={<p>{t('hiwLensesBody')}</p>}
      formula={formula(p.formulas, [
        t('hiwFLensBuy', { buy: word('BUY'), strong: pct(l.strongFitShare) }),
        t('hiwFLensOther', { avoid: word('AVOID'), weak: pct(l.weakFitShare), wait: word('WAIT') }),
      ])}
      example={
        <Example p={p}>
          {(e) =>
            e.lenses.map((lens) => (
              <ExampleRow
                key={lens.lens}
                label={<span className="font-medium text-foreground">{lensInfo(lens.lens).full}</span>}
                sub={`${t('hiwLensChecks', { passed: lens.passed, total: lens.total })} · ${t('hiwLensBuyBelow', { value: money(e, lens.buyBelow) })}`}
                value={<VerdictBadge recommendation={lens.recommendation} />}
              />
            ))
          }
        </Example>
      }
    />
  );
}

// 8. Your own settings (CALCULATIONS §11, §11.2; defaults until accounts exist)
export function SettingsStep(p: StepProps & { n: number }) {
  const t = useTranslations('common');
  const u = p.rules.userRules;
  const weekly = p.rules.stopBasis === 'weekly';
  return (
    <StepSection
      id="settings"
      n={p.n}
      title={t('hiwSettingsTitle')}
      body={<p>{t('hiwSettingsBody')}</p>}
      formula={formula(p.formulas, [
        t('hiwFSize', { risk: pct(u.riskPerTradePct), stop: pct(u.sizingStopPct), cap: pct(u.maxStockPct) }),
        weekly && t('hiwFSizeNote', { stop: pct(u.sizingStopPct), base: pct(u.stopLossPct), buffer: pct(u.sizingStopPct - u.stopLossPct) }),
      ])}
      example={
        <ExampleCard label={t('hiwDefaultsLabel')}>
          <ExampleRow label={t('hiwSetStop')} value={t('hiwSetStopValue', { pct: pct(u.stopLossPct), basis: p.rules.stopBasis })} />
          <ExampleRow
            label={t('hiwSetTakeProfit')}
            value={t('hiwSetTakeProfitValue', { first: pct(u.takeProfit.firstShare), rest: pct(u.takeProfit.secondShareOfRest), step: pct(u.takeProfit.secondStepAbove) })}
          />
          <ExampleRow label={t('hiwSetTrailing')} value={t('hiwSetTrailingValue', { pct: pct(u.trailingStopPct) })} />
          <ExampleRow label={t('hiwSetRisk')} value={t('hiwSetShareValue', { pct: pct(u.riskPerTradePct) })} />
          <ExampleRow label={t('hiwSetStock')} value={t('hiwSetShareValue', { pct: pct(u.maxStockPct) })} />
          <ExampleRow label={t('hiwSetSector')} value={t('hiwSetShareValue', { pct: pct(u.maxSectorPct) })} />
        </ExampleCard>
      }
    />
  );
}
