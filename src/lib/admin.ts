/**
 * The staff desk's rules. Changes are kept in this browser, and only live investments join the investor site.
 * The catalogue is changed in place because the pages, the search and the assistant all hold the same array.
 */
import { ADVISORS, ALL, SECTORS, SHIPPED } from './domain';
import { readStored, storageBridge } from './store';
import type { Property } from './types';

export type AdminStatus = 'live' | 'draft' | 'archived';

/** A listing as staff see it: the investor fields plus those only the desk uses. */
export type Listing = Property & {
  private_name?: string;
  im?: { name: string; size: number } | null;
  cc?: string;
  poa?: boolean;
};

export interface AdminData {
  added: Listing[];
  edits: Record<string, Partial<Listing>>;
  state: Record<string, AdminStatus>;
  log: { at: string; text: string }[];
}

export const EMPTY_ADMIN: AdminData = { added: [], edits: {}, state: {}, log: [] };
export const ADMIN_TODAY = '2026-12-10';

/** The listings as shipped, copied before anything here can change the catalogue. */
export const SEED = SHIPPED as Listing[];

export const PLACEHOLDER = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400"><rect width="600" height="400" fill="#e5e3df"/><path d="M200 250l70-80 55 60 40-40 70 60z" fill="#c9c6c0"/><circle cx="240" cy="150" r="22" fill="#c9c6c0"/></svg>');

/** Photographs staff added, by id; kept as small data URLs. */
export const uploads: Record<string, string> = { 'up-ph': PLACEHOLDER };

export const readAdmin = (): AdminData => ({ ...EMPTY_ADMIN, ...readStored<Partial<AdminData>>('adm', {}) });

const merge = (adm: AdminData) => (p: Listing): Listing => ({ ...p, ...(adm.edits[p.slug] || {}) });
export const allListings = (adm: AdminData): Listing[] => [...SEED.map(merge(adm)), ...adm.added.map(merge(adm))];
export const statusOf = (adm: AdminData, p: Listing): AdminStatus => adm.state[p.slug] || (adm.added.some((a) => a.slug === p.slug) ? 'draft' : 'live');

/** False when the browser has no room left, which photographs can cause. */
export function saveAdmin(adm: AdminData, photos?: Record<string, string>): boolean {
  try {
    if (photos) storageBridge.setItem('kfm:admph', JSON.stringify(photos));
    storageBridge.setItem('kfm:adm', JSON.stringify(adm));
    return true;
  } catch {
    return false;
  }
}

/** Puts what investors may see into the shared catalogue. */
export function applyAdmin(): void {
  const adm = readAdmin();
  Object.keys(uploads).forEach((k) => { if (k !== 'up-ph') delete uploads[k]; });
  Object.assign(uploads, readStored<Record<string, string>>('admph', {}));
  const live = allListings(adm).filter((p) => statusOf(adm, p) === 'live');
  ALL.length = 0;
  ALL.push(...live);
}

export const withLog = (adm: AdminData, text: string): AdminData => ({ ...adm, log: [{ at: new Date().toISOString(), text }, ...adm.log].slice(0, 40) });

export const nextRef = (adm: AdminData): string =>
  'KFS-' + String(Math.max(0, ...allListings(adm).map((p) => +p.ref.slice(4) || 0)) + 1).padStart(3, '0');

export function slugFor(adm: AdminData, name: string): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'investment';
  const taken = new Set(allListings(adm).map((p) => p.slug));
  let s = base;
  for (let n = 2; taken.has(s); n++) s = `${base}-${n}`;
  return s;
}

const seedOf = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Sample interest figures, raised by what this investor did. */
export function interestOf(p: Listing, ims: Record<string, { n: number }>, ndas: Record<string, unknown>) {
  const n = seedOf(p.slug);
  const views = 60 + (n % 380);
  return { views, ims: Math.round(views * 0.11) + (ims[p.slug]?.n || 0), ndas: Math.round(views * 0.035) + (ndas[p.slug] ? 1 : 0) };
}

