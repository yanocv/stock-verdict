import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { SearchSuggestion } from '@/lib/search/suggestions';

async function fetchSuggestions(q: string): Promise<SearchSuggestion[]> {
  const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
  if (!res.ok) {throw new Error('Failed to fetch suggestions');}
  return res.json() as Promise<SearchSuggestion[]>;
}

/**
 * Ticker and company-name suggestions for the search boxes (`useStockSearch`).
 * Disabled for an empty query; the last list stays visible while the next one loads.
 */
export function useSearchSuggestions(query: string) {
  const q = query.trim();
  const result = useQuery({
    queryKey: ['search-suggestions', q],
    queryFn: () => fetchSuggestions(q),
    enabled: q.length > 0,
    staleTime: 5 * 60 * 1000,
    placeholderData: keepPreviousData,
    retry: false,
  });
  return {
    suggestions: q.length > 0 ? (result.data ?? []) : [],
    isFetching: q.length > 0 && result.isFetching,
  };
}
