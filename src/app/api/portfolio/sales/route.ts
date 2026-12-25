import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { portfolioStoreFor } from '@/lib/portfolio/storeFor';
import { portfolioFailure, portfolioMutationBlocked } from '@/lib/portfolio/localOnly';
import { PortfolioError } from '@/lib/portfolio/errors';
import { saleRequest } from '@/lib/portfolio/requests';

/** POST: record a sale; the position closes when no shares are left. */
export async function POST(req: NextRequest) {
  const blocked = portfolioMutationBlocked(req);
  if (blocked) {return blocked;}
  const store = await portfolioStoreFor(req);
  if (!store) {return portfolioFailure('unavailable');}
  const body = saleRequest.safeParse(await req.json().catch(() => null));
  if (!body.success) {return portfolioFailure('invalid');}
  const { positionId, ...sale } = body.data;
  try {
    await store.recordSale(positionId, sale);
  } catch (err) {
    if (err instanceof PortfolioError) {return portfolioFailure(err.code, err.params);}
    throw err;
  }
  return NextResponse.json({ ok: true });
}
