import { FX } from './domain';
import type { Property, Settings } from './types';

const SYMBOL: Record<string, string> = { USD: '$', EUR: '€', GBP: '£', AED: '\u20C3\u00A0' };
const SQFT = 10.7639;

export const convert = (v: number, from: string, to: string): number => (v * FX[from]) / FX[to];

export const signOf = (currency: string): string => (SYMBOL[currency] ?? currency + ' ').trim();

const SCALE: Record<string, number> = { bn: 1e9, m: 1e6, k: 1e3, '': 1 };

function compact(v: number): [number, string] {
  const unitOf = (x: number): [number, string] => (x >= 1e9 ? [x / 1e9, 'bn'] : x >= 1e6 ? [x / 1e6, 'm'] : x >= 1e3 ? [x / 1e3, 'k'] : [x, '']);
  const digitsOf = (n: number, u: string) => (u === 'bn' ? 2 : n < 100 && u === 'm' ? 1 : 0);
  let [n, u] = unitOf(Math.abs(v));
  if (u !== 'bn' && Number(n.toFixed(digitsOf(n, u))) >= 1000) [n, u] = unitOf(Number(n.toFixed(digitsOf(n, u))) * SCALE[u]);
  return [Number(n.toFixed(digitsOf(n, u))), u];
}

/** Compact money: 1.2bn, 14.5m, 800k. Other currencies get their code and a non-breaking space. */
export function money(v: number | null | undefined, currency: string): string {
  if (v == null || !Number.isFinite(v)) return 'Not disclosed';
  const [n, u] = compact(v);
  return (v < 0 ? '-' : '') + (SYMBOL[currency] ?? currency + ' ') + n.toLocaleString('en-GB') + u;
}

export function asShown(v: number): number {
  const [n, u] = compact(v);
  return Math.sign(v) * n * SCALE[u];
}

/**
 * How far one amount sits from another, worked out from the two as they are written, so a price of £186m against a
 * £120m limit reads £66m. Only when the written figures are equal is the exact difference given.
 */
export function shownGap(a: number, b: number, currency: string): string {
  const gap = Math.abs(asShown(a) - asShown(b));
  return money(gap || Math.abs(a - b), currency);
}

/** A whole amount with its currency sign and thousands separators, for figures such as a price for each square metre. */
export const moneyFull = (v: number, currency: string): string => (SYMBOL[currency] ?? currency + ' ') + Math.round(v).toLocaleString('en-GB');

export const shownCurrency = (p: Property, s: Settings): string => (s.cur === 'local' ? p.currency : s.cur);

export const inShown = (v: number, p: Property, s: Settings): string =>
  money(convert(v, p.currency, shownCurrency(p, s)), shownCurrency(p, s));

export const priceOf = (p: Property, s: Settings): string =>
  p.asking_price == null ? 'On application' : inShown(p.asking_price, p, s);

export const incomeOf = (p: Property, s: Settings): string =>
  p.net_income == null || p.asking_price == null ? 'Not disclosed' : inShown(p.net_income, p, s);

/** Like inShown, but the amount is a holding value that is already stored in US dollars. */
export function moneyIn(v: number, p: Property, s: Settings): string {
  return s.cur === 'local' || s.cur === p.currency
    ? money(v, p.currency)
    : money(convert(v, p.currency, s.cur), s.cur);
}

/** The portfolio is held in US dollars and follows the header currency. */
export const portfolioCurrency = (s: Settings): string => (s.cur === 'local' ? 'USD' : s.cur);
export const portfolioMoney = (usd: number, s: Settings): string =>
  money(convert(usd, 'USD', portfolioCurrency(s)), portfolioCurrency(s));

export const roundBudget = (millions: number): number => {
  const step = millions >= 100 ? 5 : millions >= 10 ? 1 : 0.5;
  return Math.round(millions / step) * step;
};

export const budgetValue = (v: number, from: string, to: string): number => roundBudget(convert(v, from, to) / 1e6) * 1e6;
export const budgetMoney = (v: number, from: string, to: string): string => money(budgetValue(v, from, to), to);

export const afterCosts = (p: Property): number | null =>
  p.yield_pct == null ? null : p.yield_pct / (1 + p.buying_costs_pct / 100);

export const yieldNum = (p: Property, s: Settings): number | null =>
  s.basis === 'net' ? afterCosts(p) : p.yield_pct;

export const pct = (n: number | null | undefined, digits = 1): string =>
  n == null ? 'Not disclosed' : n.toFixed(digits) + '%';

export const yieldOf = (p: Property, s: Settings): string => pct(yieldNum(p, s));

/** Price and yield as one phrase that still reads right when a figure is missing. */
export function priceYield(p: Property, s: Settings): string {
  const y = yieldNum(p, s);
  const price = p.asking_price == null ? 'Price on application' : priceOf(p, s);
  if (y == null) return price + ', yield not disclosed';
  return p.asking_price == null ? `${price}, ${pct(y)} yield` : `${price} at ${pct(y)}`;
}

export const areaIn = (sqm: number, s: Settings): number => (s.unit === 'sqft' ? sqm * SQFT : sqm);
export const areaName = (s: Settings): string => (s.unit === 'sqft' ? 'sq ft' : 'sq m');
export const sqm = (n: number | null, s: Settings): string =>
  n == null ? 'Not disclosed' : Math.round(areaIn(n, s)).toLocaleString('en-GB') + ' ' + areaName(s).replace(' ', '\u00A0');
export const sqmFixed = (n: number): string => n.toLocaleString('en-GB') + ' sq m';
