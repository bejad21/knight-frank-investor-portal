import { expect, test } from '@playwright/test';

// What designs B and C do their own way, plus the two motions all designs share.
let errors;
test.beforeEach(({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
});
test.afterEach(() => expect(errors).toEqual([]));

test('B: the hero tabs swap assets for regions, and a tile opens that search', async ({ page }) => {
  await page.goto('/b/home', { waitUntil: 'networkidle' });
  await expect(page.locator('.hx')).not.toHaveClass(/hx-pre/);
  await page.getByRole('tab', { name: 'Region' }).click();
  await expect(page.locator('#hx-region')).toBeVisible();
  await expect(page.locator('#hx-asset')).toBeHidden();
  await page.locator('#hx-region a[data-k="r:europe"]').hover();
  await expect(page.locator('#cap')).toContainText('Europe.');
  await page.locator('#hx-region a[data-k="r:europe"]').click();
  await expect(page).toHaveURL(/\/b\/search\?region=europe/);
});

test('B: the tabs answer the arrow keys', async ({ page }) => {
  await page.goto('/b/home', { waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: 'Asset' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Region' })).toHaveAttribute('aria-selected', 'true');
});

test('C: pointing at a line changes the photograph and its caption, and View opens that search', async ({ page }) => {
  await page.goto('/c/home', { waitUntil: 'networkidle' });
  await expect(page.locator('.ix')).not.toHaveClass(/ix-pre/);
  await page.locator('#ix-asset a[data-k="s:retail"]').hover();
  await expect(page.locator('#ix-lb')).toContainText('Retail.');
  await expect(page.locator('.ix-frame img.ix-cur')).toHaveAttribute('data-k', 's:retail');
  await page.locator('#ix-open').click();
  await expect(page).toHaveURL(/\/c\/search\?sector=retail/);
});

for (const [design, card] of [['b', 'kc-clear'], ['c', 'kc-ledger']]) {
  test(`${design.toUpperCase()}: a card can be shortlisted and put into compare`, async ({ page }) => {
    await page.goto(`/${design}/search?view=cards`, { waitUntil: 'networkidle' });
    const first = page.locator(`.cards .${card}`).first();
    const save = first.locator('.kc-save');
    const was = await save.getAttribute('aria-pressed');
    await save.click();
    await expect(save).toHaveAttribute('aria-pressed', was === 'true' ? 'false' : 'true');
    await first.locator('.kc-cmp').click();
    await expect(first.locator('.kc-cmp')).toHaveAttribute('aria-pressed', 'true');
  });
}

test('B: the heading dropdowns filter the list', async ({ page }) => {
  await page.goto('/b/search?view=cards', { waitUntil: 'networkidle' });
  await page.locator('.where .dd.big .dd-b').first().click();
  await page.locator('.dd-list li[data-v="hotels"]').click();
  await expect(page).toHaveURL(/sector=hotels/);
  await expect(page.locator('.where .dd.big .dd-b').first()).toContainText('Hotels');
});

test('the toggle thumb follows the choice and only a move to another page animates', async ({ page }) => {
  await page.goto('/a/search?view=cards', { waitUntil: 'networkidle' });
  const seg = page.locator('.sum .seg[aria-label="View results as"]');
  await expect(seg).toHaveClass(/has-thumb/);
  const before = await seg.locator('.seg-thumb').getAttribute('style');
  await seg.getByRole('button', { name: 'Table' }).click();
  await expect.poll(() => seg.locator('.seg-thumb').getAttribute('style')).not.toBe(before);
  await expect(page.locator('html')).not.toHaveAttribute('data-nav', /.*/);
  await page.locator('header').getByRole('link', { name: 'Portfolio' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-nav', '');
});
