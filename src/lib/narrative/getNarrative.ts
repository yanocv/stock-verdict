import type { ResearchStore } from '@/lib/db/researchStore';
import { costUsd } from '@/lib/research/pricing';
import type { NarrativeCall } from '@/lib/services/claudeService';
import type { NarrativeInput } from './prompt';

/** AI summary settings from the environment (documented in .env.example and CALCULATIONS §7.5) */
export interface NarrativeConfig {
  enabled: boolean;
  model: string;
  /** Paid summary calls a day (UTC), across every stock and language */
  dailyMaxCalls: number;
  /** Summary spend a day (UTC, USD) */
  dailyBudgetUsd: number;
  /** How long a written summary is reused for the same stock, language, close and verdict */
  cacheHours: number;
}

export function readNarrativeConfig(env: Record<string, string | undefined> = process.env): NarrativeConfig {
  const num = (v: string | undefined, d: number) => (v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : d);
  return {
    enabled: Boolean(env.ANTHROPIC_API_KEY) && env.NARRATIVE_ENABLED !== 'false',
    model: env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
    dailyMaxCalls: num(env.NARRATIVE_DAILY_MAX_CALLS, 300),
    dailyBudgetUsd: num(env.NARRATIVE_DAILY_BUDGET_USD, 0.5),
    cacheHours: num(env.NARRATIVE_CACHE_HOURS, 12),
  };
}

/**
 * What the page gets: the summary, or why there is none. `disabled`: no key
 * (the page shows nothing); `budget` (daily cap reached), `withheld` (the model
 * declined, or the text had advice wording) and `error` show "Summary unavailable".
 */
export type NarrativeStatus = 'fresh' | 'cached' | 'disabled' | 'budget' | 'withheld' | 'error';
export interface NarrativeOutcome {
  text: string | null;
  status: NarrativeStatus;
}

export const narrativeUnavailable = (outcome: NarrativeOutcome): boolean =>
  outcome.status === 'budget' || outcome.status === 'withheld' || outcome.status === 'error';

/** Same stock, language, close and verdict → same summary */
export function narrativeKey(input: NarrativeInput, now: Date): string {
  const day = input.decisionPrice?.date ?? now.toISOString().slice(0, 10);
  return [input.overview.ticker, input.locale, day, input.verdict.recommendation, input.verdict.scores.overall.toFixed(1)].join('|');
}

/** Written summaries (null: withheld), newest last; one server instance, cleared on restart */
const MAX_CACHED = 500;
const cache = new Map<string, { text: string | null; at: number }>();
const inFlight = new Map<string, Promise<NarrativeOutcome>>();
/** Calls and spend today when there is no database (per server instance) */
let today = { day: '', calls: 0, spentUsd: 0 };

/** Empties the cache and the counters (tests) */
export function resetNarrativeCache(): void {
  cache.clear();
  inFlight.clear();
  today = { day: '', calls: 0, spentUsd: 0 };
}

function remember(key: string, text: string | null, at: number) {
  cache.delete(key);
  cache.set(key, { text, at });
  while (cache.size > MAX_CACHED) {
    cache.delete(cache.keys().next().value!);
  }
}

/** Calls and spend so far today: from api_usage when there is a database, else this instance's count */
async function usedToday(store: ResearchStore | null, now: Date): Promise<{ calls: number; spentUsd: number }> {
  const day = now.toISOString().slice(0, 10);
  if (today.day !== day) {
    today = { day, calls: 0, spentUsd: 0 };
  }
  if (store) {
    try {
      const since = `${day}T00:00:00.000Z`;
      const [calls, spentUsd] = await Promise.all([store.callsSince(since, 'narrative'), store.spentUsd(since, 'narrative')]);
      return { calls, spentUsd };
    } catch {
      // database down: fall back to this instance's own count
    }
  }
  return today;
}

/**
 * The AI summary for one analysis (CALCULATIONS §7.5):
 * reused for `cacheHours` when the stock, language, close and verdict are the
 * same; one call at a time per key; at most `dailyMaxCalls` calls and
 * `dailyBudgetUsd` a day; every call written to api_usage as 'narrative'.
 */
export async function getNarrative(
  input: NarrativeInput,
  deps: {
    config: NarrativeConfig;
    store: ResearchStore | null;
    generate: (input: NarrativeInput) => Promise<NarrativeCall>;
    now?: () => Date;
  }
): Promise<NarrativeOutcome> {
  const { config, store } = deps;
  if (!config.enabled) {
    return { text: null, status: 'disabled' };
  }
  const now = (deps.now ?? (() => new Date()))();
  const key = narrativeKey(input, now);
  const hit = cache.get(key);
  if (hit && now.getTime() - hit.at < config.cacheHours * 3_600_000) {
    return hit.text === null ? { text: null, status: 'withheld' } : { text: hit.text, status: 'cached' };
  }
  const running = inFlight.get(key);
  if (running) {
    return running;
  }

  const work = (async (): Promise<NarrativeOutcome> => {
    const used = await usedToday(store, now);
    if (used.calls >= config.dailyMaxCalls || used.spentUsd >= config.dailyBudgetUsd) {
      return { text: null, status: 'budget' };
    }
    const result = await deps.generate(input);
    // A failed call is counted at the most it could have cost (prompt ~1,500 tokens, full output)
    const usage = result.usage ?? { inputTokens: 1_500, outputTokens: 1_024, webSearches: 0 };
    const cost = costUsd(result.model, usage);
    today.calls += 1;
    today.spentUsd += cost;
    await store
      ?.recordUsage({
        purpose: 'narrative', ticker: input.overview.ticker, model: result.model, inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens, webSearches: 0, costUsd: cost, ok: result.ok,
      })
      .catch(() => {});
    if (result.ok) {
      remember(key, result.text, now.getTime());
      return { text: result.text, status: 'fresh' };
    }
    if (result.reason === 'advice' || result.reason === 'refusal') {
      // Asking again would most likely pay for the same answer: withheld until the cache expires
      remember(key, null, now.getTime());
      return { text: null, status: 'withheld' };
    }
    return { text: null, status: 'error' };
  })().finally(() => inFlight.delete(key));
  inFlight.set(key, work);
  return work;
}
