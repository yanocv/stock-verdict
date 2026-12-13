'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChoiceGroup } from '@/components/common/ChoiceGroup';
import { FormField } from '@/components/common/FormField';
import type { SimAccount } from '@/lib/portfolio/simulator';
import { cn } from '@/lib/utils';
import { formatSignedPercent } from '@/utils/format';
import { CURRENCY_SIGN, SELL_PRESETS } from '../constants';
import { matchingPreset, num, presetPrice } from '../utils';
import { SuffixInput } from './SuffixInput';

export interface SimForm {
  account: SimAccount;
  currency: 'JPY' | 'USD';
  shares: string;
  buyPrice: string;
  sellPrice: string;
  dividend: string;
  fee: string;
  fxBuy: string;
  fxSell: string;
}

/** The inputs (design simulator-wide, left column, 520 px): account and market, shares, prices, sell-at chips, dividends, fee */
export function SimulatorForm({ form, onChange, ticker }: { form: SimForm; onChange: (patch: Partial<SimForm>) => void; ticker: string }) {
  const t = useTranslations('common');
  const sign = CURRENCY_SIGN[form.currency];
  const buy = num(form.buyPrice);
  const chosen = matchingPreset(buy, num(form.sellPrice), SELL_PRESETS);

  return (
    <Card className="flex flex-col gap-5 p-5 md:p-6">
      <h2 className="text-subheading font-semibold">{ticker ? t('simYourTradeFor', { ticker }) : t('simYourTrade')}</h2>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ChoiceGroup
          label={t('simAccountGroup')}
          value={form.account}
          onChange={(account) => onChange({ account })}
          options={[{ value: 'nisa', label: t('simNisa') }, { value: 'taxable', label: t('simTaxableShort') }]}
          className="grid w-full grid-cols-2"
        />
        <ChoiceGroup
          label={t('simMarketGroup')}
          value={form.currency}
          onChange={(currency) => onChange({ currency })}
          options={[{ value: 'JPY', label: t('simJapanShort') }, { value: 'USD', label: t('simUsShort') }]}
          className="grid w-full grid-cols-2"
        />
      </div>

      <FormField id="sim-shares" label={t('simShares')}>
        <SuffixInput id="sim-shares" value={form.shares} onChange={(shares) => onChange({ shares })} suffix={t('simSharesUnit')} step="1" />
      </FormField>

      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <FormField id="sim-buy" label={t('simBuyLabel')}>
            <SuffixInput id="sim-buy" value={form.buyPrice} onChange={(buyPrice) => onChange({ buyPrice })} suffix={sign} />
          </FormField>
          <FormField id="sim-sell" label={t('simSellLabel')}>
            <SuffixInput id="sim-sell" value={form.sellPrice} onChange={(sellPrice) => onChange({ sellPrice })} suffix={sign} />
          </FormField>
        </div>
        <div role="group" aria-label={t('simSellAt')} className="flex flex-wrap items-center gap-2">
          <span className="text-caption text-muted-foreground">{t('simSellAt')}</span>
          {SELL_PRESETS.map((c) => (
            <Button
              key={c}
              type="button"
              size="sm"
              variant="outline"
              disabled={!(buy > 0)}
              aria-pressed={chosen === c}
              className={cn('tabular-nums', chosen === c && 'border-primary bg-info text-info-foreground')}
              onClick={() => onChange({ sellPrice: String(presetPrice(buy, c)) })}
            >
              {formatSignedPercent(c * 100, 0)}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 items-end gap-3">
        <FormField id="sim-dividend" label={t('simDividendLabel')}>
          <SuffixInput id="sim-dividend" value={form.dividend} onChange={(dividend) => onChange({ dividend })} suffix={sign} />
        </FormField>
        <FormField id="sim-fee" label={t('simFeeLabel')}>
          <SuffixInput id="sim-fee" value={form.fee} onChange={(fee) => onChange({ fee })} suffix={CURRENCY_SIGN.JPY} />
        </FormField>
      </div>

      {form.currency === 'USD' && (
        <div className="grid grid-cols-2 gap-3">
          <FormField id="sim-fx-buy" label={t('simFxBuy')}>
            <SuffixInput id="sim-fx-buy" value={form.fxBuy} onChange={(fxBuy) => onChange({ fxBuy })} suffix={CURRENCY_SIGN.JPY} />
          </FormField>
          <FormField id="sim-fx-sell" label={t('simFxSell')}>
            <SuffixInput id="sim-fx-sell" value={form.fxSell} onChange={(fxSell) => onChange({ fxSell })} suffix={CURRENCY_SIGN.JPY} />
          </FormField>
        </div>
      )}
    </Card>
  );
}
