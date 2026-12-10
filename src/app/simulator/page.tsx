'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { SimulatorCard, type SimulatorDefaults } from '@/components/simulator/SimulatorCard';

/** Prefill from the verdict card's link: ?ticker=8253.T&currency=JPY&buy=4819&sell=5600&shares=100 */
function Simulator() {
  const params = useSearchParams();
  const defaults: SimulatorDefaults = {
    ticker: params.get('ticker') ?? '',
    currency: params.get('currency') === 'USD' ? 'USD' : 'JPY',
    buyPrice: params.get('buy') ?? '',
    sellPrice: params.get('sell') ?? '',
    shares: params.get('shares') ?? '100',
  };
  return <SimulatorCard key={params.toString()} defaults={defaults} />;
}

/** Simulator (ENGINE_SPEC 5q, CALCULATIONS §11.3): no server data; the arithmetic runs in the browser from `src/lib`. */
export default function SimulatorPage() {
  const t = useTranslations('common');
  return (
    <div className="min-h-screen flex flex-col items-center p-6 sm:p-8 gap-6 font-[family-name:var(--font-geist-sans)]">
      <header className="flex flex-col items-center gap-2 text-center w-full max-w-2xl pt-8">
        <h1 className="text-3xl font-bold tracking-tight">{t('simPageTitle')}</h1>
        <p className="text-muted-foreground text-sm max-w-xl">{t('simSubtitle')}</p>
        <Link href="/" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          {t('pfBack')}
        </Link>
      </header>
      <div className="w-full max-w-2xl">
        <Suspense>
          <Simulator />
        </Suspense>
      </div>
    </div>
  );
}
