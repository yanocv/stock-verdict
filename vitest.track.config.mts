import { defineConfig } from 'vitest/config';
import path from 'path';

/**
 * `npm run cohort`, `npm run track-record` (TOPIX track record,
 * CALCULATIONS §12) and `npm run backtest` (§13): live Yahoo data, kept out of the normal test run.
 * Each npm script passes its file name as a filter.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/scripts/trackCohort.run.ts', 'src/scripts/trackRecord.run.ts', 'src/scripts/backtest.run.ts'],
    testTimeout: 30 * 60_000,
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
      // Marker that fails outside the Next server build; tests and scripts run on the server.
      'server-only': path.resolve(import.meta.dirname, './node_modules/server-only/empty.js'),
    },
  },
});
