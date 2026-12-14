export type RegionKey = 'asia' | 'australia' | 'europe' | 'uk' | 'usa' | 'africa' | 'middle_east' | 'rest_of_world';
export type SectorKey = 'industrial_logistics_dc' | 'retail' | 'offices' | 'hotels' | 'mixed_use' | 'other';
export type CurrencyCode = string;

export interface Property {
  ref: string;
  slug: string;
  name: string;
  confidential: boolean;
  city: string;
  country: string;
  region: RegionKey;
  latitude: number | null;
  longitude: number | null;
  asset_class: SectorKey;
  subtype: string;
  summary: string;
  highlights: string[];
  currency: CurrencyCode;
  asking_price: number | null;
  net_income: number | null;
  yield_pct: number | null;
  yield_basis: string;
  buying_costs_pct: number;
  strategy: string;
  tenure: 'freehold' | 'leasehold';
  lease_years_remaining: number | null;
  size_sqm: number | null;
  size_basis: string;
  wault_years: number | null;
  occupancy_pct: number | null;
  main_occupier: string | null;
  advisor_id: string;
  status: string;
  offers_due: string | null;
  listed_on: string;
  photos: string[];
  as_of: string;
  is_sample: boolean;
}

export interface Advisor {
  id: string;
  name: string;
  [key: string]: unknown;
}

export interface SampleData {
  properties: Property[];
  fx: Record<string, number>;
  advisors: Advisor[];
}

/** Header settings that change how every figure is shown. */
export interface Settings {
  /** 'local' shows each investment in its own quoted currency. */
  cur: 'local' | CurrencyCode;
  basis: 'quoted' | 'net';
  unit: 'sqm' | 'sqft';
}

export interface Mandate {
  regions: RegionKey[];
  sectors: SectorKey[];
  /** Price band in `cur`, in whole currency units. */
  min: number;
  max: number;
  cur: CurrencyCode;
  /** Minimum yield, in percent. */
  y: number;
  tenure: 'freehold' | 'leasehold' | '';
}

/** Search filters as they appear in the address. Numbers are already parsed. */
export interface Filters {
  q?: string;
  text?: string;
  region?: string;
  country?: string;
  city?: string;
  sector?: string;
  sub?: string;
  tenure?: string;
  strategy?: string;
  conf?: string;
  status?: string;
  nda?: string;
  income?: string;
  sort?: string;
  view?: string;
  pcur?: string;
  minP?: number;
  maxP?: number;
  minY?: number;
  maxY?: number;
  minOcc?: number;
  maxOcc?: number;
  minLease?: number;
  maxLease?: number;
  minSize?: number;
  maxSize?: number;
  fitMin?: number;
  newDays?: number;
  n?: number;
  pg?: number;
}
