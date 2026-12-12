'use client';

import { useCallback, useRef, useState } from 'react';
import type { ScreenerResult } from '@/lib/screener/screenerRow';
import { splitScreenerEvents } from './screenerStream';

export type ScreenerScan = {
  results: ScreenerResult[];
  processed: number;
  scanning: boolean;
  done: boolean;
  fatalError: string | null;
  /** When the results on screen were produced, so a stale list is easy to spot */
  scannedAt: Date | null;
  /** Set when the live site sends the saved scan instead of running one (CALCULATIONS §1.2) */
  savedAsOf: string | null;
  start: () => Promise<void>;
  stop: () => void;
};

/**
 * Runs the Nikkei scan through /api/screener and collects rows as they stream in.
 * A stream, not a TanStack query: rows arrive one by one over 2–3 minutes and the user can stop it.
 */
export function useScreenerScan(): ScreenerScan {
  const [results, setResults] = useState<ScreenerResult[]>([]);
  const [processed, setProcessed] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [done, setDone] = useState(false);
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [scannedAt, setScannedAt] = useState<Date | null>(null);
  const [savedAsOf, setSavedAsOf] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const start = useCallback(async () => {
    setResults([]);
    setProcessed(0);
    setDone(false);
    setFatalError(null);
    setScannedAt(new Date());
    setSavedAsOf(null);
    setScanning(true);
    abortRef.current = new AbortController();

    try {
      const response = await fetch('/api/screener', { signal: abortRef.current.signal });
      if (!response.body) {
        throw new Error('No response body');
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done: streamDone, value } = await reader.read();
        if (streamDone) {
          break;
        }
        const { events, rest } = splitScreenerEvents(buffer + decoder.decode(value, { stream: true }));
        buffer = rest;
        for (const event of events) {
          if (event.type === 'saved') {
            setSavedAsOf(event.savedAsOf);
          } else if (event.type === 'done') {
            setDone(true);
            setFatalError(event.fatalError);
          } else {
            setProcessed(event.processed);
            setResults((prev) => [...prev, event.row]);
          }
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        setFatalError(err.message);
      }
    } finally {
      setScanning(false);
    }
  }, []);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    setScanning(false);
  }, []);

  return { results, processed, scanning, done, fatalError, scannedAt, savedAsOf, start, stop };
}
