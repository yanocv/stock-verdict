// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  demoStockFile, LiveTimeoutError, readSavedScan, readSavedStock, screenerUsesSavedScan, withTimeout, withValueMeasures,
} from './savedData';
import { formatSavedDate } from './savedDate';

let dir: string;
beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'kabucheck-demo-'));
  mkdirSync(path.join(dir, 'stocks'));
  writeFileSync(path.join(dir, 'screener.json'), JSON.stringify({ takenAt: '2026-12-11T06:40:00Z', results: [{ ticker: '7203.T' }] }));
  writeFileSync(path.join(dir, 'stocks', '7203.T.json'), JSON.stringify({ savedAt: '2026-12-11T06:40:00Z', analysis: { overview: { ticker: '7203.T' } } }));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('saved demo data', () => {
  it('reads the saved scan and a saved stock', async () => {
    expect((await readSavedScan(dir))?.results).toHaveLength(1);
    const saved = await readSavedStock('7203.t', dir);
    expect(saved?.savedAt).toBe('2026-12-11T06:40:00Z');
  });

  it('returns null for a stock without saved data, or a broken file', async () => {
    expect(await readSavedStock('MSFT', dir)).toBeNull();
    writeFileSync(path.join(dir, 'stocks', 'BAD.json'), '{not json');
    expect(await readSavedStock('BAD', dir)).toBeNull();
    expect(await readSavedScan(path.join(dir, 'missing'))).toBeNull();
  });

  it('fills in the value measures for a stock saved before them, from its own figures', async () => {
    const toyota = (await readSavedStock('7203.T'))!.analysis;
    expect(toyota.valueMeasures).toMatchObject({ pbBelowOne: false });
    expect(toyota.valueMeasures?.evToEbit).toBeGreaterThan(0);
    // A file that has them keeps its own; one without financials is left alone
    const own = { ...toyota, valueMeasures: null };
    expect(withValueMeasures(own).valueMeasures).toBeNull();
    expect((await readSavedStock('7203.t', dir))?.analysis.valueMeasures).toBeUndefined();
  });

  it('accepts only plain tickers as file names (no paths)', () => {
    expect(demoStockFile('aapl')).toBe('AAPL.json');
    expect(demoStockFile('7203.T')).toBe('7203.T.json');
    expect(demoStockFile('../secrets')).toBeNull();
    expect(demoStockFile('a/b')).toBeNull();
    expect(demoStockFile('')).toBeNull();
  });
});

describe('withTimeout', () => {
  it('passes a fast result through', async () => {
    await expect(withTimeout(Promise.resolve(42), 50)).resolves.toBe(42);
  });

  it('rejects with LiveTimeoutError when too slow', async () => {
    const slow = new Promise((resolve) => setTimeout(resolve, 200));
    await expect(withTimeout(slow, 10)).rejects.toBeInstanceOf(LiveTimeoutError);
  });

  it('passes the original error through', async () => {
    await expect(withTimeout(Promise.reject(new Error('Yahoo 429')), 50)).rejects.toThrow('Yahoo 429');
  });
});

describe('screenerUsesSavedScan', () => {
  it('offers live scans everywhere, also on the live site, unless SCREENER_SOURCE=saved', () => {
    expect(screenerUsesSavedScan({ NODE_ENV: 'production' } as NodeJS.ProcessEnv)).toBe(false);
    expect(screenerUsesSavedScan({ NODE_ENV: 'development' } as NodeJS.ProcessEnv)).toBe(false);
    expect(screenerUsesSavedScan({ NODE_ENV: 'production', SCREENER_SOURCE: 'saved' } as NodeJS.ProcessEnv)).toBe(true);
  });
});

describe('formatSavedDate', () => {
  it('formats an ISO date and leaves anything else as it is', () => {
    expect(formatSavedDate('2026-12-11T06:40:00Z')).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
    expect(formatSavedDate('not a date')).toBe('not a date');
  });
});
