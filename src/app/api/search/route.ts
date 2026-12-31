/* eslint-disable @typescript-eslint/no-explicit-any */
import type { NextRequest} from 'next/server';
import { NextResponse } from 'next/server';
import YahooFinance from 'yahoo-finance2';
import { withTimeout } from '@/lib/demo/savedData';
import { clientIp, createRateLimit } from '@/lib/rateLimit';
import { hasJapaneseScript, rankSuggestions, type SearchSuggestion } from '@/lib/search/suggestions';

const yf = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

/** Longest search text sent on (no ticker or company name is longer) */
const MAX_QUERY_LENGTH = 64;
/** How long Yahoo's search may take; a slower answer leaves only the Nikkei 225 matches */
const SEARCH_TIMEOUT_MS = 5_000;
/** Searches per visitor address a minute (the box asks once per pause in typing; CALCULATIONS §1.4) */
const limit = createRateLimit({ limit: 60, windowMs: 60_000 });

/** Yahoo's quotes as rows, without currencies and futures */
function fromYahoo(quotes: any[]): SearchSuggestion[] {
  return quotes
    .filter((q) => q.symbol && q.quoteType !== 'CURRENCY' && q.quoteType !== 'FUTURE')
    .map((q) => ({
      ticker: q.symbol,
      name: q.longname ?? q.shortname ?? q.symbol,
      exchange: q.exchDisp ?? q.exchange ?? '',
      type: q.quoteType ?? 'EQUITY',
    }));
}

/**
 * Suggestions for the search boxes: Yahoo's search ranked with the Nikkei 225
 * list, Japanese companies first (`rankSuggestions`, CALCULATIONS §1.3). The
 * text is NFKC-normalised (full-width ７２０３ → 7203) and cut to 64
 * characters; none when it is empty. When Yahoo is slow or fails, or the
 * address searched too often (Yahoo isn't asked then), the list holds only
 * the Nikkei 225 matches. Japanese text (トヨタ, 三菱) is answered from the
 * Nikkei 225's Japanese names alone: Yahoo refuses it, so it isn't asked and
 * the search doesn't count toward the limit.
 */
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get('q') ?? '').normalize('NFKC').trim().slice(0, MAX_QUERY_LENGTH);

  if (q.length < 1) {
    return NextResponse.json([] as SearchSuggestion[]);
  }
  if (hasJapaneseScript(q)) {
    return NextResponse.json(rankSuggestions(q, []));
  }
  if (!limit.hit(clientIp(request.headers)).ok) {
    return NextResponse.json(rankSuggestions(q, []));
  }

  try {
    const result: any = await withTimeout(yf.search(q, { quotesCount: 8, newsCount: 0 }), SEARCH_TIMEOUT_MS);
    return NextResponse.json(rankSuggestions(q, fromYahoo(result.quotes ?? [])));
  } catch {
    return NextResponse.json(rankSuggestions(q, []));
  }
}
