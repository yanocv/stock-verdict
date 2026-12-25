import { defineConfig } from 'vitest/config';
import path from 'path';

/**
 * `npm run edinet-check` (EDINET vs Yahoo, CALCULATIONS §2.3): live EDINET
 * and Yahoo data, kept out of the normal test run.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/scripts/edinetCheck.run.ts'],
    testTimeout: 60 * 60_000,
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
      // Marker that fails outside the Next server build; tests and scripts run on the server.
      'server-only': path.resolve(import.meta.dirname, './node_modules/server-only/empty.js'),
    },
  },
});