export const advisorIdFor = (region: string): string =>
  ADVISORS.find((a) => (a.regions as string[]).includes(region))?.id || ADVISORS[0].id;

export const subtypes = (): string[] => [...new Set(SEED.map((p) => p.subtype))].sort();
export const countries = (): string[] => [...new Set(SEED.map((p) => p.country))].sort();

/** Sample photographs of this asset class that the listing does not use yet. */
export function samplePhotos(assetClass: string, have: string[]): string[] {
  const cover = SECTORS.find((s) => s[0] === assetClass)?.[2];
  const pool = [...new Set([...(cover ? [cover] : []), ...SEED.filter((p) => p.asset_class === (assetClass || 'offices')).flatMap((p) => p.photos)])];
  return pool.filter((id) => !have.includes(id));
}

export const SECTIONS = [
  ['basics', 'The basics'], ['place', 'Place'], ['metrics', 'Investment metrics'],
  ['photos', 'Photographs'], ['docs', 'Information memorandum'], ['access', 'Who can see it'],
] as const;
export type SectionKey = (typeof SECTIONS)[number][0];

/** The listing while it is being typed: unanswered fields are blank or null rather than missing. */
export interface Draft {
  ref: string; slug: string; name: string; private_name: string; confidential: boolean;
  /** Whether open or confidential has been chosen. */
  chosen: boolean;
  city: string; country: string; cc?: string; region: string; latitude: number | null; longitude: number | null;
  asset_class: string; subtype: string; summary: string; highlights: string[];
  currency: string; asking_price: number | null; poa: boolean; net_income: number | null; yield_pct: number | null; yield_basis: string;
  buying_costs_pct: number | null; strategy: string; tenure: string; lease_years_remaining: number | null;
  size_sqm: number | null; size_basis: string; wault_years: number | null; occupancy_pct: number | null; main_occupier: string;
  advisor_id: string; status: string; offers_due: string | null; listed_on: string; photos: string[]; as_of: string; is_sample: boolean;
  im: { name: string; size: number } | null;
  /** Whether the pin was set by hand or by the address search, so typing a city no longer moves it. */
  pinned?: boolean;
}

export const blankDraft = (adm: AdminData): Draft => ({
  ref: nextRef(adm), slug: '', name: '', private_name: '', confidential: false, chosen: false, city: '', country: '', region: '', latitude: null, longitude: null,
  asset_class: '', subtype: '', summary: '', highlights: ['', '', '', ''], currency: 'USD', asking_price: null, poa: false, net_income: null, yield_pct: null,
  yield_basis: 'net income divided by asking price, before buying costs', buying_costs_pct: 6, strategy: 'core', tenure: 'freehold', lease_years_remaining: null,
  size_sqm: null, size_basis: 'NLA', wault_years: null, occupancy_pct: null, main_occupier: '', advisor_id: '', status: 'available', offers_due: null,
  listed_on: ADMIN_TODAY, photos: [], as_of: ADMIN_TODAY, is_sample: true, im: null,
});

export function draftOf(p: Listing): Draft {
  return {
    ...(JSON.parse(JSON.stringify(p)) as Draft),
    private_name: p.private_name || '',
    main_occupier: p.main_occupier || '',
    highlights: [...(p.highlights || []), '', '', '', ''].slice(0, 4),
    poa: p.asking_price == null,
    im: p.im || { name: `${p.slug}-investment-memorandum.pdf`, size: 0 },
    chosen: true,
  };
}

/** The yield follows price and income, and the advisor follows the region until staff pick one. */
export function derive(f: Draft): Draft {
  const y = !f.poa && (f.asking_price ?? 0) > 0 && (f.net_income ?? 0) > 0 ? Math.round((f.net_income! / f.asking_price!) * 1000) / 10 : null;
  return { ...f, yield_pct: y, advisor_id: f.region && !f.advisor_id ? advisorIdFor(f.region) : f.advisor_id };
}

