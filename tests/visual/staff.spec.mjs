import { expect, test } from '@playwright/test';
import { STAFF } from '../auth.mjs';

// The staff desk used as a member of staff would use it, in design A. Nothing outside this machine is reached:
// the address search and the map are answered here.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACgAAAAeCAYAAABe3VzdAAAAa0lEQVR4AezSQQrAIAxEUdv737lNDhAQ/rjyg650hvDIu9b6wrfqcqcHzLUdaHJAiqqgglSA5t1BBakAzbuDClIBmncHFaQCNN87+FRJ8lZd7vSAubYDTQ5IUW8RpE5zXsHZZu9FwT2n+dcPAAD//zD0uQkAAAAGSURBVAMAhikUPT8KZKIAAAAASUVORK5CYII=', 'base64');
test.use({ storageState: STAFF });
const BERLIN = { name: 'Friedrichstraße', display_name: 'Friedrichstraße, Mitte, Berlin, Germany', lat: '52.5076', lon: '13.3904', address: { city: 'Berlin', country: 'Germany', country_code: 'de' } };

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('https://nominatim.openstreetmap.org/**', (r) => r.fulfill({ json: r.request().url().includes('/reverse') ? BERLIN : [BERLIN] }));
  await page.route('https://tiles.openfreemap.org/**', (r) => r.fulfill({ json: { version: 8, sources: {}, layers: [] } }));
});
test.afterEach(() => expect(errors).toEqual([]));

const step = async (page, key) => {
  await page.locator(`.admsteps button[data-step="${key}"]`).click();
  await expect(page.locator(`#adm-${key}`)).toHaveClass(/cur/);
};
const openNew = async (page) => {
  await page.goto('/a/admin/new', { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: 'Add an investment' })).toBeVisible();
};

test('a new listing is published, shows to investors and survives a reload', async ({ page }) => {
  await openNew(page);
  await page.getByRole('button', { name: 'Fill with sample details' }).click();
  await expect(page.locator('.meter b')).toHaveText('6 of 6 parts complete');
  await step(page, 'publish');
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Published' })).toContainText('Project Linden is live');
  await page.getByRole('link', { name: 'View as investor' }).click();
  await expect(page).toHaveURL(/\/a\/asset\/project-linden/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Project Linden');
  // Confidential: neither the real name nor the occupier may reach the investor's page.
  await expect(page.locator('#main')).not.toContainText('Linden Tower');
  await expect(page.locator('#main')).not.toContainText('Financial services tenant');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Project Linden');
  await page.goto('/a/search?q=Linden&view=cards', { waitUntil: 'networkidle' });
  await expect(page.locator('#main')).toContainText('Project Linden');
});

test('an unfinished listing cannot be published, and a draft stays hidden from investors', async ({ page }) => {
  await openNew(page);
  await step(page, 'publish');
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.locator('#adm-basics')).toHaveClass(/cur/);
  await expect(page.locator('#adm-basics .err:visible').first()).toBeVisible();

  await page.locator('[data-af=name]').fill('Quiet Draft House');
  await step(page, 'publish');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('dialog', { name: 'Saved' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to investments' }).click();
  await expect(page.locator('tr[data-row="quiet-draft-house"]')).toBeVisible();
  await page.goto('/a/asset/quiet-draft-house', { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: 'That investment is not available' })).toBeVisible();
});

test('a draft is deleted only on the second press', async ({ page }) => {
  await openNew(page);
  await page.locator('[data-af=name]').fill('Short Lived');
  await step(page, 'publish');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await page.getByRole('link', { name: 'Back to investments' }).click();
  const row = page.locator('tr[data-row="short-lived"]');
  await row.locator('button.danger').click();
  await expect(row.locator('button.danger')).toContainText('Delete for good?');
  await row.locator('button.danger').click();
  await expect(row).toHaveCount(0);
});

test('archiving hides a listing from investors and Undo brings it back', async ({ page }) => {
  await page.goto('/a/admin?q=Brightport', { waitUntil: 'networkidle' });
  const row = page.locator('tr[data-row="brightport-fulfilment-hub"]');
  await row.locator('[data-tip="Archive"]').click();
  await expect(row).toHaveClass(/st-archived/);
  await page.locator('#admsnack').getByRole('button', { name: 'Undo' }).click();
  await expect(row).toHaveClass(/st-live/);

  await row.locator('[data-tip="Archive"]').click();
  await page.goto('/a/asset/brightport-fulfilment-hub', { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: 'That investment is not available' })).toBeVisible();
});

