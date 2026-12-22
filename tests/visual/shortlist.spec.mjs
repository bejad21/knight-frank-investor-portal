import { expect, test } from '@playwright/test';

// Behaviour of the Shortlist page as an investor would use it, in design A.
const BASKET = ['brightport-fulfilment-hub', 'elbe-crossdock-park', 'corredor-henares-logistics-park'];

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => { throw e; });
  page.on('console', (m) => { if (m.type() === 'error') throw new Error(m.text()); });
});

test('the two tabs switch panels and keep the choice in the address', async ({ page }) => {
  await page.goto('/a/shortlist');
  await expect(page.locator('#pp-saved')).toBeVisible();
  await page.getByRole('tab', { name: /^Compare/ }).click();
  await expect(page.locator('#pp-compare')).toBeVisible();
  await expect(page.locator('#pp-saved')).toBeHidden();
  await expect(page).toHaveURL(/tab=compare/);
});

test('the account page holds the profile, the mandate and the activity, and old shortlist links follow them', async ({ page }) => {
  await page.goto('/a/account');
  await expect(page.locator('#pp-profile')).toBeVisible();
  await page.getByRole('tab', { name: /^Mandate/ }).click();
  await expect(page.locator('#pp-mand')).toBeVisible();
  await expect(page).toHaveURL(/account\?tab=mand/);
  await page.getByRole('tab', { name: /^Activity/ }).click();
  await expect(page.locator('#pp-act')).toBeVisible();
  await page.goto('/a/shortlist?tab=act');
  await expect(page).toHaveURL(/account\?tab=act/);
});

test('changing the mandate updates the qualifying count and the funnel', async ({ page }) => {
  await page.goto('/a/account?tab=mand');
  const q = page.locator('.mq b');
  const freehold = page.getByRole('button', { name: 'Freehold only' });
  const strict = await q.innerText();
  await page.getByRole('button', { name: 'Any', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Any', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => Number(await q.innerText())).toBeGreaterThanOrEqual(Number(strict));
  await freehold.click();
  await expect(freehold).toHaveAttribute('aria-pressed', 'true');
  await expect(q).toHaveText(strict);
  await expect(page.locator('.funnel li.all b')).toHaveText(strict);
});
test('compare reads against a reference, which can be changed, and an investment can be removed', async ({ page }) => {
  await page.goto('/a/shortlist?tab=compare');
  await page.evaluate((b) => localStorage.setItem('kfm:cmp', JSON.stringify(b)), BASKET);
  await page.reload();
  await expect(page.locator('.cp-card')).toHaveCount(3);
  await expect(page.locator('.cp-lead h3')).toContainText('Brightport');
  await page.locator('[data-cplead="elbe-crossdock-park"]').click();
  await expect(page.locator('.cp-lead h3')).toContainText('Elbe');
  await page.locator('.cp-card [data-uncmp="corredor-henares-logistics-park"]').click();
  await expect(page.locator('.cp-card')).toHaveCount(2);
});

test('the comparison downloads as a PDF', async ({ page }) => {
  await page.goto('/a/shortlist?tab=compare');
  await page.evaluate((b) => localStorage.setItem('kfm:cmp', JSON.stringify(b)), BASKET);
  await page.reload();
  const dl = page.waitForEvent('download');
  await page.locator('[data-cmppdf]').click();
  expect((await dl).suggestedFilename()).toBe('knight-frank-comparison.pdf');
});
