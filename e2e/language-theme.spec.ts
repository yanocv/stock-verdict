import { en, expect, messages, test, useLocale } from './fixtures';

test.describe('Languages', () => {
  for (const locale of ['ja', 'pt'] as const) {
    const m = messages(locale);

    test(`the ${locale.toUpperCase()} button switches the page`, async ({ page }) => {
      await page.goto('/');
      await page.getByRole('group', { name: en.switchLanguage }).first().getByRole('button', { name: locale.toUpperCase() }).click();
      await expect(page.getByRole('button', { name: m.searchCheck, exact: true })).toBeVisible();
    });

    // The guard fails the test on any hydration warning in the console
    for (const url of ['/', '/?ticker=7203.T', '/screener', '/how-it-works', '/simulator']) {
      test(`${locale.toUpperCase()} ${url} loads without hydration warnings`, async ({ page }) => {
        await useLocale(page, locale);
        await page.goto(url);
        await expect(page.getByRole('group', { name: m.switchLanguage }).first().getByRole('button', { name: locale.toUpperCase() })).toHaveAttribute('aria-pressed', 'true');
        await page.waitForLoadState('networkidle');
      });
    }
  }
});

test('the dark theme button switches and is remembered after reload', async ({ page }) => {
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).not.toHaveClass(/\bdark\b/);
  await page.getByRole('button', { name: en.themeDark }).first().click();
  await expect(html).toHaveClass(/\bdark\b/);
  await page.reload();
  await expect(html).toHaveClass(/\bdark\b/);
});
