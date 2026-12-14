import { expect, test } from '@playwright/test';

// Behaviour of the Profile and Team pages as an investor would use them, in design A.
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => { throw e; });
  page.on('console', (m) => { if (m.type() === 'error') throw new Error(m.text()); });
});

test('invalid details show errors next to the field and block saving', async ({ page }) => {
  await page.goto('/a/profile', { waitUntil: 'networkidle' });
  await page.locator('[name=email]').fill('not-an-email');
  await page.locator('[name=phone]').fill('abc');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('[name=email] + .err')).toContainText('Check the email address');
  await expect(page.locator('[name=phone] + .err')).toContainText('Use digits');
  await expect(page.locator('[name=email]')).toBeFocused();
});

test('saved changes persist, reach the header, and discard restores them', async ({ page }) => {
  await page.goto('/a/profile', { waitUntil: 'networkidle' });
  await page.locator('[name=contact]').fill('Elena Vance-Hart');
  await page.getByRole('radio', { name: 'WhatsApp' }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Saved just now.')).toBeVisible();
  await page.reload();
  await expect(page.locator('[name=contact]')).toHaveValue('Elena Vance-Hart');
  await expect(page.getByRole('radio', { name: 'WhatsApp' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.pname b')).toHaveText('Elena Vance-Hart');
  await page.locator('[name=contact]').fill('Someone Else');
  await page.getByRole('button', { name: 'Discard changes' }).click();
  await expect(page.locator('[name=contact]')).toHaveValue('Elena Vance-Hart');
});

test('a bad file is refused with a plain message', async ({ page }) => {
  await page.goto('/a/profile', { waitUntil: 'networkidle' });
  await page.locator('#pfile').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(page.getByText('Use a JPG, PNG or WebP picture.')).toBeVisible();
});

test('the team page lists the team and the Call channel copies the number', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/a/team');
  await expect(page.locator('.ptable tbody tr')).toHaveCount(4);
  await page.locator('.ch', { hasText: 'Call' }).click();
  await expect(page.locator('.ch.copied small')).toHaveText('Copied to clipboard');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^\+44 7700 9001/);
});

