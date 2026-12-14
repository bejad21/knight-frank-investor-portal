/** The listings, exchange rates and advisors, read from the database as the signed-in user so its rules apply. */
import 'server-only';
import { cache } from 'react';
import { serverDb } from '@/lib/supabase/server';
import type { Advisor, Property, SampleData } from '@/lib/types';
import { userId } from './session';

const COLUMNS = 'ref, slug, name, confidential, city, country, region, latitude, longitude, asset_class, subtype, summary, highlights, currency, asking_price, net_income, yield_pct, yield_basis, buying_costs_pct, strategy, tenure, lease_years_remaining, size_sqm, size_basis, wault_years, occupancy_pct, main_occupier, advisor_id, status, offers_due, listed_on, photos, as_of, is_sample';

// The database does not keep the order of keys, and the currency menus list them in this order.
const CURRENCY_ORDER = ['USD', 'EUR', 'GBP', 'AED', 'SAR', 'QAR', 'SGD', 'JPY', 'HKD', 'INR', 'AUD', 'CAD', 'ZAR', 'KES', 'EGP', 'BRL', 'MXN'];
const REGION_ORDER = ['asia', 'australia', 'europe', 'uk', 'usa', 'africa', 'middle_east', 'rest_of_world'];

/** Null for a visitor who is not signed in: the database gives them nothing. */
export const getCatalog = cache(async (): Promise<SampleData | null> => {
  if (!(await userId())) return null;
  const db = await serverDb();
  const [properties, advisors, rates] = await Promise.all([
    db.from('properties').select(COLUMNS).eq('archived', false).order('ref'),
    db.from('advisors').select('id, name, regions'),
    db.from('fx_rates').select('usd_per_unit').single(),
  ]);
  const failed = properties.error ?? advisors.error ?? rates.error;
  if (failed) throw new Error(`The investments could not be loaded: ${failed.message}`);
  const perUnit = rates.data!.usd_per_unit as Record<string, number>;
  const place = (a: Advisor) => Math.min(...(a.regions as string[]).map((r) => REGION_ORDER.indexOf(r)));
  return {
    properties: properties.data as unknown as Property[],
    advisors: (advisors.data as Advisor[]).sort((a, b) => place(a) - place(b)),
    fx: Object.fromEntries([...CURRENCY_ORDER.filter((c) => c in perUnit), ...Object.keys(perUnit).filter((c) => !CURRENCY_ORDER.includes(c))].map((c) => [c, perUnit[c]])),
  };
});
