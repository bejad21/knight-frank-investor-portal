'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { kind, place } from '@/lib/format';
import { incomeOf, pct, priceOf, sqm } from '@/lib/money';
import type { Property } from '@/lib/types';
import { Carousel } from './Carousel';
import { CardChips, Pips, useCard } from './card-data';
import { Kci, Money, PopButton } from './parts';

const counter = (p: Property) => (at: number) =>
  p.photos.length > 1 ? <span className="ctr kc-ctr" aria-live="polite"><b>{at + 1}</b><i>/</i><span>{p.photos.length}</span></span> : null;

/** On a phone a row goes straight to the investment, as in designs B and C; the panel over the map is for larger screens. */
const onPhone = () => matchMedia('(max-width: 40rem)').matches;

/** Design A's split-view list row, called "Lens": the whole photograph beside the figures. Choosing it opens the panel over the map. */
export function LensRow({ p, selected = false, onOpen: open }: { p: Property; selected?: boolean; onOpen?: (slug: string) => void }) {
  const c = useCard(p);
  const router = useRouter();
  const onOpen = open ?? (() => router.push(c.href));
  return (
    <article
      className={`card kc kc-row${selected ? ' sel' : ''}`}
      data-card
      data-s={p.slug}
      onClickCapture={(e) => {
        if (!(e.target as Element).closest('.csl') || onPhone()) return;
        e.preventDefault();
        e.stopPropagation();
        onOpen(p.slug);
      }}
    >
      <Carousel p={p} className="kc-ph car" media tail={counter(p)} />
      <div className="kc-bd">
        <div className="kc-top"><CardChips p={p} /></div>
        <h3><button type="button" className="kc-open" data-lens={p.slug} onClick={() => (onPhone() ? router.push(c.href) : onOpen(p.slug))}>{p.name}</button></h3>
        <p className="kc-loc"><Kci k="pin" />{kind(p)} in {place(p)}</p>
        <dl className="kc-figs">
          <div><dt>Asking price</dt><dd><Money value={priceOf(p, c.settings)} /></dd></div>
          <div className="key"><dt>Yield</dt><dd>{c.y == null ? <span className="na">Not disclosed</span> : pct(c.y)}</dd></div>
          <div><dt>Net income</dt><dd><Money value={incomeOf(p, c.settings)} /></dd></div>
        </dl>
        <div className="kc-foot">
          <span className={`kc-fit${c.f.miss.length ? '' : ' all'}`} title={c.fitTitle}><Pips met={c.f.met} className="kc-pips" />{c.fitLabel}</span>
          <span className={`kc-acc ${c.accKind}`} title={c.access.title}><Kci k={c.accIcon} />{c.access.label}</span>
          <span className="kc-acts">
            <PopButton on={c.onSave} className="kc-act kc-save" onPress={c.save} label={`Shortlist ${p.name}`}>
              <span className="kc-ico"><Kci k="bookmark" /><Kci k="bookmark_fill" /></span>
              <span className="kc-lbl">{c.onSave ? 'Shortlisted' : 'Shortlist'}</span>
            </PopButton>
            <PopButton on={c.onCmp} className="kc-act kc-cmp" onPress={c.compare} label={`Compare ${p.name}`}>
              <span className="kc-ico"><Kci k="compare" /><Kci k="check" /></span>
              <span className="kc-lbl">{c.onCmp ? 'Comparing' : 'Compare'}</span>
            </PopButton>
          </span>
        </div>
      </div>
    </article>
  );
}

/** The investment opened over the map: a large gallery, the figures, and the way into the full page. */
export function LensPanel({ p, onClose }: { p: Property; onClose: () => void }) {
  const c = useCard(p);
  const facts: [string, string, ReactNode][] = [
    ['chart', 'Net income', <Money key="i" value={incomeOf(p, c.settings)} />],
    ['ruler', 'Size', `${sqm(p.size_sqm, c.settings)} ${p.size_basis}`],
    ['tenure', 'Tenure', c.tenure],
    ['key', 'Let and strategy', [c.letText, c.strategy].filter(Boolean).join(' · ')],
  ];
  return (
    <>
      <button type="button" className="lp-x" data-lensclose onClick={onClose} aria-label="Close">
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 4.5l11 11M15.5 4.5l-11 11" /></svg>
      </button>
      <div className="lp-media"><Carousel p={p} className="kc-ph car" tail={counter(p)} /></div>
      <div className="lp-bd">
        <div className="kc-top"><CardChips p={p} /></div>
        <h2><Link className="lp-name" href={c.href} data-hero>{p.name}</Link></h2>
        <p className="kc-loc"><Kci k="pin" />{kind(p)} in {place(p)}</p>
        <p className="lp-sum">{p.summary}</p>
        <dl className="lp-big">
          <div><dt>Asking price</dt><dd><Money value={priceOf(p, c.settings)} /></dd></div>
          <div className="key"><dt>Yield</dt><dd>{c.y == null ? <span className="na">Not disclosed</span> : pct(c.y)}</dd></div>
        </dl>
        <ul className="lp-facts">
          {facts.map(([k, l, v]) => <li key={k}><Kci k={k} /><div><span>{l}</span>{v}</div></li>)}
        </ul>
        <div className="lp-foot">
          <span className={`kc-fit${c.f.miss.length ? '' : ' all'}`} title={c.fitTitle}><Pips met={c.f.met} className="kc-pips" />{c.fitLabel}</span>
          <span className={`kc-acc ${c.accKind}`} title={c.access.title}><Kci k={c.accIcon} />{c.access.label}</span>
        </div>
        <div className="lp-acts">
          <PopButton on={c.onSave} className="kc-btn kc-save" onPress={c.save} label={`Shortlist ${p.name}`}>
            <span className="kc-ico"><Kci k="bookmark" /><Kci k="bookmark_fill" /></span>
            <span className="kc-lbl">{c.onSave ? 'Shortlisted' : 'Shortlist'}</span>
          </PopButton>
          <PopButton on={c.onCmp} className="kc-btn kc-cmp" onPress={c.compare} label={`Compare ${p.name}`}>
            <span className="kc-ico"><Kci k="compare" /><Kci k="check" /></span>
            <span className="kc-lbl">{c.onCmp ? 'Comparing' : 'Compare'}</span>
          </PopButton>
        </div>
        <Link className="lp-open" href={c.href} data-hero>Open the full investment<Kci k="arrow" /></Link>
      </div>
    </>
  );
}
