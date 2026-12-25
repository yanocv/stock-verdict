import { expect, test } from './fixtures';

const PAGES = ['/', '/?ticker=7203.T', '/screener', '/how-it-works', '/simulator', '/legal', '/no-such-page'];

for (const width of [390, 1440]) {
  for (const url of PAGES) {
    test(`no sideways scroll at ${width} px on ${url}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(url);
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
}
