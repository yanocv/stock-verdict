/**
 * Second lock on requests that change data (POST, PUT, PATCH; CALCULATIONS
 * §1.4). The first is the session cookie's SameSite=Lax, which already keeps
 * other sites' pages from sending it with a change. This one refuses:
 *
 * - a request from another site's page: its Origin isn't this site's, or,
 *   without an Origin, the browser marks it as cross-site (Sec-Fetch-Site);
 * - a body that isn't JSON. A form or text/plain body is the kind another
 *   site can send without the browser asking first; JSON always asks.
 *
 * Requests with neither header come from scripts and tools, not from a page
 * open in someone's browser, so they pass the first check.
 */
export type MutationRefusal = 'cross_site' | 'not_json';

export function mutationRefusal(req: Request): MutationRefusal | null {
  const origin = req.headers.get('origin');
  const site = req.headers.get('sec-fetch-site');
  const own = new URL(req.url).origin;
  if (origin !== null ? origin !== own : site !== null && site !== 'same-origin' && site !== 'none') {
    return 'cross_site';
  }
  if (!/^application\/json\b/i.test(req.headers.get('content-type') ?? '')) {return 'not_json';}
  return null;
}
