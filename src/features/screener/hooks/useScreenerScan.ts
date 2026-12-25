'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ScreenerResult } from '@/lib/screener/screenerRow';
import type { SavedScan } from '@/lib/demo/savedData';
import { NIKKEI_UNIVERSE } from '@/lib/screener/nikkeiUniverse';
import { splitScreenerEvents } from './screenerStream';

export type ScreenerScan = {
  results: ScreenerResult[];
  processed: number;
  /** Stocks in this scan (225 for a live scan, the saved scan's own count otherwise) */
  total: number;
  scanning: boolean;
  done: boolean;
  /**
   * Why the scan ended early, or null: 'busy' (too many new scans from this
   * address; the saved scan is shown again), 'stopped' (the server broke off),
   * 'cut' (the stream ended without its last event: a time limit, a crash, an
   * error page), 'server' (the request failed).
   */
  fatalError: string | null;
  /** When the results on screen were produced, so a stale list is easy to spot */
  scannedAt: Date | null;
  /** Set when the live site sends the saved scan instead of running one (CALCULATIONS §1.2) */
  savedAsOf: string | null;
  start: () => Promise<void>;
  stop: () => void;
  /** Show the saved scan again (instant, no network); stops a running scan */
  loadSaved: () => void;
};

/**
 * Runs the Nikkei scan through /api/screener and collects rows as they stream in.
 * A stream, not a TanStack query: rows arrive one by one over 2–3 minutes and the user can stop it.
 * Starts on the saved scan when there is one (read on the server), so the page is never empty.
 * Leaving the page stops the request, so the server can stop the scan.
 */
export function useScreenerScan(saved: SavedScan | null = null): ScreenerScan {
  const [results, setResults] = useState<ScreenerResult[]>(saved?.results ?? []);
  const [processed, setProcessed] = useState(saved?.results.length ?? 0);
  const [total, setTotal] = useState(saved?.results.length ?? NIKKEI_UNIVERSE.length);
  const [scanning, setScanning] = useState(false);
  const [done, setDone] = useState(saved !== null);
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [scannedAt, setScannedAt] = useState<Date | null>(null);
  const [savedAsOf, setSavedAsOf] = useState<string | null>(saved?.takenAt ?? null);
  const abortRef = useRef<AbortController | null>(null);

  // Leaving the page ends the request (the server stops a scan nobody is watching)
  useEffect(() => () => abortRef.current?.abort(), []);

  const showSaved = useCallback(() => {
    if (!saved) {
      return;
    }
    setResults(saved.results);
    setProcessed(saved.results.length);
    setTotal(saved.results.length);
    setDone(true);
    setScannedAt(null);
    setSavedAsOf(saved.takenAt);
  }, [saved]);

  const start = useCallback(async () => {
    abortRef.current?.abort();
    setResults([]);
    setProcessed(0);
    setTotal(NIKKEI_UNIVERSE.length);
    setDone(false);
    setFatalError(null);
    setScannedAt(new Date());
    setSavedAsOf(null);
    setScanning(true);
    abortRef.current = new AbortController();

    try {
      const response = await fetch('/api/screener', { signal: abortRef.current.signal });
      if (response.status === 429) {
        // Too many new scans from this address: back to the saved scan, with the reason
        showSaved();
        setFatalError('busy');
        return;
      }
      if (!response.ok || !response.body) {
        setFatalError('server');
        return;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finished = false;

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
            setTotal(event.total ?? NIKKEI_UNIVERSE.length);
          } else if (event.type === 'scanned') {
            setScannedAt(new Date(event.scannedAt));
            setTotal(event.total ?? NIKKEI_UNIVERSE.length);
          } else if (event.type === 'done') {
            finished = true;
            setDone(true);
            setFatalError(event.fatalError);
          } else {
            setProcessed(event.processed);
            setResults((prev) => [...prev, event.row]);
          }
        }
      }
      if (!finished) {
        // Ended without its last event (a time limit, a crash, an error page): the rows so far stay
        setFatalError('cut');
      }
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        setFatalError('server');
      }
    } finally {
      setScanning(false);
    }
  }, [showSaved]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    setScanning(false);
  }, []);

  const loadSaved = useCallback(() => {
    if (!saved) {
      return;
    }
    abortRef.current?.abort();
    setScanning(false);
    setFatalError(null);
    showSaved();
  }, [saved, showSaved]);

  return { results, processed, total, scanning, done, fatalError, scannedAt, savedAsOf, start, stop, loadSaved };
}
