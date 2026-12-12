import type { MarketIndex } from '@/app/api/market/route';

/** Index level or exchange rate: FX to 2–4 decimals, indices over 1,000 without decimals */
export function formatIndexPrice(price: number, symbol: string): string {
  if (symbol.includes('=X')) {
    return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  }
  const decimals = price > 1000 ? 0 : 2;
  return price.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export type Direction = 'up' | 'down' | 'flat';

export function directionOf(changePct: number): Direction {
  if (changePct > 0) {
    return 'up';
  }
  return changePct < 0 ? 'down' : 'flat';
}

export function byRegion(indices: MarketIndex[], region: MarketIndex['region']): MarketIndex[] {
  return indices.filter((i) => i.region === region);
}
