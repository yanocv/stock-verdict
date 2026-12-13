'use client';

import { useSearchParams } from 'next/navigation';
import { DEFAULT_SHARES } from '../constants';
import { SimulatorView, type SimulatorDefaults } from './SimulatorView';

/**
 * Prefill from the verdict card's "Simulate this trade" link:
 * ?ticker=8253.T&currency=JPY&buy=4819&sell=5600&shares=100.
 * Needs a Suspense boundary above it (useSearchParams).
 */
export function SimulatorFromUrl() {
  const params = useSearchParams();
  const defaults: SimulatorDefaults = {
    ticker: params.get('ticker') ?? '',
    currency: params.get('currency') === 'USD' ? 'USD' : 'JPY',
    buyPrice: params.get('buy') ?? '',
    sellPrice: params.get('sell') ?? '',
    shares: params.get('shares') ?? DEFAULT_SHARES,
  };
  return <SimulatorView key={params.toString()} defaults={defaults} />;
}
