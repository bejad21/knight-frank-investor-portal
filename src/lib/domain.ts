import type { Advisor, Mandate, Property, SampleData } from './types';

/**
 * The listings, exchange rates and advisors, loaded from the database when a signed-in page opens. They are filled
 * in place because the pages, the search and the assistant all hold the same arrays.
 */
export const ALL: Property[] = [];
/** The listings as loaded, which the staff desk rebuilds ALL from. */
export const SHIPPED: Property[] = [];
export const FX: Record<string, number> = {};
export const ADVISORS: Advisor[] = [];
/** "Listed in the last N days" counts back from the newest listing so the sample data always has recent ones. */
export let NEWEST = '';

let last: SampleData | null = null;
let mark = '';

export function loadCatalog(data: SampleData): void {
  if (data === last) return;
  last = data;
  // The same listings arriving again must not undo what the staff desk has changed in this browser.
  const next = JSON.stringify(data);
  if (next === mark) return;
  mark = next;
  SHIPPED.splice(0, SHIPPED.length, ...(JSON.parse(JSON.stringify(data.properties)) as Property[]));
  ALL.splice(0, ALL.length, ...data.properties);
  ADVISORS.splice(0, ADVISORS.length, ...data.advisors);
  Object.assign(FX, data.fx);
  NEWEST = data.properties.reduce((m, p) => (p.listed_on > m ? p.listed_on : m), '');
}

/** [key, label, photo id]. The photo id names a file in assets/img. */
export const REGIONS: ReadonlyArray<readonly [string, string, string]> = [
  ['asia', 'Asia', '4vf1KEkD7Gc'],
  ['australia', 'Australia', '9FqNt_8Mg0U'],
  ['europe', 'Europe', 'pfWSXfrrItg'],
  ['uk', 'UK', '3fAQEsmSTaw'],
  ['usa', 'USA', 'kZokA2VTKn4'],
  ['africa', 'Africa', 'vyagy6HJpVE'],
  ['middle_east', 'Middle East', 'IuypSbIlJiE'],
  ['rest_of_world', 'Rest of the World', '5d8RlQJhqtg'],
];

export const SECTORS: ReadonlyArray<readonly [string, string, string]> = [
  ['industrial_logistics_dc', 'Industrial, Logistics & Data Centres', 'oh0DITWoHi4'],
  ['retail', 'Retail', 'SqcxsZelLtY'],
  ['offices', 'Offices', 'af6z4uSrpJw'],
  ['hotels', 'Hotels', 'anPsLBVvZ_o'],
  ['mixed_use', 'Mixed Use', '8WIVwsBUYgA'],
  ['other', 'Other / Miscellaneous', 'SumTo3Kqu6Y'],
];

export const STRATEGIES: ReadonlyArray<readonly [string, string]> = [
  ['core', 'Core'],
  ['core_plus', 'Core plus'],
  ['value_add', 'Value add'],
  ['opportunistic', 'Opportunistic'],
];

export const SORTS: ReadonlyArray<readonly [string, string]> = [
  ['fit', 'Closest to mandate'],
  ['yield', 'Highest yield'],
  ['price_desc', 'Highest price'],
  ['price', 'Lowest price'],
  ['new', 'Newest'],
];

/** The sample investor's starting mandate. */
export const DEFAULT_MANDATE: Mandate = {
  regions: ['europe', 'uk', 'middle_east'],
  sectors: ['industrial_logistics_dc', 'offices', 'hotels'],
  min: 50e6,
  max: 150e6,
  cur: 'USD',
  y: 6,
  tenure: 'freehold',
};

export function labelOf(list: ReadonlyArray<readonly [string, string, ...string[]]>, key: string): string {
  return list.find((x) => x[0] === key)?.[1] ?? '';
}

export const bySlug = (slug: string): Property | undefined => ALL.find((p) => p.slug === slug);
