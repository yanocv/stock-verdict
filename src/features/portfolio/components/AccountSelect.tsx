'use client';

import { useTranslations } from 'next-intl';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Account } from '@/lib/db/portfolioStore';

const ACCOUNTS: { value: Account; labelKey: string }[] = [
  { value: 'nisa', labelKey: 'pfNisa' },
  { value: 'taxable', labelKey: 'pfTaxable' },
];

/** NISA or taxable account */
export function AccountSelect({ id, value, onChange }: { id: string; value: Account; onChange: (a: Account) => void }) {
  const t = useTranslations('common');
  return (
    <Select value={value} onValueChange={(v) => onChange(v as Account)}>
      <SelectTrigger id={id} className="w-32">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {ACCOUNTS.map((a) => (
          <SelectItem key={a.value} value={a.value}>{t(a.labelKey)}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
