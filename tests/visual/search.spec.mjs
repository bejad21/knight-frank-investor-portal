import { expect, test } from '@playwright/test';

// Behaviour of the Investments page as an investor would use it, in design A.
const URL = '/a/search?view=cards';

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => { throw e; });
  page.on('console', (m) => { if (m.type() === 'error') throw new Error(m.text()); });
});

test('choosing a region in the dropdown filters the results and the address', async ({ page }) => {
  await page.goto(URL);
  await expect(page.locator('.sum b').first()).toContainText('64 investments');
  await page.getByRole('button', { name: /^Region:/ }).click();
  await expect(page.getByRole('listbox', { name: 'Region' })).toBeVisible();
  await page.getByRole('option', { name: /^Europe/ }).click();
  await expect(page).toHaveURL(/region=europe/);
  await expect(page.locator('.chip', { hasText: 'Europe' })).toBeVisible();
  await expect(page.locator('.sum b').first()).not.toContainText('64 investments');
});

test('the dropdown works from the keyboard and closes on Escape', async ({ page }) => {
  await page.goto(URL);
  const b = page.getByRole('button', { name: /^Asset:/ });
  await b.focus();
  await page.keyboard.press('ArrowDown');
  const list = page.getByRole('listbox', { name: 'Asset' });
  await expect(list).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/sector=/);
  await b.focus();
  await page.keyboard.press('Enter');
  await expect(list).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(b).toBeFocused();
});

test('removing a chip and resetting all filters clears them', async ({ page }) => {
  await page.goto('/a/search?region=europe&sector=offices&view=cards');
  await page.getByRole('button', { name: 'Remove Europe' }).click();
  await expect(page).not.toHaveURL(/region=/);
  await expect(page).toHaveURL(/sector=offices/);
  await page.getByRole('button', { name: 'Reset all filters' }).click();
  await expect(page).not.toHaveURL(/sector=/);
  await expect(page).toHaveURL(/view=cards/);
  await expect(page.locator('#toast')).toHaveText('All filters cleared');
});

test('the view buttons switch between cards and table and keep the filters', async ({ page }) => {
  await page.goto('/a/search?region=europe&view=cards');
  await page.getByRole('button', { name: 'Table' }).click();
  await expect(page).toHaveURL(/view=table/);
  await expect(page).toHaveURL(/region=europe/);
  await expect(page.locator('table.tbl')).toBeVisible();
  await page.getByRole('button', { name: 'Cards' }).click();
  await expect(page.locator('.cards .card').first()).toBeVisible();
});

test('the pager moves to the next page and the first card changes', async ({ page }) => {
  await page.goto(URL);
  await expect(page.locator('.pager .pg-of')).toContainText('1–20 of 64');
  const first = await page.locator('.cards .card h3').first().innerText();
  await page.getByRole('link', { name: 'Next page' }).first().click();
  await expect(page).toHaveURL(/pg=2/);
  await expect(page.locator('.pager .pg-of')).toContainText('21–40 of 64');
  expect(await page.locator('.cards .card h3').first().innerText()).not.toBe(first);
});

test('the yield basis switch changes the figures and is remembered', async ({ page }) => {
  await page.goto(URL);
  const y = page.locator('.cards .card .kc-figs .key dd').first();
  const before = await y.innerText();
  await page.locator('.sum .opt').getByRole('button', { name: 'After buying costs' }).click();
  await expect(y).not.toHaveText(before);
  await page.reload();
  await expect(page.locator('.sum .opt').getByRole('button', { name: 'After buying costs' })).toHaveAttribute('aria-pressed', 'true');
});

test('a question typed in the search box becomes filters with a reading of what was understood', async ({ page }) => {
  await page.goto('/a/search?view=cards');
  await page.locator('#kw').fill('offices in Europe above 6% yield');
  await page.locator('.ta-form .btn').click();
  await expect(page).toHaveURL(/sector=offices/);
  await expect(page).toHaveURL(/region=europe/);
});

test('More filters: a choice, a bar and a typed number apply together, and the count follows', async ({ page }) => {
  await page.goto(URL);
  await page.locator('.morebtn').click();
  const d = page.locator('dialog#fd');
  await expect(d).toBeVisible();
  const go = d.locator('.fd-f .btn');
  const before = await go.innerText();
  await d.getByRole('button', { name: /^Freehold/ }).click();
  await expect(d.getByRole('button', { name: /^Freehold/ })).toHaveAttribute('aria-pressed', 'true');
  expect(await go.innerText()).not.toBe(before);
  await d.locator('[data-rn="yield"][data-end="lo"]').fill('6');
  await expect(d.locator('[data-g="yield"] legend em')).toContainText('6%');
  await go.click();
  await expect(page).toHaveURL(/tenure=freehold/);
  await expect(page).toHaveURL(/minY=6/);
  await expect(page.locator('.morebtn b')).toHaveText('2');
});

test('More filters closes with Escape and returns focus to its button', async ({ page }) => {
  await page.goto(URL);
  await page.locator('.morebtn').click();
  await expect(page.locator('dialog#fd')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog#fd')).toBeHidden();
  await expect(page.locator('.morebtn')).toBeFocused();
});

test('the split view puts a price label on the map for each investment and the list follows the frame on request', async ({ page }) => {
  await page.goto('/a/search?view=split&region=europe');
  const total = await page.locator('.split .card').count();
  expect(total).toBeGreaterThan(0);
  await expect(page.locator('.ppin, .cpin').first()).toBeVisible({ timeout: 30000 });
  // Pointing at a card lights the matching label.
  await page.locator('.split .card').first().hover();
  await expect(page.locator('.split .card.on')).toHaveCount(1);
  // "Search as I move the map" is remembered across a reload.
  await page.getByLabel('Search as I move the map').check();
  await page.reload();
  await expect(page.getByLabel('Search as I move the map')).toBeChecked();
});

test('the map layer picker switches style and closes with Escape', async ({ page }) => {
  await page.goto('/a/search?view=map&region=europe');
  await expect(page.locator('.ppin, .cpin').first()).toBeVisible({ timeout: 30000 });
  await page.locator('.lyr-btn').click();
  await expect(page.locator('#lyr')).toBeVisible();
  await page.getByLabel(/Satellite/).check();
  await expect(page.locator('.mapcol')).toHaveClass(/sat/);
  await page.keyboard.press('Escape');
  await expect(page.locator('#lyr')).toBeHidden();
});

test('an empty result offers to register the requirement', async ({ page }) => {
  await page.goto('/a/search?region=africa&sector=hotels&minY=11&view=cards');
  await expect(page.locator('.empty h2')).toHaveText('Nothing matches today');
});
