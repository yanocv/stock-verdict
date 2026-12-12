'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ChoiceGroup } from '@/components/common/ChoiceGroup';
import { FormField } from '@/components/common/FormField';
import { simulate, SIM_TAX, type SimAccount } from '@/lib/portfolio/simulator';
import { cn } from '@/lib/utils';
import { formatMoney, formatSignedPercent, formatSignedRatio, signClass } from '@/utils/format';
import { DEFAULT_FX, SELL_PRESETS } from './constants';

export interface SimulatorDefaults {
  ticker: string;
  currency: 'JPY' | 'USD';
  buyPrice: string;
  sellPrice: string;
  shares: string;
}

const yen = (n: number) => formatMoney(n, 'JPY');
const signedYen = (n: number) => `${n >= 0 ? '+' : '−'}${yen(Math.abs(n))}`;
const num = (s: string) => (s.trim() === '' ? NaN : Number(s));

function NumberField({ id, label, value, onChange, step }: { id: string; label: string; value: string; onChange: (v: string) => void; step?: string }) {
  return (
    <FormField id={id} label={label}>
      <Input id={id} type="number" inputMode="decimal" step={step ?? 'any'} min="0" value={value} onChange={(e) => onChange(e.target.value)} />
    </FormField>
  );
}

/** Simulator (CALCULATIONS §11.3): the user's own numbers in, yen result out; arithmetic in `simulate`. */
export function SimulatorCard({ defaults }: { defaults: SimulatorDefaults }) {
  const t = useTranslations('common');
  const [currency, setCurrency] = useState<'JPY' | 'USD'>(defaults.currency);
  const [account, setAccount] = useState<SimAccount>('nisa');
  const [shares, setShares] = useState(defaults.shares);
  const [buyPrice, setBuyPrice] = useState(defaults.buyPrice);
  const [sellPrice, setSellPrice] = useState(defaults.sellPrice);
  const [dividend, setDividend] = useState('0');
  const [fee, setFee] = useState('0');
  const [fxBuy, setFxBuy] = useState(DEFAULT_FX);
  const [fxSell, setFxSell] = useState(DEFAULT_FX);

  const r = simulate({
    shares: num(shares), buyPrice: num(buyPrice), sellPrice: num(sellPrice), dividendPerShare: num(dividend) || 0,
    feePerTrade: num(fee) || 0, account, currency, fxBuy: num(fxBuy), fxSell: num(fxSell),
  });
  const buy = num(buyPrice);
  const preset = (change: number) => buy > 0 && setSellPrice(String(Math.round(buy * (1 + change) * 100) / 100));

  const rows: [string, string][] = r
    ? [
        [t('simCost'), yen(r.costJpy)],
        [t('simProceeds'), yen(r.proceedsJpy)],
        ...(r.feesJpy > 0 ? [[t('simFees'), `−${yen(r.feesJpy)}`] as [string, string]] : []),
        [t('simGain'), signedYen(r.gainJpy)],
        ...(r.dividendsJpy > 0 ? [[t('simDividends'), `+${yen(r.dividendsJpy)}`] as [string, string]] : []),
        ...(r.usWithholdingJpy > 0 ? [[t('simUsTax'), `−${yen(r.usWithholdingJpy)}`] as [string, string]] : []),
        [t('simJpTax', { rate: account === 'taxable' ? (SIM_TAX.taxable * 100).toFixed(3) : '0' }), `−${yen(r.taxJpy)}`],
      ]
    : [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{defaults.ticker ? t('simTitleFor', { ticker: defaults.ticker }) : t('simTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <div className="flex flex-wrap gap-6">
          <ChoiceGroup
            label={t('simAccountGroup')}
            value={account}
            onChange={setAccount}
            options={[{ value: 'nisa', label: t('simNisa') }, { value: 'taxable', label: t('simTaxable') }]}
          />
          <ChoiceGroup
            label={t('simMarketGroup')}
            value={currency}
            onChange={setCurrency}
            options={[{ value: 'JPY', label: t('simJapan') }, { value: 'USD', label: t('simUs') }]}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <NumberField id="sim-shares" label={t('simShares')} value={shares} onChange={setShares} step="1" />
          <NumberField id="sim-buy" label={t('simBuyPrice', { cur: currency })} value={buyPrice} onChange={setBuyPrice} />
          <NumberField id="sim-sell" label={t('simSellPrice', { cur: currency })} value={sellPrice} onChange={setSellPrice} />
          <NumberField id="sim-dividend" label={t('simDividend', { cur: currency })} value={dividend} onChange={setDividend} />
          <NumberField id="sim-fee" label={t('simFee')} value={fee} onChange={setFee} />
          {currency === 'USD' && (
            <>
              <NumberField id="sim-fx-buy" label={t('simFxBuy')} value={fxBuy} onChange={setFxBuy} />
              <NumberField id="sim-fx-sell" label={t('simFxSell')} value={fxSell} onChange={setFxSell} />
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {t('simTry')}
          {SELL_PRESETS.map((c) => (
            <Button key={c} type="button" size="sm" variant="outline" onClick={() => preset(c)}>
              {formatSignedPercent(c * 100, 0)}
            </Button>
          ))}
        </div>

        {!r ? (
          <p className="text-xs text-muted-foreground">{t('simFill')}</p>
        ) : (
          <div className="flex flex-col gap-1">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 text-muted-foreground"><span>{k}</span><span className="tabular-nums">{v}</span></div>
            ))}
            <div className={cn('flex justify-between gap-4 border-t pt-2 font-semibold', signClass(r.netJpy))}>
              <span>{t('simNet')}</span>
              <span className="tabular-nums">{signedYen(r.netJpy)} ({formatSignedRatio(r.netPct)})</span>
            </div>
            <p className="text-xs text-muted-foreground pt-1">
              {t('simBreakEven', { price: formatMoney(r.breakEvenPrice, currency) })}
            </p>
          </div>
        )}
        <p className="text-xs text-muted-foreground">{t('simNote')}</p>
      </CardContent>
    </Card>
  );
}
