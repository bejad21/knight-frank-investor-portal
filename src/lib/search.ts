import { ALL, NEWEST, REGIONS, SECTORS, STRATEGIES, labelOf } from './domain';
import { convert, money, yieldNum } from './money';
import type { Filters, Mandate, Property, Settings } from './types';
import { subLabel, subMatch } from './understand';

export interface Fit {
  /** How many of the five mandate criteria the investment meets. */
  met: number;
  /** One short reason for each criterion it misses. */
  miss: string[];
  usd: number | null;
}

/** Scores an investment against the mandate: regions, sectors, price band, yield and tenure. */
export function fit(p: Property, m: Mandate): Fit {
  const miss: string[] = [];
  const usd = p.asking_price == null ? null : convert(p.asking_price, p.currency, m.cur);
  if (!m.regions.includes(p.region)) miss.push('Outside your regions');
  if (!m.sectors.includes(p.asset_class)) miss.push('Outside your sectors');
  if (usd == null) miss.push('Price on application');
  else if (usd > m.max) miss.push(`${money(usd - m.max, m.cur)} above your maximum`);
  else if (usd < m.min) miss.push(`${money(m.min - usd, m.cur)} below your minimum`);
  if (p.yield_pct == null) miss.push('Yield not disclosed');
  else if (p.yield_pct < m.y) miss.push(`Yield ${(m.y - p.yield_pct).toFixed(1)} points below target`);
  if (m.tenure && p.tenure !== m.tenure) miss.push(p.tenure === 'leasehold' ? 'Leasehold' : 'Freehold');
  return { met: 5 - miss.length, miss, usd };
}

export const daysOld = (p: Property): number =>
  Math.round((new Date(NEWEST + 'T12:00').getTime() - new Date(p.listed_on + 'T12:00').getTime()) / 864e5);

const NUMERIC: ReadonlyArray<keyof Filters> = [
  'minP', 'maxP', 'minY', 'maxY', 'n', 'minOcc', 'maxOcc', 'minLease', 'maxLease', 'minSize', 'maxSize', 'fitMin', 'newDays', 'pg',
];

/** Reads filters from a query string. Numbers that do not parse are dropped rather than becoming NaN. */
export function readFilters(query: URLSearchParams | string): Filters {
  const params = typeof query === 'string' ? new URLSearchParams(query) : query;
  const out: Record<string, string | number> = {};
  params.forEach((v, k) => {
    if ((NUMERIC as string[]).includes(k)) {
      const n = Number(v);
      if (Number.isFinite(n)) out[k] = n;
    } else out[k] = v;
  });
  return out as Filters;
}

/** Drops empty and unparsed values and the page number, so the same search always gives the same address. */
export function cleanFilters(f: Filters): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(f)) {
    if (v === '' || v == null || (typeof v === 'number' && Number.isNaN(v))) continue;
    out[k] = v as string | number;
  }
  delete out.pg;
  return out;
}

export const filtersToQuery = (f: Filters): string => {
  const c = cleanFilters(f);
  return Object.keys(c).length ? '?' + new URLSearchParams(c as Record<string, string>).toString() : '';
};

const STOP = new Set(['in', 'the', 'a', 'of', 'and', 'for']);

export interface SearchContext {
  settings: Settings;
  mandate: Mandate;
  /** Investments whose NDA the investor has agreed to, by slug. */
  ndas: Record<string, unknown>;
}

export interface SearchResult {
  hits: Property[];
  /** Investments left out only because a figure the filter needs is not disclosed. */
  unknown: number;
}

