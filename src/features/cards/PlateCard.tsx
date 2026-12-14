'use client';

import Link from 'next/link';
import { usePortal } from '@/features/shell/portal';
import { labelOf, SECTORS } from '@/lib/domain';
import { isNew, kind, place, tenureOf } from '@/lib/format';
import { SECTOR_SHORT } from '@/lib/mandate';
import { areaName, incomeOf, pct, priceOf, sqm, yieldNum } from '@/lib/money';
import { fit } from '@/lib/search';
import type { Property } from '@/lib/types';
import { Carousel } from './Carousel';
import { Kci, Money, PopButton, useAccess } from './parts';

/** The listing card of Design A, called "Plate". */
export function PlateCard({ p }: { p: Property }) {
  const { design, settings, saved, cmp, mandate, toggleSaved, toggleCmp } = usePortal();
  const access = useAccess(p);
  const f = fit(p, mandate);
  const href = `${design.root}/asset/${p.slug}`;
  const ten = tenureOf(p).split(', ');
  const y = yieldNum(p, settings);
  const onSave = saved.includes(p.slug);
  const onCmp = cmp.includes(p.slug);
  const accKind = { 'is-open': 'open', 'is-nda': 'req', 'is-signed': 'kc-ok' }[access.key];
  const accIcon = { 'is-open': 'open', 'is-nda': 'lock', 'is-signed': 'signed' }[access.key];

  return (
    <article className="card kc kc-plate" data-card data-s={p.slug}>
      <Carousel
        p={p}
        className="kc-ph car"
        head={
          <>
            <div className="kc-tl">
              <span className="kc-chip type"><Kci k={p.asset_class} />{SECTOR_SHORT[p.asset_class] || labelOf(SECTORS, p.asset_class)}</span>
              {isNew(p) && p.status !== 'under_offer' && <span className="kc-chip new">New</span>}
              {p.status === 'under_offer' && <span className="kc-chip dark">Under offer</span>}
              {p.confidential && <span className="kc-chip plain">Off-market</span>}
            </div>
            <div className="kc-tr">
              <PopButton on={onSave} className="kc-act kc-save" onPress={() => toggleSaved(p.slug)} label={`Shortlist ${p.name}`}>
                <span className="kc-ico"><Kci k="bookmark" /><Kci k="bookmark_fill" /></span>
                <span className="kc-lbl">{onSave ? 'Shortlisted' : 'Shortlist'}</span>
              </PopButton>
              <PopButton on={onCmp} className="kc-act kc-cmp" onPress={() => toggleCmp(p.slug)} label={`Compare ${p.name}`}>
                <span className="kc-ico"><Kci k="compare" /><Kci k="check" /></span>
                <span className="kc-lbl">{onCmp ? 'Comparing' : 'Compare'}</span>
              </PopButton>
            </div>
          </>
        }
        tail={
            <div className="kc-cap">
              <h3><Link href={href} data-hero>{p.name}</Link></h3>
              <p className="kc-loc"><Kci k="pin" />{kind(p)} in {place(p)}</p>
              <dl className="kc-big">
                <div><dt>Asking price</dt><dd><Money value={priceOf(p, settings)} /></dd></div>
                <div className="y"><dt>Yield</dt><dd>{y == null ? <span className="na">Not disclosed</span> : pct(y)}</dd></div>
              </dl>
            </div>
        }
      />
      <div className="kc-strip">
        <dl className="kc-st">
          <div><dt>Net income</dt><dd><Money value={incomeOf(p, settings)} /></dd></div>
          <div><dt>Size</dt><dd>{sqm(p.size_sqm, settings).replace(/ (sq .*)$/, '')}<em>{areaName(settings)} {p.size_basis}</em></dd></div>
          <div><dt>Tenure</dt><dd>{ten[0]}<em>{ten[1] ? ten[1] + ' left' : 'Held outright'}</em></dd></div>
        </dl>
        <div className="kc-st2">
          <span className={`kc-acc ${accKind}`} title={access.title}><Kci k={accIcon} />{access.label}</span>
          <span
            className={`kc-fit${f.miss.length ? '' : ' all'}`}
            title={f.miss.length ? `Not met: ${f.miss.join('; ')}` : 'Meets all five parts of your mandate: region, sector, price, yield and tenure'}
          >
            <span className="kc-pips" aria-hidden="true">{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= f.met ? 'on' : ''} />)}</span>
            Meets {f.met} of 5
          </span>
        </div>
      </div>
    </article>
  );
}
