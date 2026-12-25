import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { portfolioStoreFor } from '@/lib/portfolio/storeFor';
import { portfolioFailure, portfolioMutationBlocked } from '@/lib/portfolio/localOnly';
import { markReadRequest } from '@/lib/portfolio/requests';

/** PATCH: mark one alert (`{ id }`) or all (`{ all: true }`) as read. */
export async function PATCH(req: NextRequest) {
  const blocked = portfolioMutationBlocked(req);
  if (blocked) {return blocked;}
  const store = await portfolioStoreFor(req);
  if (!store) {return portfolioFailure('unavailable');}
  const body = markReadRequest.safeParse(await req.json().catch(() => null));
  if (!body.success) {return portfolioFailure('invalid');}
  if ('id' in body.data) {await store.markRead(body.data.id);} else {await store.markAllRead();}
  return NextResponse.json({ ok: true });
}
