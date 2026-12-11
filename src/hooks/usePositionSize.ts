import { useQuery } from '@tanstack/react-query';
import type { PositionSize } from '@/lib/portfolio/positionSize';
import { LOCAL_FEATURES } from '@/lib/localFeatures';

/**
 * "Your size" for a stock from the user's portfolio (5c step 2). Null when the
 * portfolio isn't available (production: the API is local only) or not enabled.
 */
export function usePositionSize(stock: { ticker: string; price: number; currency: string; falling: boolean } | null) {
  return useQuery({
    queryKey: ['position-size', stock?.ticker, stock?.price, stock?.currency, stock?.falling],
    enabled: LOCAL_FEATURES && stock !== null && stock.price > 0,
    staleTime: 5 * 60 * 1000,
    retry: false,
    queryFn: async (): Promise<PositionSize | null> => {
      const params = new URLSearchParams({
        ticker: stock!.ticker, price: String(stock!.price), currency: stock!.currency, falling: stock!.falling ? '1' : '0',
      });
      const res = await fetch(`/api/portfolio/size?${params}`);
      return res.ok ? ((await res.json()) as PositionSize) : null;
    },
  });
}
