import raw from '@/data/holdings.json';
import { bySlug, labelOf, REGIONS, SECTORS } from './domain';
import { inRegion, mandateText } from './mandate';
import { convert } from './money';
import { fit } from './search';
import type { Mandate, Property } from './types';

interface Raw {
  id: string; name: string; region: string; asset_class: string; country: string; acquired_on: string;
  acquisition_price_usd: number; valuation_usd: number; net_income_usd: number; lease_expiry: string;
}
export interface Holding extends Raw {
  held: number; gain: number; cum: number; left: number; yoc: number; yov: number; tr: number; cur: string;
}
export interface Share { k: string; label: string; now: number; after: number }
export interface MandateRow { t: string; now: string; goal: string; ok: boolean; why: string }

/** Every figure on the portfolio page is worked out as of this date, so the sample data never ages. */
const ASOF = new Date('2026-12-09T12:00');
const YEAR = 365.25 * 864e5;
const yrsTo = (d: string) => Math.max(0, (+new Date(d + 'T12:00') - +ASOF) / YEAR);
const yrsSince = (d: string) => Math.max(0.1, (+ASOF - +new Date(d + 'T12:00')) / YEAR);

/** The currency each sample holding is valued in, by region. */
export const HCUR: Record<string, string> = { uk: 'GBP', europe: 'EUR', usa: 'USD', asia: 'SGD', middle_east: 'AED', australia: 'AUD', africa: 'ZAR', rest_of_world: 'USD' };

export const HOLDINGS: Raw[] = raw as Raw[];

export interface PortfolioModel {
  H: Holding[]; tot: number; cost: number; inc: number; cum: number; wault: number; top: Holding[]; top3: number; hhi: number; topShare: number;
  mine: Property[]; cand: Property | undefined; add: number; cInc: number; nTot: number; nInc: number; nWault: number; nTop: number;
  byGain: Holding[]; cap: number; perfText: string; losers: Holding[];
  ladder: [string, number][]; by2030: number; first: Holding; firstName: string; firstYear: number;
  region: Share[]; sector: Share[]; currency: Share[]; incBy: Record<string, number>;
  sentence: string; mandRows: MandateRow[]; mandOn: number; mandateText: string;
}

