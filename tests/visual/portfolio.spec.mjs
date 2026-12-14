import { expect, test } from '@playwright/test';

// Behaviour of the Portfolio page as an investor would use it, in design A.
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => { throw e; });
  page.on('console', (m) => { if (m.type() === 'error') throw new Error(m.text()); });
});

test('the five tabs switch panels and keep the choice in the address', async ({ page }) => {
  await page.goto('/a/portfolio');
  await expect(page.locator('#pp-perf')).toBeVisible();
  for (const [name, id, url] of [['Income and leases', 'lease', 'lease'], ['Exposure', 'exp', 'exp'], ['Your mandate', 'mand', 'mand'], ['Holdings', 'hold', 'hold']]) {
    await page.getByRole('tab', { name }).click();
    await expect(page.locator(`#pp-${id}`)).toBeVisible();
    await expect(page.locator('#pp-perf')).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`tab=${url}`));
  }
});

test('adding a shortlisted investment shows before and after, and Clear undoes it', async ({ page }) => {
  await page.goto('/a/portfolio?tab=exp');
  await page.evaluate(() => localStorage.setItem('kfm:saved', JSON.stringify(['brightport-fulfilment-hub'])));
  await page.reload();
  await expect(page.locator('.sentence')).toHaveCount(0);
  await page.locator('.with .dd-b').click();
  await page.getByRole('option', { name: /Brightport/ }).click();
  await expect(page.locator('.sentence')).toBeVisible();
  await expect(page.locator('.ledger small', { hasText: /^to / }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page.locator('.sentence')).toHaveCount(0);
});

test('the holdings table flags weak cells, and the report downloads as a PDF', async ({ page }) => {
  await page.goto('/a/portfolio?tab=hold');
  await expect(page.locator('#pp-hold tbody tr')).toHaveCount(8);
  expect(await page.locator('#pp-hold td.flag').count()).toBeGreaterThan(0);
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('[data-pfpdf]').click()]);
  expect(file.suggestedFilename()).toBe('knight-frank-portfolio-report.pdf');
});

test('changing the display currency restates the figures', async ({ page }) => {
  await page.goto('/a/portfolio');
  const before = await page.locator('.ledger dd').nth(1).innerText();
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('kfm:settings') || '{}'); s.cur = 'GBP'; localStorage.setItem('kfm:settings', JSON.stringify(s)); });
  await page.reload();
  await expect(page.locator('.ledger dd').nth(1)).not.toHaveText(before);
});
