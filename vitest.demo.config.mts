import { defineConfig } from 'vitest/config';
import path from 'path';

/**
 * `npm run demo-snapshot`: refreshes the saved demo data in data/demo/
 * (live Yahoo data, about 2–3 minutes). Kept out of the normal test run.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/scripts/demoSnapshot.run.ts'],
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
