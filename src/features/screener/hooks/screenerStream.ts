import type { ScreenerResult } from '@/lib/screener/screenerRow';

/** One event from /api/screener (server-sent events, one JSON object per `data:` line) */
export type ScreenerEvent =
  | { type: 'saved'; savedAsOf: string; total?: number }
  /** A live scan: when it started (a request that joins a running or finished scan gets its start, not now) */
  | { type: 'scanned'; scannedAt: string; total?: number }
  | { type: 'done'; fatalError: string | null }
  | { type: 'row'; processed: number; row: ScreenerResult };

/** Turn one parsed `data:` object into an event; null when it isn't one we know */
export function toScreenerEvent(data: unknown): ScreenerEvent | null {
  if (data == null || typeof data !== 'object') {
    return null;
  }
  const d = data as Record<string, unknown>;
  if (typeof d.savedAsOf === 'string') {
    return typeof d.total === 'number' ? { type: 'saved', savedAsOf: d.savedAsOf, total: d.total } : { type: 'saved', savedAsOf: d.savedAsOf };
  }
  if (typeof d.scannedAt === 'string') {
    return typeof d.total === 'number' ? { type: 'scanned', scannedAt: d.scannedAt, total: d.total } : { type: 'scanned', scannedAt: d.scannedAt };
  }
  if (d.done === true) {
    return { type: 'done', fatalError: typeof d.fatalError === 'string' ? d.fatalError : null };
  }
  const { processed, total: _total, ...row } = d;
  return { type: 'row', processed: typeof processed === 'number' ? processed : 0, row: row as unknown as ScreenerResult };
}

/**
 * Split the text received so far into complete events and the unfinished tail.
 * Malformed lines are skipped.
 */
export function splitScreenerEvents(buffer: string): { events: ScreenerEvent[]; rest: string } {
  const lines = buffer.split('\n');
  const rest = lines.pop() ?? '';
  const events: ScreenerEvent[] = [];
  for (const line of lines) {
    if (!line.startsWith('data: ')) {
      continue;
    }
    try {
      const event = toScreenerEvent(JSON.parse(line.slice(6)));
      if (event) {
        events.push(event);
      }
    } catch {
      // malformed line: skip
    }
  }
  return { events, rest };
}
