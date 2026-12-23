import { ALL, REGIONS, SECTORS } from './domain';
import { chips, haystack, search, startsWords, type SearchContext } from './search';
import type { Filters, Property } from './types';
import { REGION_WORDS, SECTOR_WORDS, understand } from './understand';

export const TA_SHORT: Record<string, string> = {
  industrial_logistics_dc: 'Industrial & logistics', retail: 'Retail', offices: 'Offices', hotels: 'Hotels', mixed_use: 'Mixed use', other: 'Other',
};
// Extra words that should find a sector, beyond its name.
const TA_WORDS: Record<string, string> = {
  industrial_logistics_dc: 'industrial logistics warehouse data centre',
  retail: 'retail shop mall park high street',
  offices: 'office offices tower',
  hotels: 'hotel hotels resort',
  mixed_use: 'mixed use',
  other: 'care home education healthcare student life science other',
};
const TA_ALIAS: Record<string, string> = { 'United Arab Emirates': 'uae emirates', 'United States': 'usa us america', 'United Kingdom': 'uk britain england' };
const FILLER = ['in', 'the', 'a', 'of', 'and', 'for'];

/** Lower case with accents removed, so "Zürich" is found by "zurich". */
export const taNorm = (s: unknown): string =>
  String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export interface TaResult {
  toks: string[];
  regions: { k: string; n: string; c: number }[];
  countries: { n: string; c: number }[];
  sectors: { k: string; n: string; c: number }[];
  opps: Property[];
}

export function taSearch(q: string): TaResult {
  const toks = taNorm(q).split(/[^a-z0-9]+/).filter((w) => w && !FILLER.includes(w));
  if (!toks.length) return { toks, regions: [], countries: [], sectors: [], opps: [] };
  const starts = (hay: string) => toks.every((k) => hay.split(/[^a-z0-9]+/).some((w) => w.startsWith(k)));
  const regions = REGIONS.filter(([, n]) => starts(taNorm(n))).map(([k, n]) => ({ k, n, c: ALL.filter((p) => p.region === k).length }));
  const regionNames = new Set(regions.map((r) => taNorm(r.n)));
  const lead = (n: string) => taNorm(n).startsWith(toks[0]);
  const countries = [...new Set(ALL.map((p) => p.country))]
    .filter(
      (c) =>
        !regionNames.has(taNorm(c)) &&
        (starts(taNorm(c)) || (TA_ALIAS[c] && toks.length === 1 && TA_ALIAS[c].split(' ').some((w) => w.startsWith(toks[0])))),
    )
    .map((c) => ({ n: c, c: ALL.filter((p) => p.country === c).length }))
    .sort((a, b) => Number(lead(b.n)) - Number(lead(a.n)) || b.c - a.c);
  const sectors = SECTORS.filter(([k, n]) => starts(taNorm(n + ' ' + TA_SHORT[k] + ' ' + TA_WORDS[k]))).map(([k]) => ({
    k, n: TA_SHORT[k], c: ALL.filter((p) => p.asset_class === k).length,
  }));
  const opps = ALL.map((p) => {
    const name = taNorm(p.name);
    if (!startsWords(haystack(p, false), toks)) return null;
    const score =
      (name.startsWith(toks[0]) ? 4 : 0) + (startsWords(p.subtype, toks) ? 3 : 0) + (toks.some((k) => startsWords(name, [k])) ? 2 : 0) + (taNorm(p.city).startsWith(toks[0]) ? 1 : 0);
    return { p, score };
  })
    .filter((x): x is { p: Property; score: number } => x !== null)
    .sort((a, b) => b.score - a.score || (b.p.yield_pct || 0) - (a.p.yield_pct || 0));
  return { toks, regions: regions.slice(0, 3), countries: countries.slice(0, 4), sectors: sectors.slice(0, 3), opps: opps.map((o) => o.p) };
}

// Words that carry no filter of their own. A question made only of these and understood filters is read as a filter.
const TA_FILL = new Set(
  ('in the of a an and or for with than more less most least above over below under at from to up down yielding yield yields percent per cent higher lower greater better plus minimum maximum between exceeding opportunities opportunity investments investment properties property assets asset show me find all any only that are is have has having top best highest lowest cheapest largest biggest smallest income producing freehold leasehold off market confidential nda fully let occupied leased lease term years year yrs wault occupancy sq m million billion mn bn aed eur gbp usd on near').split(' '),
);

export interface Smart { f: Filters; n: number; chips: string[] }

/**
 * Reads "uk office", "hotels yielding 7% or more" or "logistics in europe under 100m" as filters, but only when
 * every word was understood and at least two things were asked for. Otherwise it is a name or place search.
 */
export function taSmart(q: string, ctx: SearchContext, min = 2): Smart | null {
  if (!q.trim()) return null;
  const f = understand(q).f as Record<string, unknown>;
  const has = (...k: string[]) => k.some((x) => f[x] != null && f[x] !== '');
  const dims =
    (has('region', 'country', 'city') ? 1 : 0) + (has('sector') ? 1 : 0) + (has('minY', 'maxY') ? 1 : 0) + (has('minP', 'maxP') ? 1 : 0) +
    (has('minLease', 'maxLease') ? 1 : 0) + (has('minOcc') ? 1 : 0) + (has('tenure') ? 1 : 0) + (has('strategy') ? 1 : 0) +
    (has('income') ? 1 : 0) + (has('conf') ? 1 : 0) + (has('status') ? 1 : 0) + (has('sort') ? 1 : 0);
  if (dims < min) return null;
  let s = ' ' + taNorm(q) + ' ';
  new Set(ALL.flatMap((p) => [taNorm(p.city), taNorm(p.country)])).forEach((n) => { if (n) s = s.split(n).join(' '); });
  [...REGION_WORDS, ...SECTOR_WORDS].forEach(([, re]) => { s = s.replace(new RegExp(`(?:${re.source})[a-z]*`, 'g'), ' '); });
  s = s.replace(/\buae\b|emirates|[€£$]|\d[\d,.]*/g, ' ');
  const strategy = typeof f.strategy === 'string' ? f.strategy.replace(/_/g, ' ') : '';
  if (s.split(/[^a-z]+/).some((w) => w.length > 1 && !TA_FILL.has(w) && !(strategy && strategy.includes(w)))) return null;
  const g = { ...f } as Filters & { q?: string };
  delete g.q;
  const hits = search(g, ctx).hits;
  // Show "London", not "UK + United Kingdom + London".
  const narrow = g.city ? ['region country city', 'country city'] : g.country ? ['region country city'] : [];
  return { f: g, n: hits.length, chips: chips(g).filter((c) => !narrow.includes(c.keys)).map((c) => c.text) };
}

/**
 * The filters typed words stand for, even a single place or asset word such as "uae" or "warehouses", with the
 * number they find. Null means a name or text search.
 */
export function taBest(q: string, ctx: SearchContext): Smart | null {
  const two = taSmart(q, ctx);
  if (two) return two;
  const one = taSmart(q, ctx, 1);
  if (!one || one.f.sub !== 'logistics') return one;
  const f = { ...one.f };
  delete f.sub;
  return { f, n: search(f, ctx).hits.length, chips: chips(f).map((c) => c.text) };
}

export const taSubmit = (q: string, ctx: SearchContext): Filters | null => taBest(q, ctx)?.f ?? null;

export function taTarget(q: string, ctx: SearchContext): Filters {
  const text = q.trim();
  if (!text) return {};
  return taSubmit(text, ctx) ?? { text };
}
