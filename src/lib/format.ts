import { cap } from './mandate';
import type { Property } from './types';

export const LONG: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' };

/** "9 Dec" by default. The time of day is fixed so the date never shifts with the viewer's timezone. */
export const date = (d: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }): string =>
  new Date(d + 'T12:00').toLocaleDateString('en-GB', o);

export const tenureOf = (p: Property): string =>
  p.tenure === 'freehold' ? 'Freehold' : p.lease_years_remaining ? `Leasehold, ${p.lease_years_remaining} years` : 'Leasehold';

/** "City, Country", or just the city where the two are the same or the country is a city state. */
export const place = (p: Property): string =>
  p.city === p.country || p.country === 'Hong Kong SAR' ? p.city : `${p.city}, ${p.country}`;

export const kind = (p: Property): string => cap(p.subtype);

/** Listed within 30 days of the sample date. The date is fixed so the sample data always has new listings. */
export const isNew = (p: Property): boolean =>
  (new Date('2026-12-10').getTime() - new Date(p.listed_on).getTime()) / 864e5 <= 30;

export const imWhen = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
