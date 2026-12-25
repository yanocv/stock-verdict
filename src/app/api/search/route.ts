/* eslint-disable @typescript-eslint/no-explicit-any */
import type { NextRequest} from 'next/server';
import { NextResponse } from 'next/server';
import YahooFinance from 'yahoo-finance2';
import { withTimeout } from '@/lib/demo/savedData';
import { clientIp, createRateLimit } from '@/lib/rateLimit';

const yf = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

/** Longest search text sent on (no ticker or company name is longer) */
const MAX_QUERY_LENGTH = 64;
/** Suggestions are a convenience: a slow answer gives none */
const SEARCH_TIMEOUT_MS = 5_000;
/** Searches per visitor address a minute (the box asks once per pause in typing; CALCULATIONS §1.4) */
const limit = createRateLimit({ limit: 60, windowMs: 60_000 });

export interface SearchSuggestion {
  ticker: string;
  name: string;
  exchange: string;
  type: string;
}

const none = () => NextResponse.json([] as SearchSuggestion[]);

/**
 * Suggestions for the search boxes from Yahoo's search. The text is
 * NFKC-normalised (full-width ７２０３ → 7203) and cut to 64 characters; no
 * suggestions when it is empty, Yahoo is slow or fails, or the address
 * searched too often.
 */
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get('q') ?? '').normalize('NFKC').trim().slice(0, MAX_QUERY_LENGTH);

  if (q.length < 1 || !limit.hit(clientIp(request.headers)).ok) {
    return none();
  }

  try {
    const result: any = await withTimeout(yf.search(q, { quotesCount: 8, newsCount: 0 }), SEARCH_TIMEOUT_MS);
    const quotes: any[] = result.quotes ?? [];

    const suggestions: SearchSuggestion[] = quotes
      .filter((q) => q.symbol && q.quoteType !== 'CURRENCY' && q.quoteType !== 'FUTURE')
      .slice(0, 7)
      .map((q) => ({
        ticker: q.symbol,
        name: q.longname ?? q.shortname ?? q.symbol,
        exchange: q.exchDisp ?? q.exchange ?? '',
        type: q.quoteType ?? 'EQUITY',
      }));

    return NextResponse.json(suggestions);
  } catch {
    return none();
  }
}
