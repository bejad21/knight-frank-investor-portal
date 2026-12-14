import { expect, test } from '@playwright/test';

// The shared dialog, as an investor meets it from an investment page.
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => { throw e; });
  page.on('console', (m) => { if (m.type() === 'error') throw new Error(m.text()); });
});

test('a message is sent from an investment, confirmed, and kept under Activity', async ({ page }) => {
  await page.goto('/a/asset/brightport-fulfilment-hub', { waitUntil: 'networkidle' });
  await page.locator('.side [data-dialog="enquire"]').click();
  const dlg = page.locator('dialog#dlg');
  await expect(dlg).toBeVisible();
  await expect(dlg.locator('.ch')).toHaveCount(3);
  await expect(dlg.locator('.from dd').first()).toHaveText('Elena Vance');
  await dlg.locator('textarea').fill('Is the vendor open to a sale and leaseback?');
  await dlg.getByRole('button', { name: 'Send message' }).click();
  await expect(dlg).toBeHidden();
  await expect(page.locator('#toast')).toContainText('Message sent to');
  await page.goto('/a/shortlist?tab=act', { waitUntil: 'networkidle' });
  await expect(page.getByText('Is the vendor open to a sale and leaseback?')).toBeVisible();
});

test('Cancel and Escape close the dialog without sending anything', async ({ page }) => {
  await page.goto('/a/asset/brightport-fulfilment-hub', { waitUntil: 'networkidle' });
  const dlg = page.locator('dialog#dlg');
  await page.locator('.side [data-dialog="enquire"]').click();
  await dlg.getByRole('button', { name: 'Cancel' }).click();
  await expect(dlg).toBeHidden();
  await page.locator('.side [data-dialog="enquire"]').click();
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('kfm:enquiries'))).toBeNull();
});

test('registering a requirement carries the current search into the message', async ({ page }) => {
  await page.goto('/a/search?region=europe&sector=offices&minY=9.9&view=cards', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Register this requirement' }).click();
  await expect(page.locator('dialog#dlg textarea')).not.toHaveValue('');
  await page.locator('dialog#dlg').getByRole('button', { name: 'Register requirement' }).click();
  await expect(page.locator('#toast')).toContainText('Requirement registered');
});
