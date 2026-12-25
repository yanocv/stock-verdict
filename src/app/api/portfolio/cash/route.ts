import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { portfolioStoreFor } from '@/lib/portfolio/storeFor';
import { portfolioFailure, portfolioMutationBlocked } from '@/lib/portfolio/localOnly';
import { cashRequest } from '@/lib/portfolio/requests';

/** PUT: save the cash held outside the positions, in yen (5c). */
export async function PUT(req: NextRequest) {
  const blocked = portfolioMutationBlocked(req);
  if (blocked) {return blocked;}
  const store = await portfolioStoreFor(req);
  if (!store) {return portfolioFailure('unavailable');}
  const body = cashRequest.safeParse(await req.json().catch(() => null));
  if (!body.success) {return portfolioFailure('invalid');}
  await store.saveCash(body.data.cashJpy);
  return NextResponse.json({ ok: true });
}
