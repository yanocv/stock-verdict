import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { portfolioStoreFor } from '@/lib/portfolio/storeFor';
import { portfolioUnavailable } from '@/lib/portfolio/localOnly';
import { rulesRequest } from '@/lib/portfolio/requests';

/** PUT: save the user's exit rules. */
export async function PUT(req: NextRequest) {
  const blocked = portfolioUnavailable();
  if (blocked) {return blocked;}
  const store = await portfolioStoreFor(req);
  if (!store) {return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });}
  const body = rulesRequest.safeParse(await req.json().catch(() => null));
  if (!body.success) {return NextResponse.json({ error: body.error.issues[0]?.message ?? 'Invalid request' }, { status: 400 });}
  await store.saveRules(body.data);
  return NextResponse.json({ ok: true });
}
