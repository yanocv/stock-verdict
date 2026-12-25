import { useQuery } from '@tanstack/react-query';
import type { StockVerdictResponse } from '@/types';
import { useLangStore } from '@/state/langStore';
import { normalizeTicker } from '@/lib/tickers';
import { StockCheckError, stockErrorKind } from '../utils';

async function fetchStockVerdict(ticker: string, locale: string): Promise<StockVerdictResponse> {
  let res: Response;
  try {
    // The language is part of the URL, so a cached answer is never in another language (CALCULATIONS §1.4)
    res = await fetch(`/api/stock/${encodeURIComponent(ticker)}?lang=${encodeURIComponent(locale)}`);
  } catch {
    // The request never reached us: no connection, or our server is unreachable
    throw new StockCheckError(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'server');
  }

  if (!res.ok) {
    // The route answers with { code }; anything else (an HTML error page, a proxy) has none
    const body: unknown = await res.json().catch(() => null);
    const code = body && typeof body === 'object' && 'code' in body ? body.code : undefined;
    throw new StockCheckError(stockErrorKind(res.status, code));
  }

  return res.json() as Promise<StockVerdictResponse>;
}

/**
 * Custom hook to fetch and cache stock verdict data via TanStack Query.
 * Sends the current language (?lang=) so the AI summary is written in it.
 * Fails with a StockCheckError whose `kind` picks the designed error state.
 *
 * @param ticker - Stock ticker symbol (e.g. "AAPL", "7203")
 * @param enabled - Whether the query should run (default: false until user submits)
 */
export function useStock(ticker: string, enabled: boolean = false) {
  const { locale } = useLangStore();
  return useQuery<StockVerdictResponse, StockCheckError>({
    queryKey: ['stock-verdict', normalizeTicker(ticker), locale],
    queryFn: () => fetchStockVerdict(ticker, locale),
    enabled: enabled && ticker.trim().length > 0,
    staleTime: 5 * 60 * 1000, // 5 minutes
    // An unknown ticker stays unknown; a slow or failed data source gets one more try
    retry: (count, error) => error.kind !== 'notFound' && count < 1,
    refetchOnWindowFocus: false,
  });
}
