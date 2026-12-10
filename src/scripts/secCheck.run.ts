// @vitest-environment node
/**
 * SEC EDGAR vs Yahoo check for US stocks (CALCULATIONS §2.4):  npm run sec-check
 * No key. Reads each company's latest 10-K figures (cached 7 days in the
 * database, the same cache the stock page uses) and writes data/sec/check.md.
 * SEC_TICKERS=AAPL,MSFT limits the run (→ check-partial.md); default: the
 * 30 large US companies below. SEC_USER_AGENT sets the client name SEC sees.
 */
import { it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { openSecStore } from '@/lib/db/secStore';
import { DEFAULT_DB_PATH } from '@/lib/db/verdictLog';
import { secFilingFor } from '@/lib/sec/load';
import { checkAgainstYahoo } from '@/lib/edinet/sync';
import { formatEdinetCheck, type CompanyCheck } from '@/lib/edinet/report';
import { fetchFinancialHistory } from '@/lib/services/financialHistoryService';

/** Large US companies across sectors (no fixed index list is kept for the US). */
const US_SAMPLE = [
  'AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL', 'META', 'BRK-B', 'JPM', 'V', 'UNH',
  'XOM', 'JNJ', 'PG', 'MA', 'HD', 'COST', 'ABBV', 'KO', 'PEP', 'WMT',
  'BAC', 'CVX', 'MRK', 'ORCL', 'CSCO', 'INTC', 'T', 'DIS', 'NKE', 'MCD',
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

it('SEC check', async () => {
  const store = openSecStore(process.env.KABUCHECK_DB_PATH || DEFAULT_DB_PATH);
  try {
    const wanted = process.env.SEC_TICKERS?.split(',').map((t) => t.trim().toUpperCase()).filter(Boolean);
    const companies: CompanyCheck[] = [];
    for (const ticker of wanted?.length ? wanted : US_SAMPLE) {
      try {
        const filing = await secFilingFor(ticker, store);
        if (!filing) {
          companies.push({ ticker, name: ticker, periodEnd: null, docId: null, figures: null, checks: [] });
          continue;
        }
        const history = await fetchFinancialHistory(ticker);
        companies.push({
          ticker, name: ticker, periodEnd: filing.periodEnd, docId: filing.docId, figures: filing.figures,
          checks: checkAgainstYahoo(filing.figures, filing.periodEnd, history),
        });
      } catch (err) {
        companies.push({ ticker, name: ticker, periodEnd: null, docId: null, figures: null, checks: [], error: (err as Error).message });
      }
      await sleep(300);
    }
    const dir = path.join(process.cwd(), 'data', 'sec');
    mkdirSync(dir, { recursive: true });
    const file = wanted?.length ? 'check-partial.md' : 'check.md';
    writeFileSync(path.join(dir, file), formatEdinetCheck(companies, new Date().toISOString(), 'SEC'));
    console.warn(`SEC check: ${companies.length} companies → data/sec/${file}`);
  } finally {
    store.close();
  }
}, 30 * 60_000);
