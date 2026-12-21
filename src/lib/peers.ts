import { ALL } from './domain';
import { convert, areaIn, areaName, portfolioCurrency, yieldNum } from './money';
import type { Property, Settings } from './types';

/** y: highest yield first. p: lowest price first. s: lowest price for each square metre (or foot) first. */
export type PeerSort = 'yield' | 'price' | 'perArea';

export interface PeerRow {
  q: Property;
  /** Asking price, in the portfolio currency. */
  price: number;
  yield: number;
  /** Price for each square metre or foot, in the portfolio currency. */
  per: number | null;
}

export const SORTS: ReadonlyArray<readonly [PeerSort, string]> = [['yield', 'Yield'], ['price', 'Price'], ['perArea', 'Price per area']];

/** Every investment of the same asset class with a price and a yield, this one included. */
export function peerRows(p: Property, s: Settings, all: Property[] = ALL): PeerRow[] {
  const c = portfolioCurrency(s);
  return all
    .filter((q) => q.asset_class === p.asset_class && q.asking_price != null && q.yield_pct != null)
    .map((q) => {
      const price = convert(q.asking_price as number, q.currency, c);
      return { q, price, yield: yieldNum(q, s) as number, per: q.size_sqm ? price / areaIn(q.size_sqm, s) : null };
    });
}

/**
 * Whether a measure tells the investments apart. When every one costs about the same for each square metre (the sample
 * figures do), ranking them on it would only put noise in an order, so the page leaves that measure out.
 */
const MIN_SPREAD = 1.05;

export function separates(rows: PeerRow[], by: PeerSort): boolean {
  const v = rows.map((r) => valueOf(r, by)).filter((x): x is number => x != null && x > 0);
  return v.length > 2 && Math.max(...v) / Math.min(...v) >= MIN_SPREAD;
}

export const valueOf = (r: PeerRow, by: PeerSort): number | null => (by === 'yield' ? r.yield : by === 'price' ? r.price : r.per);

/** Rows that can be ranked on this measure, best first (highest yield, lowest price). */
export function ranked(rows: PeerRow[], by: PeerSort): PeerRow[] {
  return rows
    .filter((r) => valueOf(r, by) != null)
    .sort((a, b) => (by === 'yield' ? (valueOf(b, by) as number) - (valueOf(a, by) as number) : (valueOf(a, by) as number) - (valueOf(b, by) as number)));
}

const NOUN: Record<string, string> = {
  industrial_logistics_dc: 'logistics and data centre investments', retail: 'retail investments', offices: 'office investments', hotels: 'hotels',
  mixed_use: 'mixed-use investments', other: 'investments of its kind',
};
export const peersNoun = (asset: string): string => NOUN[asset] ?? 'investments of its kind';

const ORD = ['', '', 'second', 'third'];
const suffix = (n: number) => (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th');

/** One sentence that says where an investment stands: "The second-highest yield of 10 hotels." */
export function rankSentence(rank: number, n: number, by: PeerSort, asset: string, s: Settings): string {
  const [best, worst] = by === 'yield' ? ['highest yield', 'lowest yield'] : by === 'price' ? ['lowest price', 'highest price'] : [`lowest price per ${areaName(s)}`, `highest price per ${areaName(s)}`];
  const of = `of ${n} ${peersNoun(asset)}`;
  if (rank === 1) return `The ${best} ${of}.`;
  if (rank <= 3) return `The ${ORD[rank]}-${best} ${of}.`;
  if (n + 1 - rank === 1) return `The ${worst} ${of}.`;
  if (n + 1 - rank <= 3) return `The ${ORD[n + 1 - rank]}-${worst} ${of}.`;
  return `${rank}${suffix(rank)} ${of}, ${by === 'yield' ? 'highest' : 'lowest'} ${by === 'yield' ? 'yield' : by === 'price' ? 'price' : 'price per ' + areaName(s)} first.`;
}
