import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test as base, expect, type Page } from '@playwright/test';
import type EnMessages from '../src/messages/en/common.json';
import type { StockAnalysis } from '../src/lib/analysis/analyzeStock';
import { withValueMeasures } from '../src/lib/demo/savedData';
import { normalizeTicker } from '../src/lib/tickers';

/**
 * Shared set-up for every E2E test (#53):
 * - every /api call the page makes is answered from saved data (data/demo/ and
 *   e2e/fixtures/), so tests never reach Yahoo or the AI and never write the verdict log;
 *   an /api call with no answer here fails the test
 * - requests to other hosts are blocked
 * - a console error, a hydration warning or an uncaught page error fails the test
 */

const ROOT = path.join(__dirname, '..');
const DEMO_STOCKS = path.join(ROOT, 'data', 'demo', 'stocks');
const MARKET = JSON.parse(readFileSync(path.join(__dirname, 'fixtures', 'market.json'), 'utf-8')) as unknown;

/** Messages by language, so tests check the words the page should show */
export type Messages = typeof EnMessages;
export type MessageKey = keyof Messages;
export function messages(locale: 'en' | 'ja' | 'pt'): Messages {
  return JSON.parse(readFileSync(path.join(ROOT, 'src', 'messages', locale, 'common.json'), 'utf-8')) as Messages;
}
export const en = messages('en');

type Recommendation = 'BUY' | 'WAIT' | 'AVOID';

export interface SavedStock {
  savedAt: string;
  analysis: {
    overview: { ticker: string; name: string; currency: string };
    decisionPrice: { price: number };
    verdict: { recommendation: Recommendation; scores: { overall: number }; fairValue: number | null; exitLevels: { takeProfit1: number } | null };
    investorVerdicts: Record<'buffett' | 'graham' | 'lynch', { recommendation: Recommendation; checks: { passed: boolean }[] }>;
  };
}

/** The verdict word's message key (the page always writes it out, never colour alone) */
export const VERDICT_KEY = { BUY: 'recommendationBuy', WAIT: 'recommendationWait', AVOID: 'recommendationAvoid' } as const satisfies Record<Recommendation, MessageKey>;

/** The saved full analysis of a demo stock (7203.T, 6762.T, 4751.T, AAPL, 7011.T), or null */
export function savedStock(ticker: string): SavedStock | null {
  try {
    return JSON.parse(readFileSync(path.join(DEMO_STOCKS, `${ticker}.json`), 'utf-8')) as SavedStock;
  } catch {
    return null;
  }
}

/** The ticker as the API normalises it: 7203 → 7203.T (the app's own rule) */
function normalise(raw: string): string {
  return normalizeTicker(decodeURIComponent(raw));
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

/** Browser noise that isn't an app error (the 404 tests load a missing page on purpose) */
const IGNORED_CONSOLE = [/Failed to load resource/];

async function mockApi(page: Page, unexpected: string[]) {
  await page.route('**/*', (route) => {
    const { hostname } = new URL(route.request().url());
    return LOCAL_HOSTS.has(hostname) ? route.fallback() : route.abort('blockedbyclient');
  });

  await page.route('**/api/**', (route) => {
    const url = new URL(route.request().url());
    unexpected.push(url.pathname);
    return route.fulfill({ status: 500, json: { error: 'No E2E fixture for this call', code: 'server' } });
  });
  await page.route('**/api/market', (route) => route.fulfill({ json: MARKET }));
  await page.route(/\/api\/search(\?|$)/, (route) => route.fulfill({ json: [] }));
  // Error screens send what they caught to the server log
  await page.route('**/api/report-error', (route) => route.fulfill({ status: 204 }));
  // Portfolio and track record are local only (404 on the live site and in a production build)
  await page.route('**/api/portfolio/**', (route) => route.fulfill({ status: 404, json: { code: 'not_found' } }));
  await page.route('**/api/stock/*', (route) => {
    const ticker = normalise(new URL(route.request().url()).pathname.split('/').pop() ?? '');
    const saved = savedStock(ticker);
    if (!saved) {
      return route.fulfill({ status: 404, json: { code: 'not_found' } });
    }
    // Same fill-in as the stock route's saved-data fallback (value measures for files saved before them)
    const analysis = withValueMeasures(saved.analysis as unknown as StockAnalysis);
    return route.fulfill({ json: { ...analysis, aiNarrative: null, aiNarrativeFailed: false, savedAsOf: saved.savedAt } });
  });
}

export const test = base.extend<{ guard: void }>({
  guard: [
    async ({ page }, use) => {
      const errors: string[] = [];
      const unexpected: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error' && !IGNORED_CONSOLE.some((re) => re.test(msg.text()))) {
          errors.push(msg.text());
        }
        // React reports hydration mismatches as errors, but check warnings too
        if (msg.type() === 'warning' && /hydrat/i.test(msg.text())) {
          errors.push(msg.text());
        }
      });
      page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
      await mockApi(page, unexpected);

      await use();

      expect(unexpected, 'API calls with no E2E fixture').toEqual([]);
      expect(errors, 'console errors or hydration warnings').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Start the page in a language (saved like the switcher does) before it loads */
export async function useLocale(page: Page, locale: 'en' | 'ja' | 'pt') {
  await page.addInitScript((l) => localStorage.setItem('preferred-locale', l), locale);
}
