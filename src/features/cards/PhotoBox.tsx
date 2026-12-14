'use client';

import { usePortal } from '@/features/shell/portal';
import { labelOf, SECTORS } from '@/lib/domain';
import { isNew } from '@/lib/format';
import { SECTOR_SHORT } from '@/lib/mandate';
import { fit } from '@/lib/search';
import type { Property } from '@/lib/types';
import { Carousel } from './Carousel';
import { useAccess } from './parts';

const ACCESS_ICON = {
  'is-nda': <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /></svg>,
  'is-open': <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" /><path d="M5.5 7V5a2.5 2.5 0 0 1 4.6-1.3" /></svg>,
  'is-signed': <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4" /></svg>,
};

/** The photograph with its labels, used on the lead card and in lists. */
export function PhotoBox({ p }: { p: Property }) {
  const access = useAccess(p);
  const n = p.photos.length;
  const flags: [string, string][] = [['type', SECTOR_SHORT[p.asset_class] || labelOf(SECTORS, p.asset_class)]];
  if (p.status === 'under_offer') flags.push(['dark', 'Under offer']);
  if (p.confidential) flags.push(['plain', 'Off-market']);
  if (isNew(p) && p.status !== 'under_offer') flags.push(['red', 'New']);
  return (
    <Carousel
      p={p}
      className="ph car"
      tail={(index) => (
        <>
          <span className="fls">{flags.map(([c, t]) => <i key={t} className={`fl ${c}`}>{t}</i>)}</span>
          <span className={`acc ${access.key}`} title={access.title}>{ACCESS_ICON[access.key]}{access.label}</span>
          {n > 1 && <span className="ctr" aria-live="polite"><b>{index + 1}</b> / {n}</span>}
        </>
      )}
    />
  );
}

const DIAMOND = (
  <svg className="dia" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 0l6 6-6 6-6-6z" /></svg>
);

/** One line saying how many of the five mandate points the investment meets. */
export function FitText({ p }: { p: Property }) {
  const { mandate } = usePortal();
  const f = fit(p, mandate);
  return f.miss.length === 0 ? (
    <span className="fit yes">{DIAMOND}Meets {f.met} of 5</span>
  ) : (
    <span className="fit">Meets {f.met} of 5. {f.miss[0]}</span>
  );
}
