import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.mjs',
  timeout: 60000,
  workers: 1,
  reporter: [['list']],
  globalSetup: './tests/auth.mjs',
  use: { baseURL: process.env.SITE_URL || 'http://127.0.0.1:3000', storageState: 'tests/.auth/state.json', ...devices['Desktop Chrome'] },
});
