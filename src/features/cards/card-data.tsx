'use client';

/** What all three listing cards say about an investment; each design only lays it out differently. */
import { usePortal } from '@/features/shell/portal';
import { SECTORS, STRATEGIES, labelOf } from '@/lib/domain';
import { isNew, tenureOf } from '@/lib/format';
import { SECTOR_SHORT } from '@/lib/mandate';
import { yieldNum } from '@/lib/money';
import { fit } from '@/lib/search';
import type { Property } from '@/lib/types';
import { Kci, useAccess } from './parts';

export function useCard(p: Property) {
  const { design, settings, saved, cmp, mandate, toggleSaved, toggleCmp } = usePortal();
  const access = useAccess(p);
  const f = fit(p, mandate);
  const letText = p.occupancy_pct == null ? '' : p.occupancy_pct >= 100 ? 'Fully let' : `${Math.round(p.occupancy_pct)}% let`;
  return {
    settings,
    href: `${design.root}/asset/${p.slug}`,
    f,
    y: yieldNum(p, settings),
    tenure: tenureOf(p),
    letText,
    strategy: labelOf(STRATEGIES, p.strategy),
    access,
    accKind: { 'is-open': 'open', 'is-nda': 'req', 'is-signed': 'kc-ok' }[access.key],
    accIcon: { 'is-open': 'open', 'is-nda': 'lock', 'is-signed': 'signed' }[access.key],
    fitTitle: f.miss.length ? `Not met: ${f.miss.join('; ')}` : 'Meets all five parts of your mandate: region, sector, price, yield and tenure',
    fitLabel: `Meets ${f.met} of 5`,
    onSave: saved.includes(p.slug),
    onCmp: cmp.includes(p.slug),
    save: () => toggleSaved(p.slug),
    compare: () => toggleCmp(p.slug),
  };
}

export function CardChips({ p }: { p: Property }) {
  return (
    <div className="kc-tl">
      <span className="kc-chip type"><Kci k={p.asset_class} />{SECTOR_SHORT[p.asset_class] || labelOf(SECTORS, p.asset_class)}</span>
      {isNew(p) && p.status !== 'under_offer' && <span className="kc-chip new">New</span>}
      {p.status === 'under_offer' && <span className="kc-chip dark">Under offer</span>}
      {p.confidential && <span className="kc-chip plain">Off-market</span>}
    </div>
  );
}

export const Dots = ({ count, at }: { count: number; at: number }) =>
  count > 1 ? <span className="kc-dots" aria-hidden="true">{Array.from({ length: count }, (_, i) => <i key={i} className={i === at ? 'on' : ''} />)}</span> : null;

export const Pips = ({ met, className }: { met: number; className: string }) => (
  <span className={className} aria-hidden="true">{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= met ? 'on' : ''} />)}</span>
);
