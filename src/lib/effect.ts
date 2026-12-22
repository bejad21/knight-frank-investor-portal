/**
 * What buying investments would do to the sample portfolio, worked out from the holdings and each record.
 * The listing page's question box uses this; the assistant has the same sums in the static design's ai-agent.js,
 * and tests/unit/effect.test.ts holds the two to the same words.
 */
import { labelOf, REGIONS, SECTORS } from './domain';
import { convert } from './money';
import { HOLDINGS, portfolioModel } from './portfolio';
import { fit } from './search';
import type { Mandate, Property } from './types';

const OWNED = /\bpor[a-z]{0,4}fol[a-z]*|\bholdings?\b/;
const CHANGE = /\b(affect\w*|effect\w*|efect\w*|impact\w*|chang\w*|differen\w*|happen\w*|influenc\w*|do (to|for)|mean for|add(s|ing|ed)?|buy(s|ing)?|bought|acquir\w*|look like)\b/;
const NOT_BUYING = /\b(sell\w*|sold|dispos\w*|remov\w*|delet\w*|drop\w*|without)\b/;
const NOT_HELD = /\b(mortgage|loan|lend\w*|borrow\w*|debt|leverage|gearing|ltv|dscr|icr|irr|npv|tax|taxes|forecast\w*|projected|projection)\b/;

/** True when the question asks what a purchase would do to the portfolio. */
export const asksEffect = (q: string): boolean => {
  const t = q.toLowerCase();
  return OWNED.test(t) && CHANGE.test(t) && !NOT_BUYING.test(t) && !NOT_HELD.test(t);
};

/** True when the question is about more than the one investment in front of the reader. */
export const asksSeveral = (q: string): boolean => /\b(these|those|them|they|both)\b/.test(q.toLowerCase());

const millions = (usd: number) => Math.round(usd / 1e5) / 10;
const money = (usd: number) => { const m = millions(usd); return m >= 1000 ? `$${(m / 1000).toFixed(2)}bn` : `$${m}m`; };
const pc = (x: number) => `${x.toFixed(1)}%`;

export interface EffectParts {
  lead: string;
  /** [label, before to after]. */
  rows: Array<[string, string]>;
  /** How many of the 5 mandate points it meets, and the gaps, in the mandate's currency. */
  met: number;
  miss: string[];
  foot: string;
}

/**
 * The effect of buying this one investment, in parts. `fm` writes a US dollar amount, in dollars unless another
 * formatter is passed. Null when the record lacks a price or a net income.
 */
export function effectParts(p: Property, mandate: Mandate, fm: (usd: number) => string = money): EffectParts | null {
  if (!p.asking_price || !p.net_income) return null;
  const base = portfolioModel([], mandate, null);
  const usd = convert(p.asking_price, p.currency, 'USD'), inc = convert(p.net_income, p.currency, 'USD');
  const tot = base.tot + usd, income = base.inc + inc;
  const waultSum = base.H.reduce((a, h) => a + h.net_income_usd * h.left, 0);
  const wault = p.wault_years == null ? base.wault : (waultSum + inc * p.wault_years) / (base.inc + inc);
  const share = (key: 'region' | 'asset_class', k: string, label: string): [string, string] => {
    const held = HOLDINGS.filter((h) => h[key] === k).reduce((a, h) => a + h.valuation_usd, 0);
    return [label, `${pc((held / base.tot) * 100)} to ${pc(((held + usd) / tot) * 100)} of value`];
  };
  const largest = Math.max(...HOLDINGS.map((h) => h.valuation_usd));
  const f = fit(p, mandate);
  return {
    lead: `Buying ${p.name} at the asking price (${fm(usd)}) would take your portfolio from ${fm(base.tot)} to ${fm(tot)}.`,
    rows: [
      ['Income a year', `${fm(base.inc)} to ${fm(income)}`],
      ['Yield on value', `${pc((base.inc / base.tot) * 100)} to ${pc((income / tot) * 100)}`],
      ['Average lease left', `${base.wault.toFixed(1)} to ${wault.toFixed(1)} years`],
      share('region', p.region, labelOf(REGIONS, p.region) || p.region),
      share('asset_class', p.asset_class, labelOf(SECTORS, p.asset_class) || p.asset_class),
      ['Largest single holding', `${pc((largest / base.tot) * 100)} to ${pc((Math.max(largest, usd) / tot) * 100)} of value`],
    ],
    met: f.met,
    miss: f.miss,
    foot: 'Buying costs and debt are not included.',
  };
}

/** The effect of buying this one investment, as a paragraph. */
export function effectOnPortfolio(p: Property, mandate: Mandate): string {
  const e = effectParts(p, mandate);
  if (!e) return `The record does not give both a price and a net income for ${p.name}, so the effect cannot be worked out. Your advisor can.`;
  return [
    e.lead,
    ...e.rows.map(([l, v]) => `${l}: ${v}.`),
    `It meets ${e.met} of 5 of your mandate${e.miss.length ? ` (${e.miss.join('; ')})` : ''}.`,
    e.foot,
  ].join(' ');
}