/** Works out the whole portfolio page, with an optional shortlisted investment added to show how it would change things. */
export function portfolioModel(saved: string[], mandate: Mandate, add: string | null): PortfolioModel {
  const H: Holding[] = HOLDINGS.map((h) => {
    const held = yrsSince(h.acquired_on);
    const gain = h.valuation_usd / h.acquisition_price_usd - 1;
    const cum = h.net_income_usd * held;
    return { ...h, held, gain, left: yrsTo(h.lease_expiry), yoc: h.net_income_usd / h.acquisition_price_usd, yov: h.net_income_usd / h.valuation_usd, cum, tr: (h.valuation_usd - h.acquisition_price_usd + cum) / h.acquisition_price_usd / held, cur: HCUR[h.region] || 'USD' };
  });
  const sum = (k: 'acquisition_price_usd' | 'valuation_usd' | 'net_income_usd' | 'cum') => H.reduce((a, h) => a + h[k], 0);
  const cost = sum('acquisition_price_usd'), tot = sum('valuation_usd'), inc = sum('net_income_usd'), cum = sum('cum');
  const wault = H.reduce((a, h) => a + h.net_income_usd * h.left, 0) / inc;
  const top = [...H].sort((a, b) => b.valuation_usd - a.valuation_usd);
  const top3 = top.slice(0, 3).reduce((a, h) => a + h.valuation_usd, 0) / tot;
  const hhi = H.reduce((a, h) => a + (h.valuation_usd / tot) ** 2, 0);
  const mine = saved.map(bySlug).filter((p): p is Property => !!p && !!p.asking_price);
  const cand = mine.find((p) => p.slug === add);
  const addUsd = cand ? (fit(cand, mandate).usd ?? 0) : 0;
  const cInc = cand && cand.net_income ? convert(cand.net_income, cand.currency, 'USD') : 0;
  const cW = cand?.wault_years;
  const nTot = tot + addUsd, nInc = inc + cInc;
  const nWault = cand && cW != null && cInc ? (H.reduce((a, h) => a + h.net_income_usd * h.left, 0) + cInc * cW) / nInc : wault;
  const nTop = Math.max(...H.map((h) => h.valuation_usd), addUsd) / nTot;

  const shares = (key: 'region' | 'asset_class' | 'cur', labels: ReadonlyArray<readonly [string, string, ...string[]]> | null, getter: ((p: Property) => string | null) | null): Share[] => {
    const by: Record<string, number> = {};
    H.forEach((h) => { by[h[key]] = (by[h[key]] || 0) + h.valuation_usd; });
    const ck = cand && getter ? getter(cand) : null;
    const now = { ...by };
    if (cand && ck) by[ck] = (by[ck] || 0) + addUsd;
    return Object.keys(by).map((k) => ({ k, label: labels ? labelOf(labels, k) || k : k, now: ((now[k] || 0) / tot) * 100, after: (by[k] / (tot + addUsd)) * 100 })).sort((a, b) => b.after - a.after);
  };
  const region = shares('region', REGIONS, (c) => c.region);
  const sector = shares('asset_class', SECTORS, (c) => c.asset_class);
  const currency = shares('cur', null, null);

  const byGain = [...H].sort((a, b) => b.gain - a.gain);
  const cap = H.reduce((a, h) => a + h.valuation_usd - h.acquisition_price_usd, 0);
  const losers = byGain.filter((h) => h.gain < 0);
  const perfText = `${H.length - losers.length} of ${H.length} holdings are worth more than they cost.${losers.length ? ` ${losers.map((h) => `${h.name.replace('Sample ', '')} (${(h.gain * 100).toFixed(0)}%)`).join(' and ')} ${losers.length > 1 ? 'are' : 'is'} worth less.` : ''}`;

  const yrs: Record<string, number> = {};
  H.forEach((h) => { const y = h.lease_expiry.slice(0, 4); const k = +y >= 2036 ? '2036+' : y; yrs[k] = (yrs[k] || 0) + h.net_income_usd; });
  const ladder = Object.entries(yrs).sort((a, b) => parseInt(a[0]) - parseInt(b[0]));
  const by2030 = ladder.filter(([y]) => parseInt(y) <= 2030).reduce((a, [, v]) => a + v, 0) / inc;
  const first = [...H].sort((a, b) => a.left - b.left)[0];
  const incBy: Record<string, number> = {};
  H.forEach((h) => { incBy[h.asset_class] = (incBy[h.asset_class] || 0) + h.net_income_usd; });

  const rg = cand ? region.find((r) => r.k === cand.region) : undefined;
  const sentence = cand && rg ? `Adding ${cand.name} moves ${inRegion({ region: cand.region, country: '', city: '' })} from ${rg.now.toFixed(0)}% to ${rg.after.toFixed(0)}% of your portfolio.` : '';

  const inM = (arr: string[], key: 'region' | 'asset_class') => (H.filter((h) => arr.includes(h[key])).reduce((a, h) => a + h.valuation_usd, 0) / tot) * 100;
  const mr = inM(mandate.regions, 'region'), ms = inM(mandate.sectors, 'asset_class'), yv = (inc / tot) * 100;
  const outR = H.filter((h) => !mandate.regions.includes(h.region as never)).map((h) => labelOf(REGIONS, h.region));
  const outS = H.filter((h) => !mandate.sectors.includes(h.asset_class as never)).map((h) => labelOf(SECTORS, h.asset_class));
  const mandRows: MandateRow[] = [
    { t: 'Income yield on value', now: yv.toFixed(1) + '%', goal: `${mandate.y}% or more`, ok: yv >= mandate.y, why: yv >= mandate.y ? 'Above the minimum you set.' : 'Below the minimum you set.' },
    { t: 'Value in your regions', now: mr.toFixed(0) + '%', goal: '100%', ok: mr >= 95, why: mr >= 95 ? 'All of it sits in the regions you chose.' : `${(100 - mr).toFixed(0)}% sits outside, in ${[...new Set(outR)].join(' and ')}.` },
    { t: 'Value in your asset classes', now: ms.toFixed(0) + '%', goal: '100%', ok: ms >= 95, why: ms >= 95 ? 'All of it sits in the classes you chose.' : `${(100 - ms).toFixed(0)}% sits outside, in ${[...new Set(outS)].join(' and ').toLowerCase()}.` },
    { t: 'Largest holding', now: ((top[0].valuation_usd / tot) * 100).toFixed(0) + '%', goal: 'Under 20%', ok: top[0].valuation_usd / tot < 0.2, why: 'A common limit for one asset in a diversified portfolio. A sample guide, not your rule.' },
  ];
  return {
    H, tot, cost, inc, cum, wault, top, top3, hhi, topShare: top[0].valuation_usd / tot, mine, cand, add: addUsd, cInc, nTot, nInc, nWault, nTop,
    byGain, cap, perfText, losers, ladder, by2030, first, firstName: first.name.replace('Sample ', ''), firstYear: new Date(first.lease_expiry + 'T12:00').getFullYear(),
    region, sector, currency, incBy, sentence, mandRows, mandOn: mandRows.filter((r) => r.ok).length, mandateText: mandateText(mandate),
  };
}
