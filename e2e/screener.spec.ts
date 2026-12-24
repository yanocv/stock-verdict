import { readFileSync } from 'node:fs';
import path from 'node:path';
import { en, expect, test } from './fixtures';

const scan = JSON.parse(readFileSync(path.join(__dirname, '..', 'data', 'demo', 'screener.json'), 'utf-8')) as {
  results: { recommendation: string }[];
};
const total = scan.results.length;
const buys = scan.results.filter((r) => r.recommendation === 'BUY').length;
const showing = (from: number, to: number, count: number) => new RegExp(`Showing ${from}.${to} of ${count}`);

test.describe('Screener', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/screener');
    await expect(page.getByText(showing(1, Math.min(25, total), total))).toBeVisible();
  });

  test('opens on the saved scan with Run a new scan offered', async ({ page }) => {
    await expect(page.getByRole('button', { name: en.scrRunNew })).toBeVisible();
    await expect(page.getByRole('row')).toHaveCount(26);
  });

  test('the verdict filter narrows the table', async ({ page }) => {
    await page.getByRole('group', { name: en.scrFilterVerdict }).getByRole('button', { name: `${en.recommendationBuy} ${buys}` }).click();
    await expect(page.getByText(showing(1, buys, buys))).toBeVisible();
  });

  test('the industry menu narrows the table', async ({ page }) => {
    await page.getByRole('combobox', { name: en.scrFilterSector }).click();
    await page.getByRole('option').nth(1).click();
    await expect(page.getByText(new RegExp(`of ${total}$`))).toHaveCount(0);
    await expect(page.getByText(/Showing 1.\d+ of \d+/)).toBeVisible();
  });

  test('paging moves through the results', async ({ page }) => {
    await page.getByRole('button', { name: en.scrPageNext }).click();
    await expect(page.getByText(showing(26, Math.min(50, total), total))).toBeVisible();
    await page.getByRole('button', { name: en.scrPagePrev }).click();
    await expect(page.getByText(showing(1, 25, total))).toBeVisible();
  });
});
