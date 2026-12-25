import type { CompanyResearch } from '@/lib/research/types';
import { num, type Db } from './client';

/** What a paid API call was for: AI research (ENGINE_SPEC §11) or the AI summary (CALCULATIONS §7.5) */
export type UsagePurpose = 'research' | 'narrative';

/** One paid API call, for the budget guard and the cost history. */
export interface UsageRecord {
  purpose: UsagePurpose;
  ticker: string | null;
  model: string | null;
  inputTokens: number;
  outputTokens: number;
  webSearches: number;
  costUsd: number;
  ok: boolean;
}

/** Saved AI research per stock and the record of paid API calls. */
export interface ResearchStore {
  /** Most recent research for a ticker, or null. */
  latest(ticker: string): Promise<CompanyResearch | null>;
  save(research: CompanyResearch): Promise<void>;
  /** Writes one usage row and returns its id */
  recordUsage(usage: UsageRecord): Promise<number>;
  /** Replaces a row written before the call (at its estimate) with the real usage */
  settleUsage(id: number, usage: Omit<UsageRecord, 'purpose' | 'ticker'>): Promise<void>;
  /** Total recorded API spend (USD) since an ISO time, for one purpose (each has its own budget). */
  spentUsd(sinceIso: string, purpose: UsagePurpose): Promise<number>;
  /** Number of recorded API calls since an ISO time, for one purpose. */
  callsSince(sinceIso: string, purpose: UsagePurpose): Promise<number>;
}

export function createResearchStore(db: Db, now: () => Date = () => new Date()): ResearchStore {
  return {
    async latest(ticker) {
      const rows = await db.query<{ research_json: string }>(
        'SELECT research_json FROM company_research WHERE ticker = $1 ORDER BY researched_at DESC, id DESC LIMIT 1',
        [ticker]
      );
      return rows[0] ? (JSON.parse(rows[0].research_json) as CompanyResearch) : null;
    },
    async save(r) {
      await db.query(
        'INSERT INTO company_research (ticker, researched_at, model, research_json, cost_usd) VALUES ($1, $2, $3, $4, $5)',
        [r.ticker, r.researchedAt, r.model, JSON.stringify(r), r.costUsd]
      );
    },
    async recordUsage(u) {
      const rows = await db.query<{ id: unknown }>(
        `INSERT INTO api_usage (at, purpose, ticker, model, input_tokens, output_tokens, web_searches, cost_usd, ok)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
        [now().toISOString(), u.purpose, u.ticker, u.model, u.inputTokens, u.outputTokens, u.webSearches, u.costUsd, u.ok ? 1 : 0]
      );
      return num(rows[0]?.id ?? 0);
    },
    async settleUsage(id, u) {
      await db.query(
        `UPDATE api_usage SET model = $2, input_tokens = $3, output_tokens = $4, web_searches = $5, cost_usd = $6, ok = $7
         WHERE id = $1`,
        [id, u.model, u.inputTokens, u.outputTokens, u.webSearches, u.costUsd, u.ok ? 1 : 0]
      );
    },
    async spentUsd(sinceIso, purpose) {
      const rows = await db.query<{ total: unknown }>(
        'SELECT COALESCE(SUM(cost_usd), 0) AS total FROM api_usage WHERE at >= $1 AND purpose = $2',
        [sinceIso, purpose]
      );
      return num(rows[0]?.total ?? 0);
    },
    async callsSince(sinceIso, purpose) {
      const rows = await db.query<{ n: unknown }>('SELECT COUNT(*) AS n FROM api_usage WHERE at >= $1 AND purpose = $2', [sinceIso, purpose]);
      return num(rows[0]?.n ?? 0);
    },
  };
}
