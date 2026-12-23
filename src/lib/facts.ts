import { STRATEGIES, SECTORS, labelOf } from './domain';
import { LONG, date, kind, tenureOf } from './format';
import { cap } from './mandate';
import { sqm } from './money';
import { hotelTerms } from './specifics';
import type { Property, Settings } from './types';

export interface FactCtx { settings: Settings }

/** The fact sheet rows for an investment, in the order shown on the page and printed in data room files. */
export function facts(p: Property, { settings }: FactCtx) {
  const hotel = hotelTerms(p);
  return [
    ['Asset class', labelOf(SECTORS, p.asset_class)],
    ['Type', kind(p)],
    ['Size', `${sqm(p.size_sqm, settings)} ${p.size_basis}`],
    ['Tenure', tenureOf(p)],
    ['Strategy', labelOf(STRATEGIES, p.strategy)],
    ['Occupancy', p.occupancy_pct ? p.occupancy_pct + '%' : hotel ? hotel.occupancy : 'Not disclosed'],
    ['Average unexpired lease term', p.wault_years ? p.wault_years + ' years' : hotel ? hotel.lease : 'Not disclosed'],
    ['Main occupier', p.confidential ? 'Released after NDA' : p.main_occupier ? cap(p.main_occupier) : 'Not stated'],
    ['Offers due', p.status === 'under_offer' ? 'Under offer' : p.offers_due ? date(p.offers_due, LONG) : 'No date set'],
    ['Reference', p.ref],
  ] as const;
}
