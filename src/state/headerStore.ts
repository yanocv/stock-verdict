import { create } from 'zustand';

interface HeaderState {
  /** Home is showing a stock check (/?ticker=): the header keeps its search box there */
  stockCheck: boolean;
}

/**
 * What the page tells the header. Set by Home after it mounts, so the server
 * and the first client render agree (false) and nothing in the header waits on
 * the URL while the page hydrates.
 */
export const useHeaderStore = create<HeaderState>(() => ({ stockCheck: false }));
