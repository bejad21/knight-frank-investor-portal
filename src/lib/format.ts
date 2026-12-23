import { cap } from './mandate';
import type { Property } from './types';

export const LONG: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' };

/** British English shortens September to "Sept"; every other short month has three letters, so it becomes "Sep". */
export const sep = (s: string): string => s.replace(/\bSept\b/g, 'Sep');

/** "9 Dec" by default. The time of day is fixed so the date never shifts with the viewer's timezone. */
export const date = (d: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }): string =>
  sep(new Date(d + 'T12:00').toLocaleDateString('en-GB', o));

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
  sep(new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }));

export function stationLabel(name: string | undefined, hidden: boolean): string {
  if (hidden) return 'Station name released after NDA';
  const raw = (name || '').trim();
  if (!raw || /[^\p{Script=Latin}\p{N}\p{P}\p{S}\p{Z}]/u.test(raw)) return '';
  const named = raw.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
  return /\b(station|halt|stop)$/i.test(named) ? named : named + ' station';
}
