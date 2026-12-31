import { en, expect, type MessageKey, savedStock, test, VERDICT_KEY } from './fixtures';

const TICKER = '7203.T';
const saved = savedStock(TICKER)!;
const { verdict, overview } = saved.analysis;
const yen = (v: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: overview.currency, maximumFractionDigits: 0 }).format(v);
/** Each lens card is a group named by its heading */
const LENS_NAMES = { buffett: 'Buffett', graham: 'Graham', lynch: 'Lynch' } as const;

test.describe('Stock check', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`/?ticker=${TICKER}`);
    await expect(page.getByRole('heading', { name: overview.name }).first()).toBeVisible();
  });

  test('the verdict panel shows the pill, score, fair value and exit plan', async ({ page }) => {
    await expect(page.getByText(en[VERDICT_KEY[verdict.recommendation]], { exact: true }).first()).toBeVisible();
    await expect(page.getByText(new RegExp(`Score\\s*${verdict.scores.overall.toFixed(1)}\\s*/10`))).toBeVisible();
    await expect(page.getByText(yen(verdict.fairValue!)).first()).toBeVisible();
    await expect(page.getByText(en.exitPlanHeading)).toBeVisible();
    // The saved price is under take-profit 1, so the plan's levels show
    await expect(page.getByText(en.exitRestLabel, { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: en.panelSimulate })).toHaveAttribute('href', /sell=/);
  });

  test('each investor lens card shows its own verdict and how many checks passed', async ({ page }) => {
    for (const [lens, name] of Object.entries(LENS_NAMES) as [keyof typeof LENS_NAMES, string][]) {
      const lensVerdict = saved.analysis.investorVerdicts[lens];
      const passed = lensVerdict.checks.filter((c) => c.passed).length;
      const card = page.getByRole('group', { name });
      await expect(card.getByText(en[VERDICT_KEY[lensVerdict.recommendation]], { exact: true })).toBeVisible();
      await expect(card.getByText(en.lensChecksCount.replace('{passed}', String(passed)).replace('{total}', String(lensVerdict.checks.length)))).toBeVisible();
    }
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

test.describe('Stock check with the price over take-profit 1', () => {
  test('the exit plan gives way to a note, and the simulator gets no sell price', async ({ page }) => {
    const takeProfit1 = verdict.exitLevels!.takeProfit1;
    await page.route('**/api/stock/*', (route) =>
      route.fulfill({
        json: {
          ...saved.analysis,
          decisionPrice: { ...saved.analysis.decisionPrice, price: Math.round(takeProfit1 * 1.2) },
          aiNarrative: null,
          aiNarrativeFailed: false,
          savedAsOf: saved.savedAt,
        },
      })
    );
    await page.goto(`/?ticker=${TICKER}`);
    await expect(page.getByText(en.exitPlanHeading)).toBeVisible();
    await expect(page.getByText(en.exitNotApplicable.replace('{value}', yen(takeProfit1)))).toBeVisible();
    await expect(page.getByText(en.exitRestLabel, { exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: en.panelSimulate })).not.toHaveAttribute('href', /sell=/);
  });
});

test.describe('Stock check with the split model on', () => {
  test('Why this verdict shows the three scores and the gates that held it down', async ({ page }) => {
    // The saved verdict comes from today's model; give it a split result, as the engine would with split.enabled
    const caps = [{ gate: '5', to: 'WAIT', reason: 'Expectations 9.0 of 10: the price already assumes good news' }];
    await page.route('**/api/stock/*', (route) =>
      route.fulfill({
        json: {
          ...saved.analysis,
          verdict: { ...saved.analysis.verdict, split: { quality: 6.3, value: 8, expectations: 9, overall: 5.9 }, caps },
          aiNarrative: null,
          aiNarrativeFailed: false,
          savedAsOf: saved.savedAt,
        },
      })
    );
    await page.goto(`/?ticker=${TICKER}`);
    await page.getByRole('tab', { name: en.tabWhyVerdict }).click();
    await expect(page.getByText(en.splitTitle)).toBeVisible();
    await expect(page.getByText(en.splitExpectations, { exact: true })).toBeVisible();
    await expect(page.getByText(en.capGate5, { exact: true })).toBeVisible();
    await expect(page.getByText(caps[0]!.reason, { exact: false })).toBeVisible();
    // The six-weight formula belongs to today's model, not to the blended overall
    await expect(page.getByText(en.overallFormulaTitle)).toHaveCount(0);
  });

  test('today\'s model shows no split card', async ({ page }) => {
    await page.goto(`/?ticker=${TICKER}`);
    await page.getByRole('tab', { name: en.tabWhyVerdict }).click();
    await expect(page.getByText(en.overallFormulaTitle)).toBeVisible();
    await expect(page.getByText(en.splitTitle)).toHaveCount(0);
  });
});
