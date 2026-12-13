'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { simulate, type SimAccount } from '@/lib/portfolio/simulator';
import { DEFAULT_FX, EXAMPLE_TRADE } from '../constants';
import { isComplete, num } from '../utils';
import { SimulatorForm, type SimForm } from './SimulatorForm';
import { SimulatorResult } from './SimulatorResult';

export interface SimulatorDefaults {
  ticker: string;
  currency: 'JPY' | 'USD';
  buyPrice: string;
  sellPrice: string;
  shares: string;
}

const run = (f: SimForm, account: SimAccount) =>
  simulate({
    shares: num(f.shares),
    buyPrice: num(f.buyPrice),
    sellPrice: num(f.sellPrice),
    dividendPerShare: num(f.dividend) || 0,
    feePerTrade: num(f.fee) || 0,
    account,
    currency: f.currency,
    fxBuy: num(f.fxBuy),
    fxSell: num(f.fxSell),
  });

/** Same numbers as the example? Then the result says "Example numbers" */
const isExample = (f: SimForm) => (Object.keys(EXAMPLE_TRADE) as (keyof typeof EXAMPLE_TRADE)[]).every((k) => f[k] === EXAMPLE_TRADE[k]);

/**
 * Simulator (design simulator-wide; CALCULATIONS §11.3): inputs on the left
 * at 520 px, the result on the right from 1,024 px, under it below. The form
 * state lives here because both columns use it; the arithmetic is `simulate`.
 */
export function SimulatorView({ defaults }: { defaults: SimulatorDefaults }) {
  const t = useTranslations('common');
  const [form, setForm] = useState<SimForm>({
    account: 'nisa',
    currency: defaults.currency,
    shares: defaults.shares,
    buyPrice: defaults.buyPrice,
    sellPrice: defaults.sellPrice,
    dividend: '0',
    fee: '0',
    fxBuy: DEFAULT_FX,
    fxSell: DEFAULT_FX,
  });
  const update = (patch: Partial<SimForm>) => setForm((f) => ({ ...f, ...patch }));

  const complete = isComplete(form.shares, form.buyPrice, form.sellPrice);
  const result = complete ? run(form, form.account) : null;
  const other = result ? run(form, form.account === 'nisa' ? 'taxable' : 'nisa') : null;
  const tag = isExample(form) ? t('simExampleTag') : defaults.ticker ? t('simFromCheck', { ticker: defaults.ticker }) : null;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[520px_minmax(0,1fr)] lg:items-start">
      <SimulatorForm form={form} onChange={update} ticker={defaults.ticker} />
      <SimulatorResult
        result={result}
        other={other}
        complete={complete}
        account={form.account}
        currency={form.currency}
        tag={tag}
        onExample={() => update({ ...EXAMPLE_TRADE })}
      />
    </div>
  );
}
