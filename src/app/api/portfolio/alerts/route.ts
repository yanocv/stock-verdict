import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { portfolioStoreFor } from '@/lib/portfolio/storeFor';
import { portfolioUnavailable } from '@/lib/portfolio/localOnly';
import { markReadRequest } from '@/lib/portfolio/requests';

/** PATCH: mark one alert (`{ id }`) or all (`{ all: true }`) as read. */
export async function PATCH(req: NextRequest) {
  const blocked = portfolioUnavailable();
  if (blocked) {return blocked;}
  const store = await portfolioStoreFor(req);
  if (!store) {return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });}
  const body = markReadRequest.safeParse(await req.json().catch(() => null));
  if (!body.success) {return NextResponse.json({ error: 'Invalid request' }, { status: 400 });}
  if ('id' in body.data) {await store.markRead(body.data.id);} else {await store.markAllRead();}
  return NextResponse.json({ ok: true });
}
