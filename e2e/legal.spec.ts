import { en, expect, test } from './fixtures';

test.describe('Terms and privacy (#29)', () => {
  test('the footer links open each part of the legal page', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('contentinfo').getByRole('link', { name: en.footerPrivacy }).click();
    await expect(page).toHaveURL(/\/legal#privacy$/);
    await expect(page.getByRole('heading', { level: 2, name: en.legalPrivacyTitle })).toBeInViewport();

    await page.getByRole('contentinfo').getByRole('link', { name: en.footerTerms }).click();
    await expect(page).toHaveURL(/\/legal#terms$/);
    await expect(page.getByRole('heading', { level: 2, name: en.legalTermsTitle })).toBeInViewport();
  });

  test('shows both parts, the effective date and the contact link', async ({ page }) => {
    await page.goto('/legal');
    await expect(page.getByRole('heading', { level: 1, name: en.legalTitle })).toBeVisible();
    await expect(page.getByText(/^Effective \d{4}-\d{2}-\d{2}$/)).toBeVisible();
    await expect(page.getByRole('heading', { level: 3 })).toHaveCount(15);
    await expect(page.getByRole('link', { name: /open an issue/ })).toHaveAttribute('href', /github\.com\/.+\/issues/);
  });
});
