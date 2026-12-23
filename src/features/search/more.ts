import { ALL, STRATEGIES } from '@/lib/domain';
import { convert, money } from '@/lib/money';
import type { Filters, Property, Settings } from '@/lib/types';

/** Line-icon paths on a 20 by 20 grid, for the filter labels and the More filters dialog. */
export const MI = {
  nda: '<rect x="4" y="9" width="12" height="8" rx="1"/><path d="M7 9V6a3 3 0 0 1 6 0v3"/>',
  tenure: '<path d="M5 3h7l3 3v11H5Z"/><path d="M12 3v3h3M8 10h4M8 13h4"/>',
  strategy: '<circle cx="10" cy="10" r="7"/><circle cx="10" cy="10" r="3"/>',
  status: '<circle cx="10" cy="10" r="7"/><path d="m6.8 10.2 2.2 2.2 4.2-4.6"/>',
  yield: '<path d="M5 15 15 5"/><circle cx="6.5" cy="6.5" r="1.8"/><circle cx="13.5" cy="13.5" r="1.8"/>',
  occ: '<path d="M4 17V4h8v13M12 8h4v9M3 17h14M7 7h2M7 10h2M7 13h2"/>',
  lease: '<rect x="3" y="4" width="14" height="13" rx="1"/><path d="M3 8h14M7 2v3M13 2v3"/>',
  size: '<path d="M4 8V4h4M16 8V4h-4M4 12v4h4M16 12v4h-4"/>',
  price: '<circle cx="10" cy="10" r="7"/><path d="M12.4 7.6c-.4-.9-1.3-1.3-2.4-1.3-1.3 0-2.3.7-2.3 1.7 0 2.3 4.7 1.2 4.7 3.5 0 1.1-1 1.8-2.4 1.8-1.2 0-2.1-.5-2.5-1.4M10 4.8v1.5M10 13.7v1.5"/>',
  fit: '<path d="M10 2.5 12.3 7.3l5.2.7-3.8 3.6.9 5.2L10 14.3l-4.6 2.5.9-5.2L2.5 8l5.2-.7z"/>',
  listed: '<rect x="3" y="4" width="14" height="13" rx="1"/><path d="M3 8h14M7 2v3M13 2v3M10 11v3M10 11l2 1"/>',
  sector: '<path d="M4 17V4h8v13M12 8h4v9M3 17h14M7 7h2M7 10h2M7 13h2"/>',
  flag: '<path d="M5 17V3M5 4h9l-2 3 2 3H5"/>',
  country: '<circle cx="10" cy="10" r="7"/><path d="M3 10h14M10 3c2.2 2 3.2 4.3 3.2 7S12.2 15 10 17c-2.2-2-3.2-4.3-3.2-7S7.8 5 10 3Z"/>',
  sort: '<path d="M6 4v12M3.5 13.5 6 16l2.5-2.5M14 16V4M11.5 6.5 14 4l2.5 2.5"/>',
} as const;

export type IconKey = keyof typeof MI;

type FilterKey = Exclude<keyof Filters, 'q' | 'text'>;

export interface OneGroup {
  id: string;
  kind: 'one';
  key: FilterKey;
  title: string;
  icon: IconKey;
  opts: ReadonlyArray<readonly [value: string | number, label: string]>;
  hint?: string;
}

export interface RangeGroup {
  id: string;
  kind: 'range';
  lo: FilterKey;
  hi: FilterKey;
  title: string;
  icon: IconKey;
  unit: string;
  /** The scale the bars and sliders cover. Both ends mean "no limit". */
  dom: [number, number];
  /** Width of one bar. */
  w: number;
  step: number;
  val: (p: Property) => number | null | undefined;
  fmt: (x: number) => string;
  none: string;
  cur?: string;
  hint?: string;
}

export type Group = OneGroup | RangeGroup;

/** A band width of 1, 2, 2.5 or 5 times a power of ten that is at least `rough`. */
const niceW = (rough: number): number => {
  const pw = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 2.5, 5, 10].map((m) => m * pw).find((w) => w >= rough * 0.999) ?? pw;
};

export const priceCurrency = (f: Filters, s: Settings): string =>
  (f.minP || f.maxP) && f.pcur ? f.pcur : s.cur === 'local' ? 'USD' : s.cur;

/** Price bands depend on the currency the page is showing prices in. */
function priceGroup(f: Filters, s: Settings): RangeGroup {
  const c = priceCurrency(f, s);
  const v = (p: Property) => (p.asking_price == null ? null : convert(p.asking_price, p.currency, c) / 1e6);
  const top = Math.max(...ALL.map(v).filter((x): x is number => x != null));
  const w = niceW(top / 12);
  const bins = Math.ceil(top / w);
  return {
    id: 'price', kind: 'range', lo: 'minP', hi: 'maxP', title: `Price, ${c} millions`, icon: 'price', unit: 'm',
    dom: [0, bins * w], w, step: Math.max(1, w / 5), val: v, fmt: (x) => money(x * 1e6, c), none: 'price on application', cur: c,
  };
}

