'use client';

import { useSearchParams } from 'next/navigation';
import { SimulatorCard, type SimulatorDefaults } from './SimulatorCard';

/**
 * Prefill from the verdict card's link: ?ticker=8253.T&currency=JPY&buy=4819&sell=5600&shares=100.
 * Needs a Suspense boundary above it (useSearchParams).
 */
export function SimulatorFromUrl() {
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
