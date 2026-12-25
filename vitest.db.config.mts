import { defineConfig } from 'vitest/config';
import path from 'path';

/** `npm run db:copy`: copies the old SQLite file into Postgres once (docs/DATABASE.md §5). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/scripts/dbCopy.run.ts'],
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
