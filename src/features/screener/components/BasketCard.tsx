'use client';

import Link from 'next/link';
import { LOCAL_FEATURES } from '@/lib/localFeatures';
import { ROUTES, stockHref } from '@/constants/routes';
import { useTranslations } from 'next-intl';
import { ShoppingBasket } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { ScreenerResult } from '@/lib/screener/screenerRow';
import { formatPercent } from '@/utils/format';

interface Props {
  results: ScreenerResult[];
  /** True once the scan has finished: the basket is final */
  done: boolean;
}

/**
 * The scan's BUYs as the equal-weight basket the TOPIX track record holds
 * (ENGINE_SPEC §10.5 item 1, CALCULATIONS §12). Display only.
 */
export function BasketCard({ results, done }: Props) {
  const t = useTranslations('common');
  const buys = results.filter((r) => !r.error && r.recommendation === 'BUY').sort((a, b) => b.score - a.score);
  const weight = buys.length ? 100 / buys.length : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ShoppingBasket className="w-4 h-4" />
          {t(done ? 'basketTitle' : 'basketTitleSoFar', { n: buys.length })}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {buys.length === 0 ? (
          <p className="text-muted-foreground">{t('basketEmpty')}</p>
        ) : (
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {buys.map((b) => (
              <li key={b.ticker}>
                <Link href={stockHref(b.ticker)} className="font-medium hover:underline">
                  {b.ticker}
                </Link>{' '}
                <span className="text-muted-foreground">{b.name}</span>{' '}
                <span className="text-xs">{formatPercent(weight)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted-foreground">
          {t('basketNote')}
          {LOCAL_FEATURES && (
            <>
              {' '}
              <Link href={ROUTES.TRACK_RECORD} className="underline">
                {t('trackRecordLink')}
              </Link>
            </>
          )}
        </p>
      </CardContent>
    </Card>
  );
}
