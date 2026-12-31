import { en, expect, savedStock, test } from './fixtures';

test('How it works: the exit plan example says when the plan does not fit a buy at the saved price', async ({ page }) => {
  // The worked example is the saved 7011.T; the note shows exactly when its price is at or over take-profit 1
  const { overview, decisionPrice, verdict } = savedStock('7011.T')!.analysis;
  const takeProfit1 = verdict.exitLevels!.takeProfit1;
  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: overview.currency, maximumFractionDigits: 0 }).format(takeProfit1);
  await page.goto('/how-it-works');
  await expect(page.getByRole('heading', { name: en.hiwExitTitle })).toBeVisible();
  await expect(page.getByText(en.exitNotApplicable.replace('{value}', money))).toHaveCount(decisionPrice.price >= takeProfit1 ? 1 : 0);
});

test('How it works: Show formulas toggles the formula boxes', async ({ page }) => {
  await page.goto('/how-it-works');
  const boxes = page.getByTestId('formula-box');
  await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();
  await expect(boxes).toHaveCount(0);
  await page.getByRole('switch', { name: en.hiwShowFormulas }).click();
  await expect(boxes.first()).toBeVisible();
  await page.getByRole('switch', { name: en.hiwShowFormulas }).click();
  await expect(boxes).toHaveCount(0);
});
