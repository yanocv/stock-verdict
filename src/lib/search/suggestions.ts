import { NIKKEI_UNIVERSE, type NikkeiTicker } from '@/lib/screener/nikkeiUniverse';
import { isExactTicker } from '@/utils/search';

/** One row of a search box's list (`/api/search`) */
export interface SearchSuggestion {
  ticker: string;
  name: string;
  exchange: string;
  type: string;
}

/** Rows a list shows at most */
export const MAX_SUGGESTIONS = 7;

/** How Yahoo names the Tokyo exchange, so a row from our list looks like Yahoo's */
export const TOKYO_EXCHANGE = 'Tokyo Stock Exchange';

/** Lower-case words without punctuation: "Shin-Etsu Chemical" → ["shin", "etsu", "chemical"] */
function words(text: string): string[] {
  return text.normalize('NFKC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

/**
 * How well a Nikkei 225 company fits the text, best first, or null when it
 * doesn't: 0 its ticker typed in full (7203, 7203.T), 1 its name starts with
 * the text, 2 its code does (720 → 7201, 7202, 7203), 3 a later word of its
 * name does ("motor" → Honda Motor). Spaces and punctuation don't count, so
 * "shinetsu" finds Shin-Etsu Chemical and "osk" Mitsui O.S.K. Lines.
 */
function fit(query: string, company: NikkeiTicker): number | null {
  if (isExactTicker(query, company.ticker)) {
    return 0;
  }
  const typed = words(query).join('');
  const name = words(company.name);
  if (!typed) {
    return null;
  }
  if (name.join('').startsWith(typed)) {
    return 1;
  }
  if (company.ticker.toLowerCase().startsWith(query.normalize('NFKC').trim().toLowerCase())) {
    return 2;
  }
  return name.some((_, i) => i > 0 && name.slice(i).join('').startsWith(typed)) ? 3 : null;
}

/** The Nikkei 225 companies that fit the text (`fit`), best first; codes in code order, names in name order */
export function nikkeiMatches(query: string, universe: readonly NikkeiTicker[] = NIKKEI_UNIVERSE): SearchSuggestion[] {
  return universe
    .flatMap((company) => {
      const rank = fit(query, company);
      return rank === null ? [] : [{ company, rank }];
    })
    .sort((a, b) => a.rank - b.rank
      || (a.rank === 2 ? a.company.ticker.localeCompare(b.company.ticker, 'en') : a.company.name.localeCompare(b.company.name, 'en')))
    .map(({ company }) => ({ ticker: company.ticker, name: company.name, exchange: TOKYO_EXCHANGE, type: 'EQUITY' }));
}

const isTokyo = (s: SearchSuggestion) => /\.T$/i.test(s.ticker);

/**
 * The list a search box shows (CALCULATIONS §1.3): a ticker typed in full
 * first (KO, AAPL, 7203), then Japanese companies (the Nikkei 225 by name or
 * code, `nikkeiMatches`, then Yahoo's other Tokyo listings), then the rest in
 * Yahoo's order; each ticker once, 7 at most. Yahoo lists US companies first
 * and often no Tokyo one ("ene" gave five US companies and not ENEOS).
 */
export function rankSuggestions(
  query: string,
  yahoo: readonly SearchSuggestion[],
  universe: readonly NikkeiTicker[] = NIKKEI_UNIVERSE,
): SearchSuggestion[] {
  const japan = nikkeiMatches(query, universe);
  const exact = [...japan, ...yahoo].filter((s) => isExactTicker(query, s.ticker));
  const seen = new Set<string>();
  return [...exact, ...japan, ...yahoo.filter(isTokyo), ...yahoo.filter((s) => !isTokyo(s))]
    .filter((s) => {
      const key = s.ticker.toUpperCase();
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    })
    .slice(0, MAX_SUGGESTIONS);
}
