import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { adviceWording } from '@/lib/narrative/adviceWording';
import { narrativeSystemPrompt, narrativeUserPrompt, type NarrativeInput } from '@/lib/narrative/prompt';
import type { TokenUsage } from '@/lib/research/pricing';

export type { NarrativeInput } from '@/lib/narrative/prompt';

const DEFAULT_MODEL = 'claude-haiku-5-5';
/** The model for the AI summary: ANTHROPIC_MODEL, else Claude Haiku 5.5 */
export const narrativeModel = (env: Record<string, string | undefined> = process.env): string => env.ANTHROPIC_MODEL || DEFAULT_MODEL;

/** One try, at most 10 s: the page waits for the summary, so a slow answer counts as failed (CALCULATIONS §7.5) */
export const NARRATIVE_TIMEOUT_MS = 10_000;
/** Room for adaptive thinking plus 3–5 sentences (Japanese takes more tokens per sentence) */
export const NARRATIVE_MAX_TOKENS = 1024;

/** Models that take `output_config.effort`; for others it is left out (Claude Haiku 4.5 rejects it) */
const TAKES_EFFORT = /^claude-(?:haiku-5|sonnet-5|opus-5|opus-4-[5-8]|sonnet-4-6|fable|mythos)/;

/** What one summary call gave: the text, or why there is none */
export type NarrativeCall =
  | { ok: true; text: string; usage: TokenUsage; model: string }
  | { ok: false; reason: 'refusal' | 'max_tokens' | 'empty' | 'advice' | 'error'; usage: TokenUsage | null; model: string };

type MessagesClient = Pick<Anthropic, 'messages'>;

let sharedClient: MessagesClient | null = null;
function client(): MessagesClient {
  // Reads ANTHROPIC_API_KEY; no retries, so the page's wait stays at one timeout
  sharedClient ??= new Anthropic({ timeout: NARRATIVE_TIMEOUT_MS, maxRetries: 0 });
  return sharedClient;
}

/**
 * Writes the AI summary for a finished analysis with the Claude API. The
 * system prompt carries the rules (describe, never advise), the headlines go
 * in as quoted data, and a summary with advice wording is withheld
 * (`adviceWording`). Never throws: a failure comes back as `ok: false`.
 * The caller (`getNarrative`) checks the key, the cache and the daily cap.
 */
export async function generateAINarrative(input: NarrativeInput, deps: { client?: MessagesClient } = {}): Promise<NarrativeCall> {
  const model = narrativeModel();
  try {
    const response = await (deps.client ?? client()).messages.create({
      model,
      max_tokens: NARRATIVE_MAX_TOKENS,
      system: narrativeSystemPrompt(input.locale),
      messages: [{ role: 'user', content: narrativeUserPrompt(input) }],
      ...(TAKES_EFFORT.test(model) ? { output_config: { effort: 'low' as const } } : {}),
    });
    const usage: TokenUsage = {
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      cacheWriteTokens: response.usage.cache_creation_input_tokens ?? 0,
      cacheReadTokens: response.usage.cache_read_input_tokens ?? 0,
      webSearches: 0,
    };
    if (response.stop_reason === 'refusal' || response.stop_reason === 'max_tokens') {
      console.warn(`[claude] summary for ${input.overview.ticker} stopped: ${response.stop_reason}`);
      return { ok: false, reason: response.stop_reason, usage, model };
    }
    const text = response.content
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('')
      .trim();
    if (!text) {
      return { ok: false, reason: 'empty', usage, model };
    }
    const advice = adviceWording(text);
    if (advice) {
      console.warn(`[claude] summary for ${input.overview.ticker} withheld: advice wording "${advice}"`);
      return { ok: false, reason: 'advice', usage, model };
    }
    return { ok: true, text, usage, model };
  } catch (err) {
    // Status and class only: the request carries the key, so never log the error object itself
    const status = err instanceof Anthropic.APIError ? ` ${err.status ?? ''}` : '';
    console.error(`[claude] summary for ${input.overview.ticker} failed:${status} ${err instanceof Error ? err.name : 'unknown'}`);
    return { ok: false, reason: 'error', usage: null, model };
  }
}
