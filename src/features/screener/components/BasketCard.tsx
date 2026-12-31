'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { displayTicker } from '@/utils/search';
import { ROUTES, stockHref } from '@/constants/routes';
import { LOCAL_FEATURES } from '@/lib/localFeatures';
import type { ScreenerResult } from '@/lib/screener/screenerRow';
import { companyName } from '@/utils/companyName';
import { formatPercent } from '@/utils/format';

/**
 * The scan's BUYs as the equal-weight basket the TOPIX track record holds
 * (ENGINE_SPEC §10.5 item 1, CALCULATIONS §12). Display only. The track
 * record link shows only where that page exists (not on the live site).
 */
export function BasketCard({ results, done }: { results: ScreenerResult[]; done: boolean }) {
  const t = useTranslations('common');
  const locale = useLocale();
  const buys = results.filter((r) => !r.error && r.recommendation === 'BUY').sort((a, b) => b.score - a.score);
  const weight = buys.length ? 100 / buys.length : 0;

  return (
    <Card className="flex flex-col gap-3 p-5">
      <h2 className="text-subheading font-semibold">{t(done ? 'basketTitle' : 'basketTitleSoFar')}</h2>
      <p className="text-[28px] font-bold leading-9">{t('basketCount', { n: buys.length })}</p>
      {buys.length > 0 && (
        <ul className="flex flex-col gap-1.5 text-note">
          {buys.map((b) => (
            <li key={b.ticker} className="flex items-baseline justify-between gap-3">
              <Link href={stockHref(b.ticker)} className="min-w-0 truncate font-semibold text-link hover:underline">
                {companyName(b.ticker, b.name, locale)} <span className="font-normal text-subtle-foreground">{displayTicker(b.ticker)}</span>
              </Link>
              <span className="tabular-nums text-muted-foreground">{formatPercent(weight)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-note text-muted-foreground">{t('basketNote')}</p>
      {LOCAL_FEATURES && (
        <Button asChild variant="link" size="sm" className="self-start">
          <Link href={ROUTES.TRACK_RECORD}>
            {t('basketTrackLink')}
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      )}
    </Card>
  );
}
