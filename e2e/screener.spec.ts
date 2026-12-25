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

test('a live scan where most stocks lack a figure shows the missing-field warning', async ({ page }) => {
  const fields = { revenue: false, netIncome: true, operatingCashFlow: true, capex: true, equity: true, shares: true, eps: true, analystEstimate: true, priceHistory: true };
  const rows = (scan.results as object[]).slice(0, 60).map((r, i) => `data: ${JSON.stringify({ ...r, fields, processed: i + 1, total: 60 })}\n\n`);
  await page.route('**/api/screener', (route) =>
    route.fulfill({ contentType: 'text/event-stream', body: rows.join('') + `data: ${JSON.stringify({ done: true, total: 60 })}\n\n` })
  );
  await page.goto('/screener');
  await page.getByRole('button', { name: en.scrRunNew }).click();
  await expect(page.getByText(en.scrFieldsTitle)).toBeVisible();
  await expect(page.getByText(en.scrFieldsLine.replace('{field}', en.covRevenue).replace('{have}', '0').replace('{of}', '60'))).toBeVisible();
});

test('the saved scan shows no missing-field warning', async ({ page }) => {
  await page.goto('/screener');
  await expect(page.getByText(showing(1, Math.min(25, total), total))).toBeVisible();
  await expect(page.getByText(en.scrFieldsTitle)).toHaveCount(0);
});
