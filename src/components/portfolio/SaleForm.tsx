'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { today } from './format';

interface Props {
  sharesHeld: number;
  defaultPrice: number | null;
  pending: boolean;
  onSave: (sale: { soldOn: string; shares: number; price: number }) => void;
  onCancel: () => void;
}

export function SaleForm({ sharesHeld, defaultPrice, pending, onSave, onCancel }: Props) {
  const t = useTranslations('common');
  const [soldOn, setSoldOn] = useState(today());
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
      <label className="text-xs space-y-1">
        <span>{t('pfSoldOn')}</span>
        <Input type="date" value={soldOn} onChange={(e) => setSoldOn(e.target.value)} className="w-36" />
      </label>
      <label className="text-xs space-y-1">
        <span>{t('pfColShares')} (≤ {sharesHeld})</span>
        <Input type="number" min={1} max={sharesHeld} step={1} value={shares} onChange={(e) => setShares(e.target.value)} className="w-24" />
      </label>
      <label className="text-xs space-y-1">
        <span>{t('pfSalePrice')}</span>
        <Input type="number" min={0} step="any" value={price} onChange={(e) => setPrice(e.target.value)} className="w-28" />
      </label>
      <Button type="submit" size="sm" disabled={!valid || pending}>
        {t('pfSave')}
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
        {t('pfCancel')}
      </Button>
    </form>
  );
}
