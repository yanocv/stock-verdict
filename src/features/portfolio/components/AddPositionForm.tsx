'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { NewPositionInput } from '@/features/portfolio/hooks/usePortfolio';
import type { Account } from '@/lib/db/portfolioStore';
import { today } from './format';

interface Props {
  pending: boolean;
  error: string | null;
  onAdd: (p: NewPositionInput) => void;
}

export function AddPositionForm({ pending, error, onAdd }: Props) {
  const t = useTranslations('common');
  const [ticker, setTicker] = useState('');
  const [account, setAccount] = useState<Account>('nisa');
  const [buyPrice, setBuyPrice] = useState('');
  const [shares, setShares] = useState('100');
  const [boughtOn, setBoughtOn] = useState(today());
  const [notes, setNotes] = useState('');
  const price = Number(buyPrice);
  const n = Number(shares);
  const valid = ticker.trim().length > 0 && price > 0 && Number.isInteger(n) && n > 0 && /^\d{4}-\d{2}-\d{2}$/.test(boughtOn);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t('pfAddTitle')}</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!valid) {return;}
            onAdd({ ticker: ticker.trim(), account, buyPrice: price, shares: n, boughtOn, notes: notes.trim() || null });
            setTicker('');
            setBuyPrice('');
            setNotes('');
          }}
        >
          <label className="text-xs space-y-1">
            <span>{t('pfTicker')}</span>
            <Input value={ticker} onChange={(e) => setTicker(e.target.value)} placeholder="7203 / AAPL" className="w-28" />
          </label>
          <label className="text-xs space-y-1">
            <span>{t('pfColAccount')}</span>
            <select
              value={account}
              onChange={(e) => setAccount(e.target.value as Account)}
              className="flex h-9 rounded-md border border-input bg-transparent px-2 text-sm"
            >
              <option value="nisa">{t('pfNisa')}</option>
              <option value="taxable">{t('pfTaxable')}</option>
            </select>
          </label>
          <label className="text-xs space-y-1">
            <span>{t('pfColBuy')}</span>
            <Input type="number" min={0} step="any" value={buyPrice} onChange={(e) => setBuyPrice(e.target.value)} className="w-28" />
          </label>
          <label className="text-xs space-y-1">
            <span>{t('pfColShares')}</span>
            <Input type="number" min={1} step={1} value={shares} onChange={(e) => setShares(e.target.value)} className="w-24" />
          </label>
          <label className="text-xs space-y-1">
            <span>{t('pfBoughtOn')}</span>
            <Input type="date" value={boughtOn} onChange={(e) => setBoughtOn(e.target.value)} className="w-36" />
          </label>
          <label className="text-xs space-y-1 grow">
            <span>{t('pfNotes')}</span>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
          </label>
          <Button type="submit" disabled={!valid || pending}>
            {t('pfAdd')}
          </Button>
        </form>
        {error && <p className="text-sm text-red-500 mt-2">{error}</p>}
      </CardContent>
    </Card>
  );
}
