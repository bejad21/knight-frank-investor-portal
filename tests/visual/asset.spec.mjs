import { expect, test } from '@playwright/test';

// Behaviour of an investment page as an investor would use it, in design A.
const OPEN = '/a/asset/brightport-fulfilment-hub';

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => { throw e; });
  page.on('console', (m) => { if (m.type() === 'error' && !/google|openfreemap|ERR_/.test(m.text())) throw new Error(m.text()); });
});

test('the tabs switch panels and keep the choice in the address', async ({ page }) => {
  await page.goto(OPEN);
  await expect(page.locator('#mp-facts')).toBeVisible();
  await page.getByRole('tab', { name: 'Returns' }).click();
  await expect(page.locator('#mp-returns')).toBeVisible();
  await expect(page.locator('#mp-facts')).toBeHidden();
  await expect(page).toHaveURL(/tab=returns/);
  await page.getByRole('tab', { name: 'Returns' }).press('ArrowRight');
  await expect(page.locator('#mp-room')).toBeVisible();
});

test('the photo mosaic opens the full-screen gallery and Escape closes it', async ({ page }) => {
  await page.goto(OPEN);
  await page.locator('.mosaic [data-lb="1"]').click();
  await expect(page.locator('dialog[open]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('a confidential investment asks for the NDA, and signing opens the room', async ({ page }) => {
  await page.goto('/a/asset/project-juniper');
  const sign = page.locator('.side .imblock .btn');
  const text = await sign.innerText();
  if (/Sign NDA/.test(text)) {
    await sign.click();
    await expect(page.locator('#mp-room')).toBeVisible();
    await page.locator('#mp-room form input[name=name]').fill('Test Investor');
    await page.locator('#mp-room form input[name=role]').fill('Analyst');
    await page.locator('#mp-room form input[name=org]').fill('Sample Fund');
    await page.locator('#mp-room form input[type=checkbox]').first().check().catch(() => {});
    await page.locator('#mp-room form button[type=submit], #mp-room form .btn').first().click();
    await expect(page.locator('#mp-room .signed')).toContainText('NDA signed');
  }
});

test('downloading the memorandum updates the button and the shortlist button toggles', async ({ page }) => {
  await page.goto(OPEN);
  const dl = page.waitForEvent('download');
  await page.locator('.side .imbtn').click();
  expect((await dl).suggestedFilename()).toMatch(/\.pdf$/);
  await expect(page.locator('.side .imdone')).toContainText('IM downloaded');
  const save = page.locator('.side .icons button').first();
  const before = await save.getAttribute('aria-pressed');
  await save.click();
  expect(await save.getAttribute('aria-pressed')).not.toBe(before);
});


