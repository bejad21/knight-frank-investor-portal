import { test, expect } from '@playwright/test';

test('root, short links and gateway behave', async ({ request }) => {
  expect((await request.get('/ai/health')).status()).toBe(200);
  const bad = await request.post('/ai/chat', { headers: { origin: 'https://evil.example' }, data: { task: 'agent', question: 'x', messages: [] } });
  expect(bad.status()).toBe(403);
  expect((await request.get('/area?lat=1&lon=1&cc=GB')).status()).toBe(404);
  for (const d of ['/a', '/b', '/c']) expect((await request.get(d)).status()).toBe(200);
});

