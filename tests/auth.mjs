// Signs in once as the demo investor and once as staff, through the real sign-in page, and keeps both sessions for the
// tests. Account syncing is switched off in that saved state, so that one test's shortlist is not handed to the next;
// supabase.spec.mjs switches it on.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

export const STATE = path.resolve('tests/.auth/state.json');
export const STAFF = path.resolve('tests/.auth/staff.json');

const password = (key) => fs.readFileSync('.env.local', 'utf8').match(new RegExp(`^${key}=(.*)$`, 'm'))?.[1].trim().replace(/^["']|["']$/g, '');

export default async function signIn() {
  const site = process.env.SITE_URL || 'http://127.0.0.1:3000';
  const browser = await chromium.launch();
  try {
    for (const [file, staff] of [[STATE, false], [STAFF, true]]) {
      const context = await browser.newContext();
      const page = await context.newPage();
      await page.goto(`${site}/a`, { waitUntil: 'networkidle' });
      await page.getByLabel('Email').fill(staff ? 'admin@sample.kf' : 'investor@sample.kf');
      await page.getByLabel('Password').fill(password(staff ? 'DEMO_ADMIN_PASSWORD' : 'DEMO_INVESTOR_PASSWORD'));
      await page.getByRole('button', { name: 'Sign in' }).click();
      await page.waitForURL(/\/a\/home/);
      const { cookies } = await context.storageState();
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify({ cookies, origins: [{ origin: new URL(site).origin, localStorage: [{ name: 'kfm:nosync', value: '1' }] }] }));
      await context.close();
    }
  } finally {
    await browser.close();
  }
}
