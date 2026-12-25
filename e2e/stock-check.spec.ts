import { en, expect, type MessageKey, savedStock, test } from './fixtures';

const TICKER = '7203.T';
const saved = savedStock(TICKER)!;
const { verdict, overview } = saved.analysis;
const yen = (v: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: overview.currency, maximumFractionDigits: 0 }).format(v);

test.describe('Stock check', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`/?ticker=${TICKER}`);
    await expect(page.getByRole('heading', { name: overview.name }).first()).toBeVisible();
  });

  test('the verdict panel shows the pill, score, fair value and exit plan', async ({ page }) => {
    await expect(page.getByText(en.recommendationWait, { exact: true }).first()).toBeVisible();
    await expect(page.getByText(new RegExp(`Score\\s*${verdict.scores.overall.toFixed(1)}\\s*/10`))).toBeVisible();
    await expect(page.getByText(yen(verdict.fairValue!)).first()).toBeVisible();
    await expect(page.getByText(en.exitPlanHeading)).toBeVisible();
  });

  test('the tabs switch', async ({ page }) => {
    for (const key of ['tabWhyVerdict', 'tabFinancials', 'tabMarketNews', 'tabHowItWorks', 'tabOverview'] satisfies MessageKey[]) {
      const tab = page.getByRole('tab', { name: en[key] });
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
    }
  });

  test('the Financials tab shows the value measures', async ({ page }) => {
    await page.getByRole('tab', { name: en.tabFinancials }).click();
    await expect(page.getByText(en.vmTitle)).toBeVisible();
    await expect(page.getByText(en.vmFcfYield)).toBeVisible();
    await expect(page.getByText(en.vmNote)).toBeVisible();
  });

  test('Simulate this trade fills in the simulator', async ({ page }) => {
    await page.getByRole('link', { name: en.panelSimulate }).click();
    await expect(page).toHaveURL(/\/simulator\?/);
    await expect(page.getByLabel(en.simBuyLabel)).not.toHaveValue('');
  });

  test('the watchlist button saves in this browser', async ({ page }) => {
    await expect(page.getByText(en.panelWatchlistLocal)).toBeVisible();
    await page.getByRole('button', { name: en.wlAdd }).click();
    await expect(page.getByRole('button', { name: en.wlWatching })).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(page.getByRole('button', { name: en.wlWatching })).toHaveAttribute('aria-pressed', 'true');
  });
});
