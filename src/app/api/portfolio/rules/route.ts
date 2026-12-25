import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { portfolioStoreFor } from '@/lib/portfolio/storeFor';
import { portfolioFailure, portfolioMutationBlocked } from '@/lib/portfolio/localOnly';
import { rulesRequest } from '@/lib/portfolio/requests';

/** PUT: save the user's exit rules. */
export async function PUT(req: NextRequest) {
  const blocked = portfolioMutationBlocked(req);
  if (blocked) {return blocked;}
  const store = await portfolioStoreFor(req);
  if (!store) {return portfolioFailure('unavailable');}
  const body = rulesRequest.safeParse(await req.json().catch(() => null));
  if (!body.success) {return portfolioFailure('invalid');}
  await store.saveRules(body.data);
  return NextResponse.json({ ok: true });
}
