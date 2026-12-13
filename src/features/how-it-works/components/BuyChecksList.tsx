'use client';

import { useTranslations } from 'next-intl';
import type { BuyCheckFacts, GateKey, GateResult } from '@/lib/explain/buyChecks';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';
import { formatMoney } from '@/utils/format';
import { fixed } from '../utils';
import { CheckRow } from './StepParts';

const P = DEFAULT_ENGINE_PARAMS;

/**
 * The seven BUY checks (CALCULATIONS §6.4) with this stock's pass or fail
 * and the number each one looked at. Rows of a <dl>: put it inside one.
 * Used on How it works and in the stock check's How it works tab.
 */
export function BuyChecksList({ facts: f, gates, currency }: { facts: BuyCheckFacts; gates: GateResult[]; currency: string }) {
  const t = useTranslations('common');
  const money = (v: number | null) => formatMoney(v, currency);
  const label: Record<GateKey, string> = {
    quality: t('hiwGateQuality', { min: fixed(P.verdict.gates.qualityMin, 1) }),
    valuation: t('hiwGateValuation', { min: P.verdict.gates.valueBuyMin }),
    fairValue: t('hiwGateFairValue'),
    rewardToRisk: t('hiwGateRewardToRisk', { n: P.verdict.minRewardToRisk }),
    buyBelow: t('hiwGateBuyBelow'),
    dataWarnings: t('hiwGateDataWarnings'),
    durability: t('hiwGateDurability', { n: P.durability.maxLossYears }),
  };
  const detail: Record<GateKey, string> = {
    quality: fixed(f.quality, 1),
    valuation: fixed(f.valuationScore, 1),
    fairValue: f.fairValue !== null ? money(f.fairValue) : t('hiwGateNoValue'),
    rewardToRisk: f.rewardToRisk !== null ? t('hiwGateRatio', { value: fixed(f.rewardToRisk, 1) }) : t('hiwGateNoValue'),
    buyBelow: f.buyBelow !== null ? `${money(f.price)} ${f.price <= f.buyBelow ? '≤' : '>'} ${money(f.buyBelow)}` : t('hiwGateNoValue'),
    dataWarnings: f.warnings === 0 ? t('hiwNone') : t('hiwGateWarnings', { n: f.warnings }),
    durability: f.lossYears !== null && f.judgedYears !== null ? t('hiwGateLossYears', { loss: f.lossYears, years: f.judgedYears }) : t('hiwGateNotJudged'),
  };
  return (
    <>
      {gates.map((g) => (
        <CheckRow key={g.key} passed={g.passed} label={label[g.key]} detail={detail[g.key]} />
      ))}
    </>
  );
}
