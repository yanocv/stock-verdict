import type { Page } from '@playwright/test';
import { en, expect, savedStock, test } from './fixtures';

/** Two stocks with saved checks (data/demo), so the chosen one opens without Yahoo */
const SUGGESTIONS = [
  { ticker: '7203.T', name: 'Toyota Motor Corporation', exchange: 'Tokyo', type: 'EQUITY' },
  { ticker: '6762.T', name: 'TDK Corporation', exchange: 'Tokyo', type: 'EQUITY' },
];

test.describe('Header search (every page but Home)', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(/\/api\/search(\?|$)/, (route) => route.fulfill({ json: SUGGESTIONS }));
    await page.goto('/screener');
  });

  const box = (page: Page) => page.getByRole('combobox', { name: en.navSearch, exact: true });

  test('suggests while typing; a click opens that stock and empties the box', async ({ page }) => {
    await box(page).fill('toyo');
    await page.getByRole('option', { name: /Toyota Motor Corporation/ }).click();
    await expect(page).toHaveURL(/\/\?ticker=7203\.T$/);
    await expect(page.getByRole('heading', { name: savedStock('7203.T')!.analysis.overview.name }).first()).toBeVisible();
    await expect(box(page)).toHaveValue('');
  });

  test('Enter on a company name opens the top suggestion, not a ticker made of the name', async ({ page }) => {
    await box(page).fill('Toyota');
    await expect(page.getByRole('option').first()).toBeVisible();
    await box(page).press('Enter');
    await expect(page).toHaveURL(/\/\?ticker=7203\.T$/);
  });

  test('the arrow keys move the highlight, and Enter opens the highlighted row', async ({ page }) => {
    await box(page).fill('t');
    await expect(page.getByRole('option')).toHaveCount(2);
    await box(page).press('ArrowDown');
    await expect(page.getByRole('option', { name: /TDK/ })).toHaveAttribute('aria-selected', 'true');
    await box(page).press('Enter');
    await expect(page).toHaveURL(/\/\?ticker=6762\.T$/);
  });

  test('a symbol that is not allowed shows the error and opens nothing', async ({ page }) => {
    await box(page).fill('AAPL$');
    await box(page).press('Enter');
    await expect(page.getByText(en.searchInvalid.replace('{symbol}', '$'))).toBeVisible();
    await expect(page).toHaveURL(/\/screener$/);
  });
});
