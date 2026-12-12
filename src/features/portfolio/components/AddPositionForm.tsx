'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/common/FormField';
import { ErrorText } from '@/components/common/StatusMessage';
import type { NewPositionInput } from '@/features/portfolio/hooks/usePortfolio';
import type { Account } from '@/lib/db/portfolioStore';
import { todayIso } from '@/utils/format';
import { AccountSelect } from './AccountSelect';

interface Props {
  pending: boolean;
  error: string | null;
  onAdd: (p: NewPositionInput) => void;
}

const TICKER_EXAMPLE = '7203 / AAPL';

export function AddPositionForm({ pending, error, onAdd }: Props) {
  const t = useTranslations('common');
  const [ticker, setTicker] = useState('');
  const [account, setAccount] = useState<Account>('nisa');
  const [buyPrice, setBuyPrice] = useState('');
  const [shares, setShares] = useState('100');
  const [boughtOn, setBoughtOn] = useState(todayIso());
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
          <FormField id="add-ticker" label={t('pfTicker')}>
            <Input id="add-ticker" value={ticker} onChange={(e) => setTicker(e.target.value)} placeholder={TICKER_EXAMPLE} className="w-28" />
          </FormField>
          <FormField id="add-account" label={t('pfColAccount')}>
            <AccountSelect id="add-account" value={account} onChange={setAccount} />
          </FormField>
          <FormField id="add-price" label={t('pfColBuy')}>
            <Input id="add-price" type="number" min={0} step="any" value={buyPrice} onChange={(e) => setBuyPrice(e.target.value)} className="w-28" />
          </FormField>
          <FormField id="add-shares" label={t('pfColShares')}>
            <Input id="add-shares" type="number" min={1} step={1} value={shares} onChange={(e) => setShares(e.target.value)} className="w-24" />
          </FormField>
          <FormField id="add-date" label={t('pfBoughtOn')}>
            <Input id="add-date" type="date" value={boughtOn} onChange={(e) => setBoughtOn(e.target.value)} className="w-36" />
          </FormField>
          <FormField id="add-notes" label={t('pfNotes')} className="grow">
            <Input id="add-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
          </FormField>
          <Button type="submit" disabled={!valid || pending}>
            {t('pfAdd')}
          </Button>
        </form>
        {error && <div className="mt-2"><ErrorText>{error}</ErrorText></div>}
      </CardContent>
    </Card>
  );
}