/** The groups of the More filters dialog: ranges first, then the pick-one groups, as the dialog lists them. */
export function moreGroups(f: Filters, s: Settings): Group[] {
  const one: OneGroup[] = [
    { id: 'nda', kind: 'one', key: 'nda', title: 'NDA', icon: 'nda', opts: [['', 'Any'], ['open', 'No NDA needed'], ['required', 'NDA required'], ['signed', 'NDA signed']], hint: 'No NDA needed: details and the data room are open. NDA required: confidential until you sign.' },
    { id: 'tenure', kind: 'one', key: 'tenure', title: 'Tenure', icon: 'tenure', opts: [['', 'Any'], ['freehold', 'Freehold'], ['leasehold', 'Leasehold']] },
    { id: 'strategy', kind: 'one', key: 'strategy', title: 'Strategy', icon: 'strategy', opts: [['', 'Any'], ...STRATEGIES] },
    { id: 'status', kind: 'one', key: 'status', title: 'Availability', icon: 'status', opts: [['', 'Any'], ['available', 'Available only']] },
    { id: 'fit', kind: 'one', key: 'fitMin', title: 'Fit with your mandate', icon: 'fit', opts: [['', 'Any'], [5, 'Meets all five'], [4, 'Four or more'], [3, 'Three or more']], hint: 'Counted against the five points of your mandate: regions, sectors, price, yield and tenure.' },
    { id: 'listed', kind: 'one', key: 'newDays', title: 'Recently listed', icon: 'listed', opts: [['', 'Any'], [14, 'Last 2 weeks'], [30, 'Last 30 days'], [60, 'Last 60 days']] },
  ];
  const range: RangeGroup[] = [
    priceGroup(f, s),
    { id: 'yield', kind: 'range', lo: 'minY', hi: 'maxY', title: 'Yield', icon: 'yield', unit: '%', dom: [3, 11], w: 0.5, step: 0.1, val: (p) => p.yield_pct, fmt: (x) => x + '%', none: 'yield not disclosed' },
    {
      id: 'size', kind: 'range', lo: 'minSize', hi: 'maxSize', title: 'Size, square metres', icon: 'size', unit: 'sq m', dom: [0, 140000], w: 10000, step: 1000,
      hint: s.unit === 'sqft' ? 'Filtered in square metres: 1 sq m is 10.76 sq ft.' : undefined,
      val: (p) => p.size_sqm, fmt: (x) => x.toLocaleString('en') + ' sq m', none: 'size not disclosed',
    },
    { id: 'lease', kind: 'range', lo: 'minLease', hi: 'maxLease', title: 'Average unexpired lease term', icon: 'lease', unit: 'years', dom: [3, 12], w: 1, step: 0.5, val: (p) => p.wault_years, fmt: (x) => x + ' years', none: 'lease term not reported' },
    { id: 'occ', kind: 'range', lo: 'minOcc', hi: 'maxOcc', title: 'Occupancy', icon: 'occ', unit: '%', dom: [80, 100], w: 2, step: 1, val: (p) => p.occupancy_pct, fmt: (x) => x + '%', none: 'occupancy not reported' },
  ];
  return [...range, ...one];
}

export function rangeNote(g: RangeGroup, all: Property[]): string {
  const missing = all.filter((p) => g.val(p) == null).length;
  return missing ? `${missing} not shown: ${g.none}` : '';
}

/** Every filter key the More filters dialog edits. */
export const EXTRA_KEYS: FilterKey[] = [
  'nda', 'tenure', 'strategy', 'status', 'fitMin', 'newDays', 'minP', 'maxP', 'minY', 'maxY', 'minSize', 'maxSize', 'minLease', 'maxLease', 'minOcc', 'maxOcc',
];

const PAIRS: ReadonlyArray<readonly FilterKey[]> = [
  ['nda'], ['tenure'], ['strategy'], ['status'], ['fitMin'], ['newDays'],
  ['minP', 'maxP'], ['minY', 'maxY'], ['minSize', 'maxSize'], ['minLease', 'maxLease'], ['minOcc', 'maxOcc'],
];

/** How many of the dialog's groups have a value, shown on the More filters button. */
export const moreCount = (f: Filters): number => PAIRS.filter((keys) => keys.some((k) => f[k])).length;

/** How many filters of every kind are on, for "Reset all filters". The view, sort, currency and basis are not filters. */
export const filterCount = (clean: Record<string, unknown>): number =>
  Object.keys(clean).filter((k) => !['view', 'sort', 'pcur', 'basis', 'n', 'pg'].includes(k)).length;
