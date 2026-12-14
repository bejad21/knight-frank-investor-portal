import { expect, test } from '@playwright/test';

// The command palette, used from the keyboard as an investor would, in design A.
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => { throw e; });
  page.on('console', (m) => { if (m.type() === 'error') throw new Error(m.text()); });
  await page.goto('/a/home', { waitUntil: 'networkidle' });
});

test('Ctrl K opens it, typing narrows the list and Enter goes there', async ({ page }) => {
  await page.keyboard.press('Control+k');
  const box = page.getByRole('combobox', { name: 'Search the portal' });
  await expect(box).toBeFocused();
  await box.fill('holdings');
  await expect(page.locator('.kf-pal [role=option]').first()).toContainText('Portfolio holdings');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/a\/portfolio\?tab=hold/);
  await expect(page.locator('#pp-hold')).toBeVisible();
  await expect(page.locator('.kf-pal')).toHaveCount(0);
});

test('arrows move the selection and Escape returns focus to the button that opened it', async ({ page }) => {
  const button = page.getByRole('button', { name: 'Search the portal' });
  await button.click();
  await expect(page.locator('#kf-o0')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#kf-o1')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('.kf-pal [role=option]').last()).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(page.locator('.kf-pal')).toHaveCount(0);
  await expect(button).toBeFocused();
});

test('an investment can be found by place, and nonsense says so', async ({ page }) => {
  await page.keyboard.press('Control+k');
  await page.keyboard.type('brightport');
  await expect(page.locator('.kf-pal [role=option]')).toHaveCount(1);
  await page.locator('.kf-pal [role=option]').click();
  await expect(page).toHaveURL(/\/a\/asset\/brightport-fulfilment-hub/);
  await page.keyboard.press('Control+k');
  await page.keyboard.type('zzzz');
  await expect(page.locator('.kf-pal .none')).toContainText('Nothing matches');
});

test('Speak to an advisor opens the message dialog', async ({ page }) => {
  await page.keyboard.press('Control+k');
  await page.keyboard.type('speak advisor');
  await page.keyboard.press('Enter');
  await expect(page.locator('dialog#dlg[open] h2')).toHaveText('Speak to Knight Frank');
});
