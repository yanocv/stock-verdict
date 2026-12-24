import { en, expect, test } from './fixtures';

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
