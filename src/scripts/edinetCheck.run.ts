// @vitest-environment node
/**
 * EDINET vs Yahoo check (CALCULATIONS §2.3):  npm run edinet-check
 * Needs EDINET_API_KEY in .env.local. Brings the local index of filings up to
 * date (first run: ~400 daily lists, about 7 minutes), reads each company's
 * latest annual securities report and writes data/edinet/check.md.
 * EDINET_TICKERS=7203,8253 limits the run; default is the Nikkei 225.
 * Changes no verdict.
 */
import { it } from 'vitest';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { openEdinetStore } from '@/lib/db/edinetStore';
import { DEFAULT_DB_PATH } from '@/lib/db/verdictLog';
import { edinetKey } from '@/lib/edinet/client';
import { syncIndex, annualFigures, checkAgainstYahoo } from '@/lib/edinet/sync';
import { formatEdinetCheck, type CompanyCheck } from '@/lib/edinet/report';
import { fetchFinancialHistory } from '@/lib/services/financialHistoryService';
import { NIKKEI_UNIVERSE } from '@/lib/screener/nikkeiUniverse';
import { normalizeTicker } from '@/lib/tickers';

/** vitest doesn't load .env.local; read just the EDINET key from it. */
function loadKeyFromEnvFile() {
  const file = path.join(process.cwd(), '.env.local');
  if (!process.env.EDINET_API_KEY && existsSync(file)) {
    const m = /^EDINET_API_KEY=(.*)$/m.exec(readFileSync(file, 'utf8'));
    if (m?.[1]) {
      process.env.EDINET_API_KEY = m[1].trim().replace(/^["']|["']$/g, '');
    }
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

it('EDINET check', async () => {
  loadKeyFromEnvFile();
  const key = edinetKey();
  if (!key) {
    throw new Error('EDINET_API_KEY is not set. Register for a free key on the EDINET site and add EDINET_API_KEY=... to .env.local');
  }
  const store = openEdinetStore(process.env.KABUCHECK_DB_PATH || DEFAULT_DB_PATH);
  try {
    const fetched = await syncIndex(store, key, {
      onProgress: (done, total) => {
        if (done % 25 === 0 || done === total) {
          console.warn(`EDINET index: ${done}/${total} days`);
        }
      },
    });
    console.warn(`EDINET index up to date (${fetched} day lists fetched)`);

    const wanted = process.env.EDINET_TICKERS?.split(',').map((t) => normalizeTicker(t.trim())).filter(Boolean);
    const universe = wanted?.length
      ? wanted.map((t) => ({ ticker: t, name: NIKKEI_UNIVERSE.find((u) => u.ticker === t)?.name ?? t }))
      : NIKKEI_UNIVERSE.map((u) => ({ ticker: u.ticker, name: u.name }));

    const companies: CompanyCheck[] = [];
    for (const { ticker, name } of universe) {
      try {
        const found = await annualFigures(store, key, ticker);
        if (!found || !found.filing.periodEnd) {
          companies.push({ ticker, name, periodEnd: null, docId: null, figures: null, checks: [] });
          continue;
        }
        const history = await fetchFinancialHistory(ticker);
        companies.push({
          ticker, name, periodEnd: found.filing.periodEnd, docId: found.filing.docId, figures: found.figures,
          checks: checkAgainstYahoo(found.figures, found.filing.periodEnd, history),
        });
      } catch (err) {
        companies.push({ ticker, name, periodEnd: null, docId: null, figures: null, checks: [], error: (err as Error).message });
      }
      await sleep(500);
    }

    const dir = path.join(process.cwd(), 'data', 'edinet');
    mkdirSync(dir, { recursive: true });
    const partial = Boolean(wanted?.length);
    const file = partial ? 'check-partial.md' : 'check.md';
    writeFileSync(path.join(dir, file), formatEdinetCheck(companies, new Date().toISOString()));
    console.warn(`EDINET check: ${companies.length} companies → data/edinet/${file}`);
  } finally {
    store.close();
  }
}, 60 * 60_000);