export function search(f: Filters, ctx: SearchContext): SearchResult {
  const { settings, mandate, ndas } = ctx;
  const priceCur = f.pcur || 'USD';
  let unknown = 0;
  let hits = ALL.filter((p) => {
    if (f.region && p.region !== f.region) return false;
    if (f.country && p.country !== f.country) return false;
    if (f.city && p.city !== f.city) return false;
    if (f.sector && p.asset_class !== f.sector) return false;
    if (f.sub && !subMatch(f.sub, p.subtype)) return false;
    if (f.tenure && p.tenure !== f.tenure) return false;
    if (f.strategy && p.strategy !== f.strategy) return false;
    if (f.conf && !p.confidential) return false;
    if (f.status && p.status !== f.status) return false;
    if (f.fitMin && fit(p, mandate).met < f.fitMin) return false;
    if (f.newDays && daysOld(p) > f.newDays) return false;
    if (f.nda) {
      const signed = !!ndas[p.slug];
      if (f.nda === 'open' && p.confidential) return false;
      if (f.nda === 'required' && !(p.confidential && !signed)) return false;
      if (f.nda === 'signed' && !signed) return false;
    }
    if ((f.minSize || f.maxSize) && (p.size_sqm == null || (f.minSize && p.size_sqm < f.minSize) || (f.maxSize && p.size_sqm > f.maxSize))) return false;
    if (((f.minOcc || f.maxOcc) && p.occupancy_pct == null) || ((f.minLease || f.maxLease) && p.wault_years == null)) {
      unknown += 1;
      return false;
    }
    if ((f.minOcc && p.occupancy_pct! < f.minOcc) || (f.maxOcc && p.occupancy_pct! > f.maxOcc) || (f.minLease && p.wault_years! < f.minLease) || (f.maxLease && p.wault_years! > f.maxLease)) return false;
    if (f.text) {
      const hay = `${p.name} ${p.city} ${p.country} ${p.subtype} ${p.ref} ${labelOf(REGIONS, p.region)} ${labelOf(SECTORS, p.asset_class)} ${p.summary}`.toLowerCase();
      const words = f.text.toLowerCase().split(/[\s,]+/).filter((w) => w && !STOP.has(w));
      if (!words.every((w) => hay.includes(w))) return false;
    }
    const price = p.asking_price == null ? null : convert(p.asking_price, p.currency, priceCur) / 1e6;
    const y = yieldNum(p, settings);
    if (price != null && ((f.minP && price < f.minP) || (f.maxP && price > f.maxP))) return false;
    if (y != null && ((f.minY && y < f.minY) || (f.maxY && y > f.maxY))) return false;
    if (((f.minP || f.maxP) && price == null) || ((f.minY || f.maxY) && y == null) || (f.income && p.net_income == null)) {
      unknown += 1;
      return false;
    }
    return true;
  });
  const usd = (p: Property) => fit(p, mandate).usd ?? 0;
  const order: Record<string, (a: Property, b: Property) => number> = {
    fit: (a, b) => fit(b, mandate).met - fit(a, mandate).met || (b.yield_pct ?? 0) - (a.yield_pct ?? 0),
    yield: (a, b) => (yieldNum(b, settings) ?? 0) - (yieldNum(a, settings) ?? 0),
    price: (a, b) => usd(a) - usd(b),
    price_desc: (a, b) => usd(b) - usd(a),
    new: (a, b) => b.listed_on.localeCompare(a.listed_on),
  };
  hits = [...hits].sort(order[f.sort ?? ''] ?? order.fit);
  if (f.n) hits = hits.slice(0, f.n);
  return { hits, unknown };
}

export interface Chip {
  /** Filter keys that clearing the chip removes, space separated. */
  keys: string;
  text: string;
}

const cap = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : '');

/** The removable summary of the active filters shown above the results. */
export function chips(f: Filters): Chip[] {
  const out: Chip[] = [];
  const add = (keys: string, text: string) => out.push({ keys, text });
  const s = (n: number) => money(n * 1e6, f.pcur || 'USD');
  if (f.region) add('region country city', labelOf(REGIONS, f.region));
  if (f.country) add('country city', f.country);
  if (f.city && f.city !== f.country) add('city', f.city);
  if (f.sub) add('sub', cap(subLabel(f.sub)));
  else if (f.sector) add('sector', labelOf(SECTORS, f.sector));
  if (f.minP && f.maxP) add('minP maxP pcur', `${s(f.minP)} to ${s(f.maxP)}`);
  else if (f.minP) add('minP pcur', `From ${s(f.minP)}`);
  else if (f.maxP) add('maxP pcur', `Up to ${s(f.maxP)}`);
  if (f.minY && f.maxY) add('minY maxY', `Yield ${f.minY}% to ${f.maxY}%`);
  else if (f.minY) add('minY', `Yield from ${f.minY}%`);
  else if (f.maxY) add('maxY', `Yield up to ${f.maxY}%`);
  if (f.tenure) add('tenure', cap(f.tenure));
  if (f.strategy) add('strategy', labelOf(STRATEGIES, f.strategy));
  if (f.status) add('status', f.status === 'under_offer' ? 'Under offer' : 'Available only');
  if (f.nda) add('nda', ({ open: 'No NDA needed', required: 'NDA required', signed: 'NDA signed' } as Record<string, string>)[f.nda] || 'NDA');
  if (f.fitMin) add('fitMin', `Meets ${f.fitMin}${f.fitMin >= 5 ? '' : ' or more'} of 5 mandate points`);
  if (f.newDays) add('newDays', `Listed in the last ${f.newDays} days`);
  const span = (a: 'minOcc' | 'minLease' | 'minSize', b: 'maxOcc' | 'maxLease' | 'maxSize', name: string, unit: string, fmt: (x: number) => string = String) => {
    const lo = f[a];
    const hi = f[b];
    const suffix = unit === '%' ? '%' : '';
    if (lo && hi) add(`${a} ${b}`, `${name} ${fmt(lo)}${suffix} to ${fmt(hi)}${unit}`);
    else if (lo) add(a, `${name} ${fmt(lo)}${unit} or more`);
    else if (hi) add(b, `${name} up to ${fmt(hi)}${unit}`);
  };
  span('minOcc', 'maxOcc', 'Occupancy', '%');
  span('minLease', 'maxLease', 'Lease term', ' years');
  span('minSize', 'maxSize', 'Size', ' sq m', (x) => x.toLocaleString('en'));
  if (f.income) add('income', 'Income-producing');
  if (f.conf) add('conf', 'Confidential');
  if (f.text) add('text', `“${f.text}”`);
  if (f.n) add('n', `Top ${f.n}`);
  return out;
}