test('confidentiality can be switched from the list and undone', async ({ page }) => {
  await page.goto('/a/admin?q=Brightport', { waitUntil: 'networkidle' });
  const row = page.locator('tr[data-row="brightport-fulfilment-hub"]');
  const before = await row.locator('.c-vis').innerText();
  await row.locator('.acts button[aria-pressed]').click();
  await expect(row.locator('.c-vis')).not.toHaveText(before);
  await page.locator('#admsnack').getByRole('button', { name: 'Undo' }).click();
  await expect(row.locator('.c-vis')).toHaveText(before);
});

test('an edited price reaches the investor page', async ({ page }) => {
  await page.goto('/a/admin/edit/brightport-fulfilment-hub', { waitUntil: 'networkidle' });
  await step(page, 'metrics');
  await page.locator('[data-af=asking_price]').fill('123000000');
  await step(page, 'publish');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page).toHaveURL(/\/a\/admin\?s=live/);
  await expect(page.locator('#admsnack')).toContainText('is live');
  await page.locator('#admsnack').getByRole('link', { name: 'View as investor' }).click();
  await expect(page.locator('#main')).toContainText('123m');
});

test('photographs and the memorandum can be added from files, and wrong files are refused', async ({ page }) => {
  await openNew(page);
  await step(page, 'photos');
  await page.locator('#adm-photos input[type=file]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
  await expect(page.getByText('Those files are not pictures')).toBeVisible();
  await page.locator('#adm-photos input[type=file]').setInputFiles([
    { name: 'one.png', mimeType: 'image/png', buffer: PNG },
    { name: 'two.png', mimeType: 'image/png', buffer: PNG },
  ]);
  await expect(page.locator('.phgrid li')).toHaveCount(2);
  await page.getByRole('button', { name: 'Make photograph 2 the cover' }).click();
  await page.getByRole('button', { name: 'Remove photograph 2' }).click();
  await expect(page.locator('.phgrid li')).toHaveCount(1);

  await step(page, 'docs');
  await page.locator('#adm-docs input[type=file]').setInputFiles({ name: 'memo.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
  await expect(page.locator('.imrow b')).toHaveText('memo.pdf');
  await page.locator('.imrow button').click();
  await expect(page.locator('.imrow')).toHaveCount(0);
});

test('the address search sets the country, city and region, and explains a short link', async ({ page }) => {
  await openNew(page);
  await step(page, 'place');
  await page.locator('#geoq').fill('https://maps.app.goo.gl/abc');
  await page.getByRole('button', { name: 'Find', exact: true }).click();
  await expect(page.locator('.geomsg')).toContainText('short link');
  await page.locator('#geoq').fill('Friedrichstrasse Berlin');
  await page.getByRole('button', { name: 'Find', exact: true }).click();
  await page.locator('.geores li').first().click();
  await expect(page.locator('.geomsg')).toContainText('Region set to Europe');
  await expect(page.locator('[data-af=city]')).toHaveValue('Berlin');
  await expect(page.locator('[data-af=country]')).toHaveValue('Germany');
  await expect(page.locator('input[data-af=region][value=europe]')).toBeChecked();
  await expect(page.locator('.geomap .maplibregl-marker')).toBeVisible();
});

test('Start again clears the form, and Ctrl K reaches the staff desk', async ({ page }) => {
  await openNew(page);
  await page.getByRole('button', { name: 'Fill with sample details' }).click();
  await page.getByRole('button', { name: 'Start again' }).click();
  await expect(page.locator('[data-af=name]')).toHaveValue('');
  await page.keyboard.press('Control+k');
  await page.keyboard.type('staff desk');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/a\/admin$/);
  await expect(page.getByRole('heading', { name: 'Investments', level: 1 })).toBeVisible();
});
