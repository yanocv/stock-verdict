import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PortfolioView } from '@/lib/portfolio/portfolioView';
import type { DailyCheckSummary } from '@/lib/portfolio/runDailyCheck';
import type { UserRules } from '@/lib/portfolio/dailyCheck';
import type { Account } from '@/lib/db/portfolioStore';
import { readJson } from '@/utils/apiError';

const KEY = ['portfolio'] as const;

/** GET /api/portfolio: the page data plus the automatic check, when one ran on this load. */
export type PortfolioPayload = PortfolioView & { autoCheck: DailyCheckSummary | null };

/**
 * Calls the portfolio API. Every change goes as JSON (an empty object when
 * there is nothing to send): the API refuses anything else (requestGuard).
 * A refusal throws ApiError with the server's code; the page translates it.
 */
async function send<T>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, method === 'GET'
    ? undefined
    : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) });
  return readJson<T>(res);
}

/** Positions with live prices, levels, rules and alerts (local only; see CALCULATIONS §11). */
export function usePortfolio() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => send<PortfolioPayload>('/api/portfolio', 'GET'),
    staleTime: 60 * 1000,
  });
}

export interface NewPositionInput {
  ticker: string;
  account: Account;
  buyPrice: number;
  shares: number;
  boughtOn: string;
  notes?: string | null;
}

export function usePortfolioActions() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: KEY });
  return {
    addPosition: useMutation({ mutationFn: (p: NewPositionInput) => send<{ id: number }>('/api/portfolio', 'POST', p), onSuccess: refresh }),
    recordSale: useMutation({
      mutationFn: (s: { positionId: number; soldOn: string; shares: number; price: number }) => send('/api/portfolio/sales', 'POST', s),
      onSuccess: refresh,
    }),
    saveRules: useMutation({ mutationFn: (r: UserRules) => send('/api/portfolio/rules', 'PUT', r), onSuccess: refresh }),
    saveCash: useMutation({ mutationFn: (cashJpy: number) => send('/api/portfolio/cash', 'PUT', { cashJpy }), onSuccess: refresh }),
    markRead: useMutation({ mutationFn: (b: { id: number } | { all: true }) => send('/api/portfolio/alerts', 'PATCH', b), onSuccess: refresh }),
    runCheck: useMutation({
      mutationFn: () => send<{ summary: DailyCheckSummary; view: PortfolioView }>('/api/portfolio/check', 'POST'),
      onSuccess: (data) => qc.setQueryData<PortfolioPayload>(KEY, { ...data.view, autoCheck: null }),
    }),
  };
}
