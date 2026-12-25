import 'server-only';
import { currentUserId } from '@/lib/auth/instance';
import { getPortfolioStore } from '@/lib/db/instances';
import type { PortfolioStore } from '@/lib/db/portfolioStore';

/**
 * The portfolio the request may see: the signed-in member's own, or the
 * local workspace when nobody is signed in (local only for now, CALCULATIONS §14).
 * Null without a database.
 */
export async function portfolioStoreFor(req: Request): Promise<PortfolioStore | null> {
  return getPortfolioStore(await currentUserId(req.headers));
}
