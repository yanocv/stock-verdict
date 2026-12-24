import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests (#53): the main flows in a real browser against a production
 * build (`next build` + `next start`), so a stale dev cache can't hide or fake a
 * bug. Every /api call the page makes is answered from the saved demo data in
 * e2e/fixtures.ts: no live Yahoo, no AI, no verdict-log writes.
 */
const PORT = 3200;
const CI = Boolean(process.env.CI);

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  workers: CI ? 2 : undefined,
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    // E2E_SKIP_BUILD=1 reuses the last build (quicker reruns)
    command: process.env.E2E_SKIP_BUILD ? `npx next start -p ${PORT}` : `npx next build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 300_000,
    reuseExistingServer: !CI,
    // Nothing server-side should need a key; keep the AI out even if .env.local has one
    env: { ANTHROPIC_API_KEY: '' },
  },
});
