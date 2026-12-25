import { defineConfig } from 'vitest/config';
import path from 'path';

/**
 * `npm run snapshot`: runs only the verdict snapshot runner (live Yahoo
 * data, about 2–3 minutes for the Nikkei 225). Kept out of the normal test
 * run. Standalone, not merged with vitest.config.mts: mergeConfig would
 * concatenate the `include` lists and run every test too.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/scripts/verdictSnapshot.run.ts'],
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
