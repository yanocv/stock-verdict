import type { ScreenerResult } from './screenerRow';

/**
 * One live Nikkei scan per server instance, shared by everyone who asks
 * (CALCULATIONS §1.2): a request while a scan runs
 * joins it (the rows so far, then the rest as they come), and a finished scan
 * is replayed for SCAN_REUSE_MS instead of making another ~900 Yahoo
 * requests. When everyone watching has left, the scan stops after the stocks
 * in progress and is thrown away.
 */
export const SCAN_REUSE_MS = 60 * 60 * 1000;

/** One streamed row: the result and its place in the scan */
export type ScanRow = ScreenerResult & { processed: number; total: number };

export type ScanUpdate = { kind: 'row'; row: ScanRow } | { kind: 'done'; failed: boolean };

export interface LiveScan {
  startedAt: Date;
  total: number;
  rows: ScanRow[];
  /** Set when the scan has finished: false = every stock was tried, true = it broke off */
  failed: boolean | null;
  /** Set when nobody is watching any more: the runner stops after the current batch */
  stopped: boolean;
  listeners: Set<(update: ScanUpdate) => void>;
}

/** Runs the scan, reporting each row; checks `scan.stopped` between batches */
export type ScanRunner = (scan: LiveScan, report: (row: ScanRow) => void) => Promise<void>;

let current: LiveScan | null = null;

/** The scan to join or replay: one still running, or one finished less than SCAN_REUSE_MS ago without breaking off */
export function activeScan(now: number = Date.now()): LiveScan | null {
  if (!current) {
    return null;
  }
  if (current.failed === null || (current.failed === false && now - current.startedAt.getTime() < SCAN_REUSE_MS)) {
    return current;
  }
  return null;
}

/** Starts a new shared scan with `run`; the caller should check `activeScan` first */
export function startScan(run: ScanRunner, total: number, now: Date = new Date()): LiveScan {
  const scan: LiveScan = { startedAt: now, total, rows: [], failed: null, stopped: false, listeners: new Set() };
  current = scan;
  const notify = (update: ScanUpdate) => scan.listeners.forEach((l) => l(update));
  run(scan, (row) => {
    scan.rows.push(row);
    notify({ kind: 'row', row });
  })
    .then(
      () => {
        scan.failed = scan.stopped;
      },
      (err: unknown) => {
        console.error('[screener] live scan failed:', err);
        scan.failed = true;
      }
    )
    .finally(() => {
      if (scan.stopped && current === scan) {
        current = null;
      }
      notify({ kind: 'done', failed: scan.failed === true });
    });
  return scan;
}

/**
 * Watches a scan: `listener` gets each new row and the end. Returns the
 * function to call on leaving; the last one to leave a running scan stops it.
 */
export function watchScan(scan: LiveScan, listener: (update: ScanUpdate) => void): () => void {
  scan.listeners.add(listener);
  return () => {
    scan.listeners.delete(listener);
    if (scan.listeners.size === 0 && scan.failed === null) {
      scan.stopped = true;
    }
  };
}

/** Forgets the shared scan (tests) */
export function resetLiveScan(): void {
  current = null;
}
