import { date, LONG, tenureOf } from './format';
import { afterCosts, areaIn, areaName, money, pct, sqm } from './money';
import type { Property, Settings } from './types';

export interface Answer {
  text: string;
  source?: string;
  /** True when the record does not hold the answer. */
  miss?: true;
}

/** Answers come only from the investment's own record. The first rule whose words match decides the answer. */
export function askAsset(p: Property, q: string, s: Settings): Answer {
  const t = q.toLowerCase();
  const a = (w: string) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;
  const sizeText = sqm(p.size_sqm, s);
  const rules: Array<[RegExp, string | null | undefined | 0 | false, string?]> = [
    [/wault|\blease\b|unexpired|how long|secured/, p.wault_years && `${p.wault_years} years weighted average unexpired lease term.`, 'lease term'],
    [/capital expenditure|capex|refurb/, null],
    [/occupan|vacan|how much is let/, p.occupancy_pct && `${p.occupancy_pct}% is let${p.occupancy_pct < 100 ? `, so ${100 - p.occupancy_pct}% is vacant` : ''}.`, 'occupancy'],
    [/tenant|occupier|operator/, !p.confidential && p.main_occupier && `The main occupier is ${a(p.main_occupier)}.`, 'main occupier'],
    [/after|buying cost|stamp|tax|net yield/, p.yield_pct && `${pct(afterCosts(p))} after buying costs of ${p.buying_costs_pct}%, compared with ${pct(p.yield_pct)} as quoted.`, 'yield and buying costs'],
    [/yield|return/, p.yield_pct && `${pct(p.yield_pct)}: ${p.yield_basis}.`, 'yield'],
    [/income|rent\b/, p.net_income && p.asking_price && `${money(p.net_income, p.currency)} net income a year.`, 'net income'],
    [/per sq|capital value/, p.asking_price && p.size_sqm && `${p.currency} ${Math.round(p.asking_price / areaIn(p.size_sqm, s)).toLocaleString('en-GB')} per ${areaName(s)}, from the asking price and ${p.size_basis}.`, 'price and size'],
    [/price|cost/, p.asking_price && `The asking price is ${money(p.asking_price, p.currency)}.`, 'asking price'],
    [/tenure|freehold|leasehold|ground/, `${tenureOf(p)}.`, 'tenure'],
    [/size|area|big/, `${sizeText} ${p.size_basis}.`, 'size'],
    [/deadline|offers|when/, p.offers_due && `Offers are due on ${date(p.offers_due, LONG)}.`, 'offer date'],
  ];
  const hit = rules.find(([re]) => re.test(t));
  return hit && hit[1] ? { text: hit[1] as string, source: hit[2] } : { text: 'This record does not say.', miss: true };
}

/** Questions worth suggesting for an investment: only those its record can answer. */
export const QA_TRY = [
  'How long is the income secured?',
  'How much is vacant?',
  'What is the yield after buying costs?',
  'Who is the main occupier?',
  'What is the price per sq m or sq ft?',
  'When are offers due?',
  'What is the tenure?',
  'What is the net income?',
];

export const qaSuggest = (p: Property, s: Settings): string[] => QA_TRY.filter((q) => !askAsset(p, q, s).miss).slice(0, 4);
