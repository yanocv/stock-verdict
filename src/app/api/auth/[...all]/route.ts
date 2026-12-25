import { getAuth } from '@/lib/auth/instance';

/**
 * Better Auth's endpoints (#32): sign-up, log in, log out, address check,
 * password reset, Google. 404 while accounts are off (the live site for now,
 * `ACCOUNTS_ENABLED`) or there is no database.
 */
async function handle(request: Request): Promise<Response> {
  const auth = await getAuth();
  return auth ? auth.handler(request) : Response.json({ error: 'Not found' }, { status: 404 });
}

export const GET = handle;
export const POST = handle;
