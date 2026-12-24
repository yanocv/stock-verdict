import { en, expect, test } from './fixtures';

test('an unknown URL shows the 404 screen with Go to Home', async ({ page }) => {
  const res = await page.goto('/no-such-page');
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: en.notFoundTitle })).toBeVisible();
  await page.getByRole('link', { name: en.goHome }).click();
  await expect(page).toHaveURL(/\/$/);
});
