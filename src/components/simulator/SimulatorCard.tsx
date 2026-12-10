'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { simulate, SIM_TAX, type SimAccount } from '@/lib/portfolio/simulator';

export interface SimulatorDefaults {
  ticker: string;
  currency: 'JPY' | 'USD';
  buyPrice: string;
  sellPrice: string;
  shares: string;
}

const yen = (n: number) => `¥${Math.round(n).toLocaleString('en-US')}`;
const signedYen = (n: number) => `${n >= 0 ? '+' : '−'}${yen(Math.abs(n))}`;
const num = (s: string) => (s.trim() === '' ? NaN : Number(s));

function Field({ label, value, onChange, step }: { label: string; value: string; onChange: (v: string) => void; step?: string }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      {label}
      <Input type="number" inputMode="decimal" step={step ?? 'any'} min="0" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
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
  const [fxBuy, setFxBuy] = useState('150');
  const [fxSell, setFxSell] = useState('150');

  const r = simulate({
    shares: num(shares), buyPrice: num(buyPrice), sellPrice: num(sellPrice), dividendPerShare: num(dividend) || 0,
    feePerTrade: num(fee) || 0, account, currency, fxBuy: num(fxBuy), fxSell: num(fxSell),
  });
  const buy = num(buyPrice);
  const preset = (change: number) => buy > 0 && setSellPrice(String(Math.round(buy * (1 + change) * 100) / 100));
  const toggle = (active: boolean) => `px-3 py-1 rounded-full border text-xs transition-colors ${active ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'}`;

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
        <div className="flex flex-wrap gap-2">
          <button type="button" className={toggle(account === 'nisa')} onClick={() => setAccount('nisa')}>{t('simNisa')}</button>
          <button type="button" className={toggle(account === 'taxable')} onClick={() => setAccount('taxable')}>{t('simTaxable')}</button>
          <span className="w-4" />
          <button type="button" className={toggle(currency === 'JPY')} onClick={() => setCurrency('JPY')}>{t('simJapan')}</button>
          <button type="button" className={toggle(currency === 'USD')} onClick={() => setCurrency('USD')}>{t('simUs')}</button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Field label={t('simShares')} value={shares} onChange={setShares} step="1" />
          <Field label={t('simBuyPrice', { cur: currency })} value={buyPrice} onChange={setBuyPrice} />
          <Field label={t('simSellPrice', { cur: currency })} value={sellPrice} onChange={setSellPrice} />
          <Field label={t('simDividend', { cur: currency })} value={dividend} onChange={setDividend} />
          <Field label={t('simFee')} value={fee} onChange={setFee} />
          {currency === 'USD' && (
            <>
              <Field label={t('simFxBuy')} value={fxBuy} onChange={setFxBuy} />
              <Field label={t('simFxSell')} value={fxSell} onChange={setFxSell} />
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {t('simTry')}
          {[-0.15, -0.1, 0.1, 0.25, 0.5].map((c) => (
            <button key={c} type="button" className={toggle(false)} onClick={() => preset(c)}>
              {c > 0 ? '+' : '−'}{Math.abs(c * 100)}%
            </button>
          ))}
        </div>

        {!r ? (
          <p className="text-xs text-muted-foreground">{t('simFill')}</p>
        ) : (
          <div className="flex flex-col gap-1">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 text-muted-foreground"><span>{k}</span><span className="tabular-nums">{v}</span></div>
            ))}
            <div className={`flex justify-between gap-4 border-t pt-2 font-semibold ${r.netJpy >= 0 ? 'text-green-600' : 'text-red-500'}`}>
              <span>{t('simNet')}</span>
              <span className="tabular-nums">{signedYen(r.netJpy)} ({r.netPct >= 0 ? '+' : ''}{(r.netPct * 100).toFixed(1)}%)</span>
            </div>
            <p className="text-xs text-muted-foreground pt-1">
              {t('simBreakEven', { price: currency === 'JPY' ? yen(r.breakEvenPrice) : `$${r.breakEvenPrice.toFixed(2)}` })}
            </p>
          </div>
        )}
        <p className="text-xs text-muted-foreground">{t('simNote')}</p>
      </CardContent>
    </Card>
  );
}
