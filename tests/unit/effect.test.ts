/** "What would this do to my portfolio?" must be answered from the records, with the AI model down, and agree with the portfolio page. */
import { beforeAll, describe, expect, it } from 'vitest';
import { createEngine } from '@/features/assistant/engine.generated';
import { assistantEnv, type Answer } from '@/features/assistant/env';
import { ALL, bySlug, DEFAULT_MANDATE } from '@/lib/domain';
import { effectOnPortfolio } from '@/lib/effect';
import { portfolioModel } from '@/lib/portfolio';

const memory = new Map<string, string>();
let path = '/home';
Object.assign(globalThis, {
  window: {
    location: { port: '3000' },
    localStorage: { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) },
    dispatchEvent: () => true,
    fetch: () => Promise.resolve({ ok: false, status: 404 }),
  },
});

const fm = (usd: number) => { const m = Math.round(usd / 1e5) / 10; return m >= 1000 ? `$${(m / 1000).toFixed(2)}bn` : `$${m}m`; };
const pc = (x: number) => `${x.toFixed(1)}%`;

/** The before and after figures the portfolio page shows when this one investment is added. */
function expected(slug: string) {
  const m = portfolioModel([slug], DEFAULT_MANDATE, slug);
  return [
    `from ${fm(m.tot)} to ${fm(m.nTot)}`,
    `Yield on value: ${pc((m.inc / m.tot) * 100)} to ${pc((m.nInc / m.nTot) * 100)}`,
    `${m.wault.toFixed(1)} to ${m.nWault.toFixed(1)} years`,
  ];
}

describe('the effect of a purchase on the portfolio', () => {
  let engine: ReturnType<typeof createEngine>;
  const ask = async (q: string, at = '/home') => {
    path = at;
    engine.refresh();
    return (await engine.agent.ask(q, [])) as Answer;
  };
  beforeAll(() => { engine = createEngine(assistantEnv(() => path, () => {})); });

  it('answers for the investment whose page is open, however "portfolio" is spelt', async () => {
    const a = await ask('How will this investment change or effect my portofolio?', '/asset/albion-wharf');
    expect(a.via).toBe('tools');
    expect(a.text).toContain('Albion Wharf');
    for (const line of expected('albion-wharf')) expect(a.text).toContain(line);
  });

  it('answers for the three investments just listed', async () => {
    const found = await ask('Show me the three highest yielding offices in the UK');
    const names = (found.list as Array<{ name: string }>).map((p) => p.name);
    expect(names).toHaveLength(3);
    const a = await ask('How will those 3 investments affect my portfolio?');
    for (const n of names) expect(a.text).toContain(n);
    expect(a.text).toMatch(/from \$[\d.]+(m|bn) to \$[\d.]+(m|bn)/);
    expect(a.text).toContain('UK:');
  });

  it('answers for an investment named in the question, and for the shortlist', async () => {
    const named = await ask('How would adding Falcon Square Offices change my portfolio?');
    for (const line of expected('falcon-square-offices')) expect(named.text).toContain(line);
    const list = await ask('What would my shortlist do to my portfolio?');
    for (const slug of ['brightport-fulfilment-hub', 'elbe-crossdock-park', 'corredor-henares-logistics-park']) expect(list.text).toContain(bySlug(slug)!.name);
  });

  it('says so when a record has no price, and leaves questions about what is owned alone', async () => {
    const poa = ALL.find((p) => !p.asking_price)!;
    const a = await ask('How would this change my portfolio?', `/asset/${poa.slug}`);
    expect(a.text).toContain('cannot be worked out');
    const owned = await ask('Which of my holdings has the weakest return?');
    expect(owned.text).not.toContain('would take your portfolio');
  });

  it('gives the listing page question box the same figures as the assistant', async () => {
    for (const p of ALL) {
      const a = await ask('How will this investment change my portfolio?', `/asset/${p.slug}`);
      // The box shows the same sentences as one paragraph.
      const paragraph = a.text.split('\n').map((l) => (l.startsWith('- ') ? `${l.slice(2)}.` : l)).join(' ');
      expect(effectOnPortfolio(p, DEFAULT_MANDATE), p.slug).toBe(paragraph);
    }
  }, 60_000);
});
