import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    environment: 'happy-dom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'json-summary', 'html'],
      // Every source file counts, also those no test imports (components are covered by the Playwright tests)
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/**/*.fixtures.ts', 'src/scripts/**', 'src/lib/db/testDb.ts', 'src/types/**', 'src/**/*.d.ts'],
      // A floor just under today's (2026-12-26: lines 61.8%, statements 63.1%, branches 61.7%, functions 56.7%): raise it, never lower it
      thresholds: { lines: 61, statements: 62, branches: 61, functions: 56 },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
      // Marker that fails outside the Next server build; tests and scripts run on the server.
      'server-only': path.resolve(import.meta.dirname, './node_modules/server-only/empty.js'),
    },
  },
});
