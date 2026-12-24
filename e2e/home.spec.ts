import { en, expect, savedStock, test } from './fixtures';

const VERDICT_KEY = { BUY: 'recommendationBuy', WAIT: 'recommendationWait', AVOID: 'recommendationAvoid' } as const;

test.describe('Home', () => {
  test('loads with the search, the markets card and the Try chips', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('combobox', { name: en.searchPlaceholder })).toBeVisible();
    await expect(page.getByRole('button', { name: en.searchCheck, exact: true })).toBeVisible();
    await expect(page.getByText('Nikkei 225').first()).toBeVisible();
  });

  for (const [label, ticker] of [['7203', '7203.T'], ['6762', '6762.T'], ['4751', '4751.T'], ['AAPL', 'AAPL']] as const) {
    test(`Try chip ${label} leads to a verdict`, async ({ page }) => {
      const saved = savedStock(ticker)!;
      const word = en[VERDICT_KEY[saved.analysis.verdict.recommendation]];
      await page.goto('/');
      await page.getByRole('button', { name: new RegExp(`^${label}`) }).click();
      await expect(page).toHaveURL(new RegExp(`ticker=${ticker.replace('.', '\\.')}`));
      await expect(page.getByText(word, { exact: true }).first()).toBeVisible();
      await expect(page.getByRole('heading', { name: saved.analysis.overview.name }).first()).toBeVisible();
    });
  }

  test('an unknown ticker shows the Stock not found state', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('combobox', { name: en.searchPlaceholder }).fill('ZZZZQ');
    await page.getByRole('button', { name: en.searchCheck, exact: true }).click();
    await expect(page.getByText(en.stockErrNotFoundCode)).toBeVisible();
  });
});
