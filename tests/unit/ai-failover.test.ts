import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

type Core = { handle: (b: Record<string, unknown>) => Promise<{ status: number; json: Record<string, unknown> }> };
let core: Core;
const seen: string[] = [];

function stub(reply: (key: string) => number) {
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
    const key = String((init.headers as Record<string, string>).Authorization).replace('Bearer ', '');
    if (!/chat\/completions/.test(String(_url))) return new Response(JSON.stringify({ data: [] }), { status: 200 });
    seen.push(key);
    const status = reply(key);
    return status === 200
      ? new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }), { status: 200 })
      : new Response('{}', { status });
  }));
}

beforeAll(async () => {
  process.env.AI_PROVIDER = 'nvidia';
  process.env.NVIDIA_API_KEY_1 = 'test-key-one';
  process.env.NVIDIA_API_KEY_2 = 'test-key-two';
  core = (await import('../../src/server/ai/ai-core.mjs')) as unknown as Core;
});
afterEach(() => { seen.length = 0; vi.unstubAllGlobals(); });

const ask = () => core.handle({ task: 'answer', question: 'Which investments yield above 7 percent?', facts: {} });

describe('AI key failover', () => {
  it('uses the first key when it works', async () => {
    stub(() => 200);
    const r = await ask();
    expect(r.json.text).toBe('ok');
    expect(seen).toEqual(['test-key-one']);
  });
  it.each([401, 403, 429, 503])('moves to the second key when the first answers %i', async (status) => {
    stub((k) => (k === 'test-key-one' ? status : 200));
    const r = await ask();
    expect(r.json.text).toBe('ok');
    expect(seen).toEqual(['test-key-one', 'test-key-two']);
  });
  it('gives up with an error when both keys are refused', async () => {
    stub(() => 401);
    await expect(ask()).rejects.toThrow();
  });
});
