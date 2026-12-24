// @vitest-environment node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ScreenerResult } from '@/lib/screener/screenerRow';
import { getBenchmarksForSector, resolveSectorKey } from './industries';
import { INDUSTRY_NAME_IDS, industryNameId } from './industryNames';
import { INDUSTRY_OVERRIDES } from './industryOverrides';

const scan = JSON.parse(readFileSync(path.join(process.cwd(), 'data/demo/screener.json'), 'utf8')) as { results: ScreenerResult[] };
const messages = (lang: string) => JSON.parse(readFileSync(path.join(process.cwd(), `src/messages/${lang}/common.json`), 'utf8')) as Record<string, string>;

describe('short industry names (#39)', () => {
  it('every Nikkei 225 stock in the saved scan maps to a short name', () => {
    expect(scan.results).toHaveLength(225);
    const unmapped = scan.results.filter((r) => !industryNameId(r.sector, r.industry)).map((r) => `${r.ticker} ${r.industry ?? '(no industry)'}`);
    expect(unmapped).toEqual([]);
  });

  it('every short name has a string in EN, JA and PT', () => {
    for (const lang of ['en', 'ja', 'pt']) {
      const m = messages(lang);
      const missing = INDUSTRY_NAME_IDS.map((id) => `ind${id[0]!.toUpperCase()}${id.slice(1)}`).filter((k) => !m[k]);
      expect(missing, lang).toEqual([]);
    }
  });

  it('maps by industry, not by the broad sector', () => {
    expect(industryNameId('Consumer Cyclical', 'Auto Manufacturers')).toBe('autos');
    expect(industryNameId('Industrials', 'Airlines')).toBe('airlines');
    expect(industryNameId('Technology', 'Electronic Components')).toBe('electronics');
  });

  it('an unknown or missing industry has no short name (the screen falls back to the sector)', () => {
    expect(industryNameId('Industrials', 'Space Tourism')).toBeUndefined();
    expect(industryNameId('Technology', undefined)).toBeUndefined();
  });

  it('the sector benchmarks still resolve with their own aliases', () => {
    expect(resolveSectorKey('Consumer Cyclical', 'Auto Manufacturers', { 'Auto Manufacturing': 1, 'Consumer Goods': 1 })).toBe('Auto Manufacturing');
    expect(getBenchmarksForSector('Industrials', 'Airlines')).toBe(getBenchmarksForSector('Industrials', ''));
  });

  describe('overrides for stocks Yahoo groups oddly (#50)', () => {
    const byTicker = new Map(scan.results.map((r) => [r.ticker, r]));

    it('every override is a Nikkei 225 stock in the saved scan, with a reason', () => {
      for (const [ticker, o] of Object.entries(INDUSTRY_OVERRIDES)) {
        expect(byTicker.has(ticker), ticker).toBe(true);
        expect(o.reason.length, ticker).toBeGreaterThan(10);
      }
    });

    it('moves the odd ones out of their Yahoo group', () => {
      const name = (t: string) => industryNameId(byTicker.get(t)!.sector, byTicker.get(t)!.industry, t);
      expect(name('2432.T')).toBe('internet');
      expect(name('5803.T')).toBe('metals');
      expect(name('9005.T')).toBe('railways');
      expect(name('8058.T')).toBe('trading');
      const conglomerates = scan.results.filter((r) => industryNameId(r.sector, r.industry, r.ticker) === 'conglomerates').map((r) => r.ticker);
      expect(conglomerates.sort()).toEqual(['7911.T', '7912.T']);
    });

    it('only change the display name: benchmark lookups ignore them', () => {
      for (const ticker of Object.keys(INDUSTRY_OVERRIDES)) {
        const r = byTicker.get(ticker)!;
        // getBenchmarksForSector takes no ticker, so an override can't reach it; same set as before
        expect(getBenchmarksForSector(r.sector, r.industry)).toBe(getBenchmarksForSector(r.sector, r.industry ?? ''));
        expect(industryNameId(r.sector, r.industry)).not.toBe(industryNameId(r.sector, r.industry, ticker));
      }
    });
  });
});
