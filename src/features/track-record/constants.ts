/** The benchmark's name; the same in every language */
export const BENCHMARK_NAME = 'TOPIX';

/** Message key for each reason the track record API refuses a request */
export const TRACK_ERROR_KEYS: Record<string, string> = {
  unavailable: 'apiErrUnavailable',
  not_found: 'apiErrNotFound',
  server: 'apiErrServer',
};