export interface Issue { sec: SectionKey; key: string; msg: string }

export function issuesOf(f: Draft): Issue[] {
  const out: Issue[] = [];
  const need = (sec: SectionKey, key: string, msg: string, bad: boolean) => { if (bad) out.push({ sec, key, msg }); };
  need('basics', 'name', 'Give it a name', !f.name.trim());
  need('basics', 'asset_class', 'Choose an asset class', !f.asset_class);
  need('basics', 'subtype', 'Say what type of property it is', !f.subtype.trim());
  need('basics', 'summary', 'Write a summary of at least 30 characters', f.summary.trim().length < 30);
  need('place', 'region', 'Choose a region', !f.region);
  need('place', 'country', 'Enter the country', !f.country.trim());
  need('place', 'city', 'Enter the city', !f.city.trim());
  need('place', 'latitude', 'Find the address so the map pin is right', (f.latitude == null || f.longitude == null) && !SEED.some((p) => p.city.toLowerCase() === f.city.trim().toLowerCase()));
  need('metrics', 'asking_price', 'Enter the asking price, or choose "On application"', !f.poa && !((f.asking_price ?? 0) > 0));
  need('metrics', 'net_income', 'Enter the net income so the yield can be worked out', !f.poa && !((f.net_income ?? 0) > 0));
  need('metrics', 'size_sqm', 'Enter the size in square metres', !((f.size_sqm ?? 0) > 0));
  need('metrics', 'lease_years_remaining', 'Enter the years left on the lease', f.tenure === 'leasehold' && !((f.lease_years_remaining ?? 0) > 0));
  need('metrics', 'occupancy_pct', 'Occupancy is a percentage from 0 to 100', f.occupancy_pct != null && (f.occupancy_pct < 0 || f.occupancy_pct > 100));
  need('photos', 'photos', 'Add at least one photograph', !f.photos.length);
  need('docs', 'im', 'Upload the information memorandum (PDF)', !f.im);
  need('access', 'confidential', 'Choose open or confidential', !f.chosen);
  return out;
}

/** The draft as an investor's card would show it, with stand-ins for what is not typed yet. */
export function previewOf(f: Draft): Property {
  return {
    ...f, slug: f.slug || 'preview', name: f.name.trim() || 'Investment name', city: f.city || 'City', country: f.country || 'Country',
    region: f.region || 'europe', asset_class: f.asset_class || 'offices', subtype: f.subtype || 'property type', size_sqm: f.size_sqm || 0,
    photos: f.photos.length ? f.photos : ['up-ph'], asking_price: f.poa ? null : f.asking_price, net_income: f.poa ? null : f.net_income,
    yield_pct: f.poa ? null : f.yield_pct, lease_years_remaining: f.lease_years_remaining || 0,
  } as unknown as Property;
}

/** The record to store: tidied, with a pin, and without the desk's working fields. */
export function finished(adm: AdminData, f: Draft, slug: string | null): Listing {
  const { chosen: _chosen, pinned: _pinned, ...o } = f;
  const highlights = o.highlights.map((h) => h.trim()).filter(Boolean);
  const name = o.name.trim();
  let { latitude, longitude } = o;
  if (!latitude || !longitude) {
    const near = SEED.find((p) => p.city.toLowerCase() === o.city.trim().toLowerCase()) || SEED.find((p) => p.region === o.region) || { latitude: 0, longitude: 0 };
    latitude = near.latitude;
    longitude = near.longitude;
  }
  return {
    ...o, name, latitude, longitude,
    slug: slug || slugFor(adm, name),
    highlights: highlights.length ? highlights : [o.summary],
    asking_price: o.poa ? null : o.asking_price,
    net_income: o.poa ? null : o.net_income,
    yield_pct: o.poa ? null : o.yield_pct,
    advisor_id: o.advisor_id || advisorIdFor(o.region),
    lease_years_remaining: o.tenure === 'freehold' ? null : o.lease_years_remaining,
  } as unknown as Listing;
}
