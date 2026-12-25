import { defineConfig } from 'vitest/config';
import path from 'path';

/** `npm run db:copy` (old SQLite file → Postgres) and `npm run db:push` (local Postgres → Neon), each once, and `npm run db:schema` (tables with the owner's login); docs/DATABASE.md §5. Each npm script passes its file name as a filter. */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/scripts/dbCopy.run.ts', 'src/scripts/dbPush.run.ts', 'src/scripts/dbSchema.run.ts'],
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
