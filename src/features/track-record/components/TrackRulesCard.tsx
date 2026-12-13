'use client';

import { Info, ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Card } from '@/components/ui/card';
import { TRACK_RULES } from '@/lib/track/evaluate';
import { TRACK_RULES_HISTORY } from '@/lib/track/rulesHistory';
import { BENCHMARK_NAME } from '../constants';

const pct = (share: number) => String(Math.round(share * 10000) / 100);

/** "The fixed rules": the track record's own constants as a short list (CALCULATIONS §12) */
export function TrackRulesCard() {
  const t = useTranslations('common');
  const rows: [string, string][] = [
    [t('trRuleBuy'), t('trRuleBuyValue')],
    [t('trRuleStop'), t('trRuleStopValue', { pct: pct(TRACK_RULES.stopPct), basis: TRACK_RULES.stopBasis })],
    [t('trRuleCost'), t('trRuleCostValue', { pct: pct(TRACK_RULES.costPerSide) })],
    [t('trRuleCompare'), t('trRuleCompareValue', { index: BENCHMARK_NAME, etf: TRACK_RULES.benchmark, holds: TRACK_RULES.holdMonths.join(' / ') })],
    [t('trRuleVerdict'), t('trRuleVerdictValue', { cohorts: TRACK_RULES.minCompleteCohorts, buys: TRACK_RULES.minBuys })],
  ];
  return (
    <Card className="flex flex-col gap-3 p-5">
      <h2 className="flex items-center gap-2 text-subheading font-semibold">
        <ShieldCheck className="size-4" aria-hidden />
        {t('trRulesTitle')}
      </h2>
      <dl className="flex flex-col">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[88px_minmax(0,1fr)] gap-3 border-b py-2.5 text-note">
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-caption text-subtle-foreground">
        {t('trRulesDates', { fixed: TRACK_RULES_HISTORY.fixedOn, stop: TRACK_RULES_HISTORY.stopChangedOn })}
      </p>
    </Card>
  );
}

/** "Why a track record" */
export function TrackWhyCard() {
  const t = useTranslations('common');
  return (
    <Card className="flex flex-col gap-2 p-5">
      <h2 className="flex items-center gap-2 text-subheading font-semibold">
        <Info className="size-4" aria-hidden />
        {t('trWhyTitle')}
      </h2>
      <p className="text-note text-muted-foreground">{t('trWhyBody')}</p>
    </Card>
  );
}
