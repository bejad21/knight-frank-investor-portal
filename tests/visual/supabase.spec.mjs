import { createClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';
import fs from 'node:fs';

// Real sign-in and saved records, against the hosted sample database. Rows made here carry a marker and are removed,
// and the demo investor's saved settings are put back.
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => {
  const i = l.indexOf('=');
  return [l.slice(0, i), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')];
}));
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL;
const PUBLIC = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const MARK = `kf-test-${Date.now()}`;
const quiet = { auth: { persistSession: false, autoRefreshToken: false } };

const service = createClient(URL_, env.SUPABASE_SECRET_KEY, quiet);
const investor = createClient(URL_, PUBLIC, quiet);
let userId;
let before;
let requestsBefore;

test.describe.configure({ mode: 'serial' });
test.use({ storageState: { cookies: [], origins: [] } });

test.beforeAll(async () => {
  const { data, error } = await investor.auth.signInWithPassword({ email: 'investor@sample.kf', password: env.DEMO_INVESTOR_PASSWORD });
  expect(error).toBeNull();
  userId = data.user.id;
  before = (await service.from('profiles').select('preferences').eq('id', userId).single()).data.preferences;
  requestsBefore = (await service.from('access_requests').select('id').eq('user_id', userId)).data.map((r) => r.id);
});

test.afterAll(async () => {
  await service.from('profiles').update({ preferences: before }).eq('id', userId);
  await service.from('enquiries').delete().eq('user_id', userId).like('message', `%${MARK}%`);
  await service.from('requirements').delete().eq('user_id', userId).like('note', `%${MARK}%`);
  const added = (await service.from('access_requests').select('id').eq('user_id', userId)).data.map((r) => r.id).filter((id) => !requestsBefore.includes(id));
  if (added.length) await service.from('access_requests').delete().in('id', added);
});

const signIn = async (page, design = 'a') => {
  await page.goto(`/${design}`, { waitUntil: 'networkidle' });
  await page.getByLabel('Email').fill('investor@sample.kf');
  await page.getByLabel('Password').fill(env.DEMO_INVESTOR_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(new RegExp(`/${design}/home`));
};

test('a signed-out visitor is sent to sign in, on every design', async ({ page }) => {
  for (const d of ['a', 'b', 'c']) {
    await page.goto(`/${d}/search`);
    await expect(page).toHaveURL(new RegExp(`/${d}$`));
  }
});

test('a wrong password is refused and says so', async ({ page }) => {
  await page.goto('/a', { waitUntil: 'networkidle' });
  await page.getByLabel('Email').fill('investor@sample.kf');
  await page.getByLabel('Password').fill('not-the-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'did not sign you in' })).toBeVisible();
  await expect(page).toHaveURL(/\/a$/);
});

test('signing out closes the pages again', async ({ page }) => {
  await signIn(page, 'b');
  await page.locator('header .mbtn.acct').click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/b$/);
  await page.goto('/b/home');
  await expect(page).toHaveURL(/\/b$/);
});

test('a shortlist follows the investor to another browser', async ({ browser }) => {
  const first = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const a = await first.newPage();
  await signIn(a);
  await a.goto('/a/search?view=cards&sector=hotels', { waitUntil: 'networkidle' });
  const save = a.locator('.cards .card .kc-save').first();
  const slug = await a.locator('.cards .card').first().getAttribute('data-s');
  const was = await save.getAttribute('aria-pressed');
  await save.click();
  const now = was === 'true' ? 'false' : 'true';
  await expect(save).toHaveAttribute('aria-pressed', now);
  await expect.poll(async () => {
    const { data } = await service.from('profiles').select('preferences').eq('id', userId).single();
    return JSON.parse(data.preferences?.portal?.saved ?? '[]').includes(slug);
  }, { timeout: 15000 }).toBe(now === 'true');
  await first.close();

  const second = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const b = await second.newPage();
  await signIn(b);
  await b.goto('/a/search?view=cards&sector=hotels', { waitUntil: 'networkidle' });
  await expect(b.locator(`.card[data-s="${slug}"] .kc-save`)).toHaveAttribute('aria-pressed', now);
  await second.close();
});

test('a message, a requirement and an NDA signature reach the database', async ({ page }) => {
  await signIn(page);
  await page.goto('/a/asset/project-juniper', { waitUntil: 'networkidle' });
  await page.locator('.side .btn.ghost:has-text("Speak"), .side [data-dialog="enquire"]').first().click();
  await page.locator('dialog[open] #msg').fill(`Question from a test ${MARK}`);
  await page.locator('dialog[open] button[value="ok"]').click();
  await expect.poll(async () => (await investor.from('enquiries').select('advisor_id, property_id').like('message', `%${MARK}%`)).data.length, { timeout: 15000 }).toBe(1);

  await page.goto('/a/search?region=africa&sector=hotels&maxP=1', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Register this requirement' }).click();
  await page.locator('dialog[open] #msg').fill(`Looking for a hotel ${MARK}`);
  await page.locator('dialog[open] button[value="ok"]').click();
  await expect.poll(async () => (await investor.from('requirements').select('id').like('note', `%${MARK}%`)).data.length, { timeout: 15000 }).toBe(1);

  await page.goto('/a/asset/project-juniper', { waitUntil: 'networkidle' });
  await page.locator('.side .imblock .btn').click();
  const room = page.locator('#mp-room form');
  await room.locator('input[name=name]').fill('Test Investor');
  await room.locator('input[name=role]').fill('Analyst');
  await room.locator('input[name=org]').fill('Sample Fund');
  await room.locator('input[type=checkbox]').check();
  await room.getByRole('button', { name: 'Sign and open the data room' }).click();
  await expect.poll(async () => {
    const { data } = await investor.from('access_requests').select('status, kind, properties!inner(slug)').eq('properties.slug', 'project-juniper').eq('kind', 'nda');
    return data?.map((r) => r.status).join();
  }, { timeout: 15000 }).toBe('pending');
});

test('a change made just before a reload is not lost', async ({ page }) => {
  await signIn(page);
  await page.goto('/a/search?view=cards&sector=hotels', { waitUntil: 'networkidle' });
  const card = page.locator('.cards .card').nth(1);
  const slug = await card.getAttribute('data-s');
  const now = (await card.locator('.kc-save').getAttribute('aria-pressed')) === 'true' ? 'false' : 'true';
  await card.locator('.kc-save').click();
  await page.reload({ waitUntil: 'networkidle' });
  await expect.poll(async () => {
    const { data } = await service.from('profiles').select('preferences').eq('id', userId).single();
    return JSON.parse(data.preferences?.portal?.saved ?? '[]').includes(slug);
  }, { timeout: 15000 }).toBe(now === 'true');
  await expect(page.locator(`.card[data-s="${slug}"] .kc-save`)).toHaveAttribute('aria-pressed', now);
});

test('the listings on the page come from the database', async ({ page }) => {
  const slug = 'albion-wharf';
  const { data: was } = await service.from('properties').select('summary').eq('slug', slug).single();
  await service.from('properties').update({ summary: `Read from the database ${MARK}` }).eq('slug', slug);
  try {
    await signIn(page);
    // Signing in moves to Discover without a full page load, so the listings must arrive with that move.
    await expect(page.locator('a[href*="/asset/"]').first()).toBeVisible();
    await page.goto(`/a/asset/${slug}`, { waitUntil: 'networkidle' });
    await expect(page.getByText(`Read from the database ${MARK}`).first()).toBeVisible();
  } finally {
    await service.from('properties').update({ summary: was.summary }).eq('slug', slug);
  }
});

test('the listings are not built into the files sent to the browser', async () => {
  const dir = '.next/static';
  test.skip(!fs.existsSync(dir), 'needs a production build');
  const sample = JSON.parse(fs.readFileSync('src/data/sample.json', 'utf8')).properties;
  const sent = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(`${dir}/${f}`, 'utf8')).join('');
  expect(sample.filter((p) => sent.includes(p.summary)).map((p) => p.slug)).toEqual([]);
});

test('the AI routes answer only a signed-in visitor', async ({ page, request, baseURL }) => {
  const ask = { headers: { origin: new URL(baseURL).origin }, data: { question: 'offices' } };
  for (const path of ['/ai/chat', '/ai/route']) expect((await request.post(path, ask)).status()).toBe(401);
  await signIn(page);
  expect((await page.request.post('/ai/route', ask)).status()).not.toBe(401);
});

test('the staff desk opens for staff and not for an investor', async ({ page }) => {
  await signIn(page);
  await page.goto('/a/admin', { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: 'The staff desk is for Knight Frank staff' })).toBeVisible();
  await page.locator('main').getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/a$/);
  await page.getByLabel('Email').fill('admin@sample.kf');
  await page.getByLabel('Password').fill(env.DEMO_ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/a\/home/);
  await page.goto('/a/admin', { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: 'The staff desk is for Knight Frank staff' })).toHaveCount(0);
  await expect(page.locator('a[href*="/admin/edit/"]').first()).toBeAttached();
});

