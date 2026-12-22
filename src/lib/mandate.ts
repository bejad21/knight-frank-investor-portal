import { REGIONS, labelOf } from './domain';
import type { Filters, Mandate } from './types';

export const SECTOR_SHORT: Record<string, string> = {
  industrial_logistics_dc: 'Industrial & logistics', retail: 'Retail', offices: 'Offices', hotels: 'Hotels', mixed_use: 'Mixed use', other: 'Other',
};
export const SECTOR_PLURAL: Record<string, string> = {
  industrial_logistics_dc: 'logistics', retail: 'retail', offices: 'offices', hotels: 'hotels', mixed_use: 'mixed-use', other: 'specialist assets',
};

/** "a, b and c" */
export const list = (a: string[]): string => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));

export const cap = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : '');

/** Where a search looks, in words: a city, a country, a region (with "the" where English wants it) or everywhere. */
export const inRegion = (f: Pick<Filters, 'city' | 'country' | 'region'>): string =>
  f.city || f.country || (f.region ? (['uk', 'usa', 'middle_east', 'rest_of_world'].includes(f.region) ? 'the ' : '') + labelOf(REGIONS, f.region) : 'all regions');

export const opportunities = (n: number, what = ''): string => `${n} ${what ? what + ' ' : ''}${n === 1 ? 'investment' : 'investments'}`;

const dollars = (usd: number): string => `$${usd / 1e6}m`;

export function mandateText(m: Mandate, cash: (usd: number) => string = dollars): string {
  const tenure = m.tenure ? cap(m.tenure) + ' ' : '';
  const sectors = m.sectors.length ? list(m.sectors.map((k) => SECTOR_PLURAL[k])) : 'any asset class';
  const regions = m.regions.length ? list(m.regions.map((k) => inRegion({ region: k }))) : 'any region';
  return `${tenure}${sectors} in ${regions}, from ${cash(m.min)} to ${cash(m.max)} and yielding ${m.y}% or more`;
}
