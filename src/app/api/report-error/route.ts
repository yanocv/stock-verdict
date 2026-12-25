import { NextResponse } from 'next/server';
import { clientErrorReport, MAX_REPORT_BYTES } from '@/lib/clientErrors';
import { clientIp, createRateLimit } from '@/lib/rateLimit';
import { mutationRefusal } from '@/lib/requestGuard';

/** At most 10 reports a minute per visitor address, so one broken page can't flood the log */
const reports = createRateLimit({ limit: 10, windowMs: 60_000 });

const empty = (status: number) => new NextResponse(null, { status });

/**
 * POST: an error a visitor's browser caught (an error screen), written to the
 * server log, where Vercel's logs show it (CALCULATIONS §1.4). Nothing is
 * stored. Only JSON from this site's own pages, at most 4 KB.
 */
export async function POST(req: Request) {
  if (mutationRefusal(req)) {return empty(403);}
  const length = Number(req.headers.get('content-length'));
  if (!(length > 0) || length > MAX_REPORT_BYTES) {return empty(413);}
  if (!reports.hit(clientIp(req.headers)).ok) {return empty(429);}
  const text = await req.text();
  if (text.length > MAX_REPORT_BYTES) {return empty(413);}
  let raw: unknown = null;
  try {
    raw = JSON.parse(text);
  } catch {
    return empty(400);
  }
  const report = clientErrorReport(raw);
  if (!report) {return empty(400);}
  console.error('[client-error]', JSON.stringify(report));
  return empty(204);
}
