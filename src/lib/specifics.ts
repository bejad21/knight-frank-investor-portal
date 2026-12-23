import { SECTORS, labelOf } from './domain';
import { money, moneyFull } from './money';
import type { Property } from './types';

/*
 * Invented sample figures per asset class, produced by a fixed formula seeded by the investment's reference.
 * They are never taken from a real building.
 */

const hashSeed = (s: string): number => {
  let h = 2166136261;
  for (const c of s) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

/** A small deterministic random generator, so the same investment always shows the same figures. */
const seeded = (s: string): (() => number) => {
  let a = hashSeed(s);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

type Rnd = () => number;

/** [label, value, hint, optional class]. */
export type SpecTile = [string, string, string, string?];

export type SpecChart =
  | { kind: 'ladder'; title: string; rows: [string, number][]; note: string }
  | { kind: 'split'; title: string; parts: [string, number, string][]; unit: string; note: string }
  | { kind: 'index'; title: string; value: number; note: string };

export interface HotelDeal { kind: 'Management agreement' | 'Lease to the operator' | 'Franchise'; years: number; occ: number }

export interface Spec {
  noun: string;
  tiles: SpecTile[];
  chart: SpecChart | null;
  deal?: HotelDeal;
}

/** Income falling due, by years from now, for let assets; the shape follows the average lease term. */
function ladderOf(p: Property, rnd: Rnd): [string, number][] {
  const edges: [string, number][] = [['Within a year', 0.5], ['1 to 3 years', 2], ['3 to 5 years', 4], ['5 to 10 years', 7.5], ['Over 10 years', 13]];
  const w = p.wault_years || 5;
  const sp = Math.max(2.2, w * 0.7);
  const raw = edges.map(([, m]) => Math.exp(-(((m - w) / sp) ** 2)) * (0.75 + rnd() * 0.5) + 0.03);
  const t = raw.reduce((a, b) => a + b, 0);
  const pc = raw.map((r) => Math.round((r / t) * 100));
  // Rounding can leave the shares a point off 100; the largest share absorbs it.
  pc[pc.indexOf(Math.max(...pc))] += 100 - pc.reduce((a, b) => a + b, 0);
  return edges.map(([l], i) => [l, pc[i]]);
}

const choose = <T,>(rnd: Rnd, arr: T[]): T => arr[Math.floor(rnd() * arr.length)];
const between = (rnd: Rnd, a: number, b: number, d = 0): number => +(a + rnd() * (b - a)).toFixed(d);
const energy = (rnd: Rnd, p: Property): string => {
  const r = rnd();
  return p.region === 'europe' || p.region === 'uk' ? (r < 0.3 ? 'A' : r < 0.7 ? 'B' : r < 0.9 ? 'C' : 'D') : r < 0.5 ? 'Green certified' : 'Not certified';
};

const isUk = (p: Property): boolean => p.region === 'uk' || p.country === 'United Kingdom';

export function energyNote(rating: string, p: Property): [string, string] {
  const weak = rating === 'C' || rating === 'D' || rating === 'Not certified';
  if (isUk(p)) return weak ? ['Below the B standard proposed for rented UK offices from 2031', 'warn'] : ['Meets the B standard proposed for rented UK offices from 2031', ''];
  if (/^[A-G]$/.test(rating)) return weak ? ['Likely to need upgrades as EU energy rules for buildings tighten', 'warn'] : ['A strong rating on the EU energy certificate, which tenants and lenders favour', ''];
  return weak ? ['No green building certificate; many tenants and lenders now ask for one', 'warn'] : ['Holds a recognised green building certificate, which tenants and lenders favour', ''];
}

const cache = new Map<string, Spec>();

export function specOf(p: Property): Spec {
  const hit = cache.get(p.slug);
  if (hit) return hit;
  const rnd = seeded(p.ref + p.slug);
  const cls = p.asset_class;
  const sub = p.subtype || '';
  const cur = p.currency;
  const wb = Math.max(0.5, +((p.wault_years || 5) - between(rnd, 0.6, 1.6, 1)).toFixed(1));
  const rev = between(rnd, 4, 26, 0);
  const tenantShare = between(rnd, 18, 52, 0);
  const s: Spec = { noun: labelOf(SECTORS, cls), tiles: [], chart: null };
  const lease: SpecTile = ['Term to first break', `${wb} years`, 'The earliest a tenant can leave'];
  const ladder = (): SpecChart => ({ kind: 'ladder', title: 'When the income falls due', rows: ladderOf(p, rnd), note: 'Share of annual rent by the year each lease ends.' });

  if (cls === 'industrial_logistics_dc' && /data/.test(sub)) {
    const mw = between(rnd, 8, 64, 0);
    const used = Math.min(100, Math.round(p.occupancy_pct ?? 80));
    s.noun = 'a data centre';
    s.tiles = [
      ['Power available', `${mw} MW`, 'The ceiling on what the building can earn'],
      ['Power leased', `${used}%`, 'Share of that power already under contract'],
      ['Power efficiency (PUE)', between(rnd, 1.18, 1.5, 2).toFixed(2), 'Closer to 1.0 is better; it sets running cost'],
      ['Term to first break', `${wb} years`, 'The earliest a tenant can leave'],
    ];
    s.chart = { kind: 'split', title: 'Power, leased and free', parts: [['Leased', used, 'ink'], ['Free to let', 100 - used, 'line']], unit: '%', note: `${Math.round((mw * used) / 100)} of ${mw} MW is under contract.` };
  } else if (cls === 'industrial_logistics_dc') {
    s.noun = 'logistics';
    s.tiles = [
      ['Clear height', `${between(rnd, 9, 15, 1)} m`, 'Taller space suits more occupiers'],
      ['Rent against market', `${rev}% below market`, 'Room to lift rent when leases renew'],
      lease,
      ['Energy rating', energy(rnd, p), 'Affects who will lease and what it sells for'],
    ];
    s.chart = ladder();
  } else if (cls === 'retail') {
    s.noun = 'retail';
    s.tiles = [
      ['Visits a year', `${between(rnd, 2.4, 14, 1)} million`, 'Footfall, the first sign of a healthy centre'],
      ['Rent as a share of sales', `${between(rnd, 8.5, 16, 1)}%`, 'Under 15% leaves tenants room to grow'],
      ['Largest tenant', `${tenantShare}% of rent`, 'How much rests on one name'],
      ['Term to first break', `${wb} years`, 'Most retail leases can be ended early'],
    ];
    s.chart = ladder();
  } else if (cls === 'offices') {
    const e = energy(rnd, p);
    const [note, tone] = energyNote(e, p);
    s.noun = 'offices';
    s.tiles = [
      ['Energy rating', e, note, tone],
      ['Rent against market', `${rev}% ${rnd() < 0.7 ? 'below' : 'above'} market`, 'Where rent sits against what a new letting would achieve'],
      ['Largest tenant', `${tenantShare}% of rent`, 'How much rests on one name'],
      lease,
    ];
    s.chart = ladder();
  } else if (cls === 'hotels') {
    const keys = Math.max(40, Math.round((p.size_sqm || 12000) / between(rnd, 38, 52, 0)));
    const ppk = (p.asking_price ?? 0) / keys;
    const occ = between(rnd, 66, 82, 0);
    const revpar = Math.round(ppk * between(rnd, 0.00042, 0.00062, 5));
    const adr = Math.round(revpar / (occ / 100));
    const idx = between(rnd, 94, 121, 0);
    const deal = choose<[HotelDeal['kind'], number]>(rnd, [['Management agreement', 20], ['Lease to the operator', 25], ['Franchise', 15]]);
    s.noun = 'hotels';
    s.deal = { kind: deal[0], years: deal[1], occ };
    s.tiles = [
      ['Rooms', String(keys), 'The unit hotels are priced and compared by'],
      ['Price per room', money(Math.round(ppk), cur), 'Asking price divided by rooms'],
      ['Revenue per room (RevPAR)', moneyFull(revpar, cur), 'Room rate multiplied by occupancy'],
      ['Average room rate', moneyFull(adr, cur), `At ${occ}% occupancy`],
      ['Contract', `${deal[0]}, ${deal[1]} years`, deal[0] === 'Lease to the operator' ? 'The operator carries the trading risk' : 'The owner carries the trading risk and pays the operator fees'],
      ['Profit margin (GOP)', `${between(rnd, 31, 46, 0)}%`, 'Profit before owner costs, on revenue'],
    ];
    s.chart = { kind: 'index', title: 'Revenue per room against its peer set', value: idx, note: idx >= 100 ? `${idx - 100}% above comparable hotels nearby, an index of ${idx}.` : `${100 - idx}% below comparable hotels nearby, an index of ${idx}.` };
  } else if (cls === 'mixed_use') {
    const uses = sub.replace(/ and /g, ',').split(',').map((x) => x.trim()).filter(Boolean);
    const raw = uses.map(() => 0.5 + rnd());
    const t = raw.reduce((a, b) => a + b, 0);
    const pc = raw.map((r) => Math.round((r / t) * 100));
    pc[0] += 100 - pc.reduce((a, b) => a + b, 0);
    s.noun = 'mixed use';
    s.tiles = [
      ['Uses', String(uses.length), uses.join(', ')],
      ['Tenancies', String(Math.round(between(rnd, 28, 140, 0))), 'More tenants spread the risk'],
      ['Largest tenant', `${tenantShare}% of rent`, 'How much rests on one name'],
      lease,
    ];
    s.chart = { kind: 'split', title: 'Where the income comes from', parts: uses.map((u, i) => [u.replace(/^./, (c) => c.toUpperCase()), pc[i], ['ink', 'red', 'mid', 'line'][i % 4]] as [string, number, string]), unit: '%', note: 'Share of annual income by use.' };
  } else {
    const care = /care/.test(sub);
    const edu = /education|student/.test(sub);
    const cap = Math.max(20, Math.round((p.size_sqm || 6000) / (care ? 34 : edu ? 22 : 40)));
    s.noun = 'this asset';
    s.tiles = [
      [care ? 'Beds' : edu ? 'Places' : 'Units', String(cap), 'The capacity the income rests on'],
      ['Rent cover', `${between(rnd, 1.5, 2.6, 2).toFixed(2)}×`, 'How many times the operator’s profit covers the rent'],
      ['Rent increases', choose(rnd, ['Linked to inflation, capped at 4%', 'Fixed 2% a year', 'Linked to inflation, 1% to 3%']), 'Protects the income against inflation'],
      ['Operator', choose(rnd, ['Established, national', 'Established, regional', 'Growing, regional']), 'The tenant is the credit risk'],
    ];
    s.chart = ladder();
  }
  cache.set(p.slug, s);
  return s;
}

export function hotelTerms(p: Property): { lease: string; years: number | null; occupancy: string } | null {
  const d = p.asset_class === 'hotels' ? specOf(p).deal : undefined;
  if (!d) return null;
  const leased = d.kind === 'Lease to the operator';
  return {
    lease: leased ? `${d.years} years, lease to the operator` : `No lease, ${d.kind.toLowerCase()}`,
    years: leased ? d.years : null,
    occupancy: `${d.occ}% of rooms`,
  };
}