test('the keep-alive job refuses a caller without its secret', async ({ request }) => {
  expect((await request.get('/api/keepalive')).status()).toBe(401);
  if (env.CRON_SECRET) expect((await request.get('/api/keepalive', { headers: { authorization: `Bearer ${env.CRON_SECRET}` } })).status()).toBe(204);
});

test('staff changes in this browser survive signing in, and so does the shortlist', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('kfm:nosync', '1');
    localStorage.setItem('kfm:adm', JSON.stringify({ added: [], edits: {}, state: { 'albion-wharf': 'archived' }, log: [] }));
    localStorage.setItem('kfm:saved', JSON.stringify(['brightport-fulfilment-hub', 'elbe-crossdock-park']));
  });
  await signIn(page);
  await page.getByRole('link', { name: 'Investments' }).first().click();
  await expect(page.getByText('63 investments').first()).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('kfm:saved'))).toBe('["brightport-fulfilment-hub","elbe-crossdock-park"]');
});

test('the database withholds what the investor must not have', async () => {
  const anon = createClient(URL_, PUBLIC, quiet);
  const nothing = await anon.from('properties').select('slug');
  expect(nothing.data ?? []).toEqual([]);

  expect((await investor.from('property_secrets').select('*')).data).toEqual([]);
  const promoted = await investor.from('profiles').update({ role: 'admin' }).eq('id', userId);
  expect(promoted.error).not.toBeNull();
  const edited = await investor.from('properties').update({ summary: MARK }).eq('slug', 'project-juniper').select();
  expect(edited.data ?? []).toEqual([]);
  const property = (await investor.from('properties').select('id').eq('slug', 'project-juniper').single()).data;
  const approved = await investor.from('access_requests').insert({ user_id: userId, property_id: property.id, kind: 'nda', status: 'approved' });
  expect(approved.error).not.toBeNull();
});
