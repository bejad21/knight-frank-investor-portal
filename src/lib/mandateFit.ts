import { REGIONS, labelOf } from './domain';
import { SECTOR_SHORT, cap, list } from './mandate';
import { budgetValue, convert, money, pct, shownGap } from './money';
import type { Mandate, Property } from './types';

export interface Part {
  key: 'region' | 'sector' | 'price' | 'yield' | 'tenure';
  label: string;
  icon: string;
  /** What this investment is. */
  has: string;
  /** What the mandate asks for, in words. */
  want: string;
  ok: boolean;
  /** For a part that is not met: by how much, or why. */
  gap: string;
}

/**
 * The five parts of a mandate for one investment, each with what was asked, what the investment is and the gap.
 * Amounts are shown in `shown`, the currency the investor chose, though the test is made on the mandate's own figures.
 */
export function mandateParts(p: Property, m: Mandate, shown: string = m.cur): Part[] {
  const region = labelOf(REGIONS, p.region) || p.region;
  const sector = SECTOR_SHORT[p.asset_class] ?? p.asset_class;
  const usd = p.asking_price == null ? null : convert(p.asking_price, p.currency, m.cur);
  const okR = m.regions.includes(p.region);
  const okS = m.sectors.includes(p.asset_class);
  const okP = usd != null && usd >= m.min && usd <= m.max;
  const okY = p.yield_pct != null && p.yield_pct >= m.y;
  const okT = !m.tenure || p.tenure === m.tenure;
  const tenure = p.tenure === 'leasehold' ? 'Leasehold' : 'Freehold';
  const c = shown === 'local' ? m.cur : shown;
  const inShown = (v: number) => money(convert(v, m.cur, c), c);
  const bound = (v: number) => (c === m.cur ? v : budgetValue(v, m.cur, c));
  const budget = (v: number) => money(bound(v), c);
  const gapTo = (v: number) => shownGap(convert(usd!, m.cur, c), bound(v), c);
  return [
    { key: 'region', label: 'Region', icon: 'globe', has: region, want: m.regions.length ? list(m.regions.map((k) => labelOf(REGIONS, k) || k)) : 'No region chosen', ok: okR, gap: `${region} is outside your regions` },
    { key: 'sector', label: 'Sector', icon: 'buildings', has: sector, want: m.sectors.length ? list(m.sectors.map((k) => SECTOR_SHORT[k] ?? k)) : 'No sector chosen', ok: okS, gap: `${sector} is outside your sectors` },
    {
      key: 'price', label: 'Price', icon: 'tag', has: usd == null ? 'On application' : inShown(usd), want: `${budget(m.min)} to ${budget(m.max)}`, ok: okP,
      gap: usd == null ? 'The price is on application' : usd > m.max ? `${gapTo(m.max)} above your maximum` : `${gapTo(m.min)} below your minimum`,
    },
    {
      key: 'yield', label: 'Yield', icon: 'percent', has: p.yield_pct == null ? 'Not disclosed' : pct(p.yield_pct), want: `${m.y}% or more`, ok: okY,
      gap: p.yield_pct == null ? 'The yield is not disclosed' : `${(m.y - p.yield_pct).toFixed(1)} points below your minimum`,
    },
    { key: 'tenure', label: 'Tenure', icon: 'key', has: tenure, want: m.tenure ? cap(m.tenure) : 'Any tenure', ok: okT, gap: `${tenure}, you asked for ${m.tenure}` },
  ];
}
