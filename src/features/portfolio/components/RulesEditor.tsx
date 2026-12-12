'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { UserRules } from '@/lib/portfolio/dailyCheck';

interface Props {
  rules: UserRules;
  pending: boolean;
  onSave: (rules: UserRules) => void;
}

const toPct = (v: number) => String(Math.round(v * 1000) / 10);

/** The user's exit rules, edited in percent. Re-mount (key) to reset after saving. */
export function RulesEditor({ rules, pending, onSave }: Props) {
  const t = useTranslations('common');
  const [form, setForm] = useState({
    stopLossPct: toPct(rules.stopLossPct),
    trailingStopPct: toPct(rules.trailingStopPct),
    firstShare: toPct(rules.takeProfit.firstShare),
    secondStepAbove: toPct(rules.takeProfit.secondStepAbove),
    secondShareOfRest: toPct(rules.takeProfit.secondShareOfRest),
    riskPerTradePct: toPct(rules.riskPerTradePct),
    maxStockPct: toPct(rules.maxStockPct),
    maxSectorPct: toPct(rules.maxSectorPct),
  });
  const num = (k: keyof typeof form) => Number(form[k]) / 100;
  const inRange = (v: number, min: number) => Number.isFinite(v) && v >= min && v < 1;
  const valid =
    inRange(num('stopLossPct'), 0.001) && inRange(num('trailingStopPct'), 0.001) && inRange(num('firstShare'), 0.001) &&
    inRange(num('secondStepAbove'), 0) && inRange(num('secondShareOfRest'), 0.001) && inRange(num('riskPerTradePct'), 0.001) &&
    num('maxStockPct') > 0 && num('maxStockPct') <= 1 && num('maxSectorPct') > 0 && num('maxSectorPct') <= 1;

  const field = (k: keyof typeof form, label: string) => (
    <label className="text-xs space-y-1">
      <span>{label}</span>
      <Input type="number" min={0} max={100} step="any" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="w-24" />
    </label>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t('pfRules')}</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!valid) {return;}
            onSave({
              stopLossPct: num('stopLossPct'),
              trailingStopPct: num('trailingStopPct'),
              takeProfit: { firstShare: num('firstShare'), secondStepAbove: num('secondStepAbove'), secondShareOfRest: num('secondShareOfRest') },
              riskPerTradePct: num('riskPerTradePct'),
              maxStockPct: num('maxStockPct'),
              maxSectorPct: num('maxSectorPct'),
            });
          }}
        >
          {field('stopLossPct', t('pfRuleStopLoss'))}
          {field('firstShare', t('pfRuleTp1Share'))}
          {field('secondStepAbove', t('pfRuleTp2Above'))}
          {field('secondShareOfRest', t('pfRuleTp2Share'))}
          {field('trailingStopPct', t('pfRuleTrailing'))}
          {field('riskPerTradePct', t('pfRuleRiskPerTrade'))}
          {field('maxStockPct', t('pfRuleMaxStock'))}
          {field('maxSectorPct', t('pfRuleMaxSector'))}
          <Button type="submit" disabled={!valid || pending}>
            {t('pfSave')}
          </Button>
        </form>
        <p className="text-xs text-muted-foreground mt-3">{t('pfRulesNote')}</p>
      </CardContent>
    </Card>
  );
}
