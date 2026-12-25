import type { IndexMarket } from '@/lib/portfolio/vsIndex';

/** Index each market's positions are compared with (fixed names) */
export const INDEX_NAMES: Record<IndexMarket, string> = { JP: 'TOPIX', US: 'S&P 500' };
