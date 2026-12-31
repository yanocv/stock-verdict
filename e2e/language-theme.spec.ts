import { readFileSync } from 'node:fs';
import path from 'node:path';
import { scanHighlights } from '../src/features/home/utils';
import type { ScreenerResult } from '../src/lib/screener/screenerRow';
import { japaneseNameOf } from '../src/lib/search/japaneseNames';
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
    for (const url of ['/', '/?ticker=7203.T', '/screener', '/how-it-works', '/simulator', '/legal']) {
      test(`${locale.toUpperCase()} ${url} loads without hydration warnings`, async ({ page }) => {
        await useLocale(page, locale);
        await page.goto(url);
        await expect(page.getByRole('group', { name: m.switchLanguage }).first().getByRole('button', { name: locale.toUpperCase() })).toHaveAttribute('aria-pressed', 'true');
        await page.waitForLoadState('networkidle');
      });
    }
  }
});

test.describe('Company names on a page in Japanese (CALCULATIONS §7.6)', () => {
  const ja = messages('ja');
  const scan = JSON.parse(readFileSync(path.join(__dirname, '..', 'data', 'demo', 'screener.json'), 'utf-8')) as { results: ScreenerResult[] };

  test.beforeEach(async ({ page }) => {
    await useLocale(page, 'ja');
  });

  test('Home\'s scan cards and Try chips, then the stock check\'s header', async ({ page }) => {
    await page.goto('/');
    const cards = page.getByRole('region', { name: ja.homeScanTitle });
    for (const row of scanHighlights(scan.results)) {
      await expect(cards.getByText(japaneseNameOf(row.ticker)?.name ?? row.name, { exact: true })).toBeVisible();
    }
    await page.getByRole('button', { name: /^7203\s*トヨタ自動車/ }).click();
    await expect(page).toHaveURL(/ticker=7203\.T/);
    await expect(page.getByRole('heading', { level: 1, name: /トヨタ自動車/ })).toBeVisible();
  });

  test('the screener lists and finds companies by their Japanese names and readings', async ({ page }) => {
    await page.goto('/screener');
    await page.getByRole('searchbox', { name: ja.scrFilterQuery }).fill('とよた');
    // トヨタ自動車, and 豊田通商 by its reading (トヨタツウショウ); the header row too
    await expect(page.getByRole('row', { name: /トヨタ自動車/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /豊田通商/ })).toBeVisible();
    await expect(page.getByRole('row')).toHaveCount(3);
  });

  test('search suggestions and How it works\' worked example', async ({ page }) => {
    const yahoo = [
      { ticker: '7203.T', name: 'Toyota Motor Corporation', exchange: 'Tokyo Stock Exchange', type: 'EQUITY' },
      { ticker: 'TM', name: 'Toyota Motor Corporation', exchange: 'NYSE', type: 'EQUITY' },
    ];
    await page.route(/\/api\/search(\?|$)/, (route) => route.fulfill({ json: yahoo }));
    await page.goto('/screener');
    await page.getByRole('combobox', { name: ja.navSearch, exact: true }).fill('toyota');
    await expect(page.getByRole('option', { name: /^7203 トヨタ自動車/ })).toBeVisible();
    // A US listing keeps its name
    await expect(page.getByRole('option', { name: /^TM Toyota Motor Corporation/ })).toBeVisible();

    await page.goto('/how-it-works');
    await expect(page.getByText('7011 三菱重工業').first()).toBeVisible();
  });
});

test.describe('Theme (#45)', () => {
  const button = (choice: string) => `${en.themeTitle}: ${choice}`;

  test('System is the default and follows the device', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    const html = page.locator('html');
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(page.getByRole('button', { name: button(en.themeSystem) })).toBeVisible();
    // The device switches while the page is open
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(html).not.toHaveClass(/\bdark\b/);
  });

  test('a chosen theme overrides the device and is remembered after reload', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    const html = page.locator('html');
    await page.getByRole('button', { name: button(en.themeSystem) }).click();
    await page.getByRole('menuitemradio', { name: en.themeDark }).click();
    await expect(html).toHaveClass(/\bdark\b/);
    await page.reload();
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(page.getByRole('button', { name: button(en.themeDark) })).toBeVisible();
  });

  test('the menu works with the keyboard', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: button(en.themeSystem) }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menuitemradio', { name: new RegExp(en.themeSystem) })).toHaveAttribute('aria-checked', 'true');
    // Focus starts on the first item (Light); one down is Dark
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await expect(page.getByRole('menu')).toHaveCount(0);
  });

  test('the mobile menu has the Light / Dark / System switch', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByRole('button', { name: en.navMenu }).click();
    const group = page.getByRole('group', { name: en.themeTitle });
    await expect(group.getByRole('button', { name: en.themeSystem })).toHaveAttribute('aria-pressed', 'true');
    await group.getByRole('button', { name: en.themeDark }).click();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  });
});
