'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/common/FormField';
import { todayIso } from '@/utils/format';

interface Props {
  sharesHeld: number;
  defaultPrice: number | null;
  pending: boolean;
  onSave: (sale: { soldOn: string; shares: number; price: number }) => void;
  onCancel: () => void;
}

export function SaleForm({ sharesHeld, defaultPrice, pending, onSave, onCancel }: Props) {
  const t = useTranslations('common');
  // One form per table row, so the ids must be unique
  const id = useId();
  const [soldOn, setSoldOn] = useState(todayIso());
  const [shares, setShares] = useState(String(sharesHeld));
  const [price, setPrice] = useState(defaultPrice === null ? '' : String(defaultPrice));
  const n = Number(shares);
  const p = Number(price);
  const valid = Number.isInteger(n) && n > 0 && n <= sharesHeld && p > 0;

  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) {onSave({ soldOn, shares: n, price: p });}
      }}
    >
      <FormField id={`${id}-date`} label={t('pfSoldOn')}>
        <Input id={`${id}-date`} type="date" value={soldOn} onChange={(e) => setSoldOn(e.target.value)} className="w-36" />
      </FormField>
      <FormField id={`${id}-shares`} label={t('pfSharesUpTo', { max: sharesHeld })}>
        <Input id={`${id}-shares`} type="number" min={1} max={sharesHeld} step={1} value={shares} onChange={(e) => setShares(e.target.value)} className="w-24" />
      </FormField>
      <FormField id={`${id}-price`} label={t('pfSalePrice')}>
        <Input id={`${id}-price`} type="number" min={0} step="any" value={price} onChange={(e) => setPrice(e.target.value)} className="w-28" />
      </FormField>
      <Button type="submit" size="sm" disabled={!valid || pending}>
        {t('pfSave')}
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
        {t('pfCancel')}
      </Button>
    </form>
  );
}
