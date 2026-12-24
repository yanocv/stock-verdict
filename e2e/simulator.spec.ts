import { en, expect, test } from './fixtures';

test('Simulator: Fill in an example gives the known result and the NISA comparison', async ({ page }) => {
  await page.goto('/simulator');
  await page.getByRole('button', { name: en.simExampleButton }).click();
  await expect(page.getByText('+¥44,624').first()).toBeVisible();
  await expect(page.getByText(/NISA account/).first()).toBeVisible();
});
