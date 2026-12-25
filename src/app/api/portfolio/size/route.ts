import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { portfolioStoreFor } from '@/lib/portfolio/storeFor';
import { portfolioFailure, portfolioUnavailable } from '@/lib/portfolio/localOnly';
import { positionSizeFor } from '@/lib/portfolio/positionSize';
import { fetchPrices, USD_JPY } from '@/lib/services/quoteService';

const query = z.object({
  ticker: z.string().trim().min(1).max(20).regex(/^[A-Za-z0-9.\-^=]+$/),
  price: z.coerce.number().positive(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  /** '1' when the verdict's price is falling: the size is also split into steps */
  falling: z.enum(['0', '1']).optional().transform((v) => v === '1'),
});

/** GET ?ticker&price&currency[&falling=1]: position size from the user's portfolio and rules (5c step 2). */
export async function GET(req: NextRequest) {
  const blocked = portfolioUnavailable();
  if (blocked) {return blocked;}
  const store = await portfolioStoreFor(req);
  if (!store) {return portfolioFailure('unavailable');}
  const q = query.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!q.success) {return portfolioFailure('invalid');}
  const live = await fetchPrices([...(await store.openPositions()).map((p) => p.ticker), USD_JPY]);
  return NextResponse.json(await positionSizeFor(store, live, q.data));
}
