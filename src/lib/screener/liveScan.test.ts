import { afterEach, describe, expect, it } from 'vitest';
import type { ScreenerResult } from './screenerRow';
import { activeScan, resetLiveScan, SCAN_REUSE_MS, startScan, watchScan, type ScanRow, type ScanRunner, type ScanUpdate } from './liveScan';

afterEach(() => resetLiveScan());

const row = (ticker: string, processed: number): ScanRow => ({ ticker, processed, total: 3 } as unknown as ScreenerResult & { processed: number; total: number });
const tick = () => new Promise((r) => setTimeout(r, 0));

/** A runner that reports one row each time `next()` is called, three in all */
function stepper() {
  const waits: (() => void)[] = [];
  const next = async () => {
    waits.shift()?.();
    await tick();
  };
  const run: ScanRunner = async (scan, report) => {
    for (let i = 1; i <= 3; i++) {
      await new Promise<void>((resolve) => waits.push(resolve));
      if (scan.stopped) {
        return;
      }
      report(row(`T${i}`, i));
    }
  };
  return { run, next };
}

describe('live scan', () => {
  it('lets a second visitor join a running scan and get every row', async () => {
    const s = stepper();
    const scan = startScan(s.run, 3, new Date(0));
    const first: ScanUpdate[] = [];
    watchScan(scan, (u) => first.push(u));
    await tick();
    await s.next();
    expect(activeScan(0)).toBe(scan);

    // Joins after one row: replays it from scan.rows, then follows the rest
    const joined = activeScan(0)!;
    const second: ScanUpdate[] = [];
    const replayed = [...joined.rows];
    watchScan(joined, (u) => second.push(u));
    await s.next();
    await s.next();
    await tick();
    expect(replayed.map((r) => r.ticker)).toEqual(['T1']);
    expect(second.filter((u) => u.kind === 'row').map((u) => u.kind === 'row' && u.row.ticker)).toEqual(['T2', 'T3']);
    expect(first.at(-1)).toEqual({ kind: 'done', failed: false });
    expect(second.at(-1)).toEqual({ kind: 'done', failed: false });
  });

  it('replays a finished scan for an hour, then lets a new one start', async () => {
    const s = stepper();
    const scan = startScan(s.run, 3, new Date(0));
    watchScan(scan, () => {});
    await tick();
    await s.next();
    await s.next();
    await s.next();
    await tick();
    expect(scan.failed).toBe(false);
    expect(activeScan(SCAN_REUSE_MS - 1)).toBe(scan);
    expect(activeScan(SCAN_REUSE_MS)).toBeNull();
  });

  it('stops when everyone has left, and is not reused', async () => {
    const s = stepper();
    const scan = startScan(s.run, 3, new Date(0));
    const leave = watchScan(scan, () => {});
    await tick();
    await s.next();
    leave();
    expect(scan.stopped).toBe(true);
    await s.next();
    await tick();
    expect(scan.rows).toHaveLength(1);
    expect(scan.failed).toBe(true);
    expect(activeScan(1)).toBeNull();
  });

  it('a scan that breaks off is not reused', async () => {
    const scan = startScan(async () => { throw new Error('yahoo down'); }, 3, new Date(0));
    const updates: ScanUpdate[] = [];
    watchScan(scan, (u) => updates.push(u));
    await tick();
    await tick();
    expect(updates).toEqual([{ kind: 'done', failed: true }]);
    expect(activeScan(1)).toBeNull();
  });
});
