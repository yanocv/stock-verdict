'use client';

import type { ReactNode } from 'react';
import { Calculator, Info } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/common/EmptyState';
import { SIM_TAX, type SimAccount, type SimResult } from '@/lib/portfolio/simulator';
import { cn } from '@/lib/utils';
import { formatMoney, formatSignedRatio } from '@/utils/format';
import { barParts, breakdown, signedYen, type BarPart } from '../utils';

const yen = (n: number) => formatMoney(n, 'JPY');
const signed = (n: number) => signedYen(n, yen);

/** Bar colours: gains green, dividends a lighter green, costs red and grey (design simulator-wide) */
const BAR_CLASS: Record<BarPart, string> = {
  priceGain: 'bg-up',
  priceLoss: 'bg-down',
  dividends: 'bg-up/45',
  fees: 'bg-border-strong',
  usTax: 'bg-down/30',
  tax: 'bg-down/50',
};
const BAR_LABEL: Record<BarPart, string> = {
  priceGain: 'simPriceGain',
  priceLoss: 'simPriceLoss',
  dividends: 'simDividends',
  fees: 'simFeesShort',
  usTax: 'simUsTaxShort',
  tax: 'simTaxShort',
};

function Row({ label, value, tone }: { label: string; value: string; tone?: 'up' | 'down' }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b py-3 text-body">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn('font-semibold tabular-nums', tone === 'up' && 'text-up', tone === 'down' && 'text-down')}>{value}</dd>
    </div>
  );
}

const toneOf = (n: number) => (Math.round(n) > 0 ? 'up' : Math.round(n) < 0 ? 'down' : undefined);

/**
 * The result (design simulator-wide, right column): what you keep in large
 * type, the bar and the breakdown, the NISA / taxable comparison and the tax
 * note. Empty until the shares and both prices are typed in; an error when
 * they are but `simulate` can't use them.
 */
export function SimulatorResult({ result, other, complete, account, currency, tag, onExample }: {
  result: SimResult | null;
  /** The same trade in the other account (NISA ↔ taxable) */
  other: SimResult | null;
  complete: boolean;
  account: SimAccount;
  currency: 'JPY' | 'USD';
  /** "Example numbers" or "From the 7203.T check" */
  tag: string | null;
  onExample: () => void;
}) {
  const t = useTranslations('common');
  const locale = useLocale();
  /** A tax rate as a percent in the reader's language: 20.315 / 20,315 */
  const ratePct = (r: number) => (r * 100).toLocaleString(locale, { maximumFractionDigits: 3 });
  const b = result ? breakdown(result) : null;
  const strong = (chunks: ReactNode) => <strong className="font-semibold">{chunks}</strong>;
  /** Keeps an amount on one line (+¥56,000 never breaks after the sign) */
  const nb = (chunks: ReactNode) => <span className="whitespace-nowrap">{chunks}</span>;
  const taxRate = ratePct(SIM_TAX.taxable);

  let body: ReactNode;
  if (!complete) {
    body = (
      <Card>
        <EmptyState
          icon={Calculator}
          title={t('simEmptyTitle')}
          body={t('simEmptyBody')}
          action={<Button type="button" variant="outline" size="sm" onClick={onExample}>{t('simExampleButton')}</Button>}
          className="py-16"
        />
      </Card>
    );
  } else if (!result || !b) {
    body = (
      <Alert variant="error" title={t('simErrorTitle')}>
        {t('simErrorBody')}
      </Alert>
    );
  } else {
    const parts = barParts(b);
    const diff = other ? Math.round(other.netJpy) - Math.round(result.netJpy) : 0;
    const left: [string, number, boolean][] = [
      [t(b.priceGain >= 0 ? 'simPriceGain' : 'simPriceLoss'), b.priceGain, true],
      [t('simDividends'), b.dividends, true],
      [t('simFeesShort'), -b.fees, true],
    ];
    const right: [string, number, boolean][] = [
      ...(b.usTax > 0 ? [[t('simUsTaxRate', { rate: ratePct(SIM_TAX.usWithholding) }), -b.usTax, true] as [string, number, boolean]] : []),
      [t('simTaxRate', { rate: account === 'taxable' ? taxRate : '0' }), -b.tax, true],
      [t('simKeep'), b.net, true],
    ];
    body = (
      <>
        <Card className="flex flex-col gap-5 p-5 md:p-7">
          <div className="flex flex-col-reverse items-start gap-2 sm:flex-row sm:justify-between sm:gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-note text-muted-foreground">{t('simKeepLabel')}</p>
              <p className={cn('whitespace-nowrap text-[40px] font-bold leading-[48px] tracking-[-0.02em] tabular-nums md:text-[48px] md:leading-[56px]', toneOf(b.net) === 'down' ? 'text-down' : 'text-up')}>
                {signed(b.net)}
              </p>
              <p className="text-note text-muted-foreground">
                {t('simKeepSub', { pct: formatSignedRatio(result.netPct), invested: yen(Math.round(result.costJpy)), account })}
              </p>
            </div>
            {tag && <span className="shrink-0 rounded-sm border bg-background px-2 py-0.5 text-caption font-semibold text-muted-foreground">{tag}</span>}
          </div>

          {parts.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted" role="img" aria-label={t('simBarLabel')}>
                {parts.map((p) => (
                  <span key={p.part} className={BAR_CLASS[p.part]} style={{ width: `${p.share * 100}%` }} />
                ))}
              </div>
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted-foreground">
                {parts.map((p) => (
                  <li key={p.part} className="flex items-center gap-1.5">
                    <span className={cn('size-2 rounded-[2px]', BAR_CLASS[p.part])} aria-hidden />
                    {t(BAR_LABEL[p.part])}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 gap-x-10 xl:grid-cols-2">
            <dl>
              {left.map(([label, value]) => (
                <Row key={label} label={label} value={signed(value)} tone={toneOf(value)} />
              ))}
            </dl>
            <dl>
              {right.map(([label, value]) => (
                <Row key={label} label={label} value={signed(value)} tone={toneOf(value)} />
              ))}
              <Row label={t('simBreakEvenLabel')} value={formatMoney(result.breakEvenPrice, currency)} />
            </dl>
          </div>
        </Card>

        {other && (
          <Alert variant="success">
            {diff === 0
              ? t.rich('simCompareSame', { account, b: strong })
              : t.rich('simCompare', { account, amount: signed(other.netJpy), diff: yen(Math.abs(diff)), more: diff > 0 ? 'more' : 'less', rate: taxRate, b: strong, nb })}
          </Alert>
        )}
      </>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {body}
      <p className="flex items-start gap-1.5 px-1 text-caption text-subtle-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        {t('simTaxNote', { rate: taxRate, us: ratePct(SIM_TAX.usWithholding) })}
      </p>
    </div>
  );
}

