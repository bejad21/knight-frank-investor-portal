'use client';

import Link from 'next/link';
import { kind, place } from '@/lib/format';
import { incomeOf, pct, priceOf, sqm } from '@/lib/money';
import type { Property } from '@/lib/types';
import { Carousel } from './Carousel';
import { CardChips, Pips, useCard } from './card-data';
import { Kci, Money, PopButton } from './parts';

/** The listing card of Design B, called "Clear": the whole photograph beside every figure. */
export function ClearCard({ p }: { p: Property }) {
  const c = useCard(p);
  const income = incomeOf(p, c.settings);
  return (
    <article className="card kc kc-clear" data-card data-s={p.slug}>
      <Carousel p={p} className="kc-ph car" media tail={(at) => (p.photos.length > 1 ? <span className="ctr kc-ctr" aria-live="polite"><b>{at + 1}</b><i>/</i><span>{p.photos.length}</span></span> : null)} />
      <div className="kc-body">
        <div className="kc-top"><CardChips p={p} /></div>
        <h3><Link href={c.href} data-hero>{p.name}</Link></h3>
        <p className="kc-loc"><Kci k="pin" />{kind(p)} in {place(p)}</p>
        <dl className="kc-figs">
          <div><dt>Asking price</dt><dd><Money value={priceOf(p, c.settings)} /></dd></div>
          <div className="key"><dt>Yield</dt><dd>{c.y == null ? <span className="na">Not disclosed</span> : pct(c.y)}</dd></div>
        </dl>
        <ul className="kc-facts">
          <li><Kci k="chart" /><div><span>Net income</span><Money value={income} /></div></li>
          <li><Kci k="ruler" /><div><span>Size</span>{sqm(p.size_sqm, c.settings)} {p.size_basis}</div></li>
          <li><Kci k="tenure" /><div><span>Tenure</span>{c.tenure}</div></li>
          <li><Kci k="key" /><div><span>Let and strategy</span>{[c.letText, c.strategy].filter(Boolean).join(' · ')}</div></li>
        </ul>
        <div className="kc-foot">
          <span className={`kc-fit${c.f.miss.length ? '' : ' all'}`} title={c.fitTitle}><Pips met={c.f.met} className="kc-pips" />{c.fitLabel}</span>
          <span className={`kc-acc ${c.accKind}`} title={c.access.title}><Kci k={c.accIcon} />{c.access.label}</span>
        </div>
        <div className="kc-btns">
          <PopButton on={c.onSave} className="kc-btn kc-save" onPress={c.save} label={`Shortlist ${p.name}`}>
            <span className="kc-ico"><Kci k="bookmark" /><Kci k="bookmark_fill" /></span>
            <span className="kc-lbl">{c.onSave ? 'Shortlisted' : 'Shortlist'}</span>
          </PopButton>
          <PopButton on={c.onCmp} className="kc-btn kc-cmp" onPress={c.compare} label={`Compare ${p.name}`}>
            <span className="kc-ico"><Kci k="compare" /><Kci k="check" /></span>
            <span className="kc-lbl">{c.onCmp ? 'Comparing' : 'Compare'}</span>
          </PopButton>
        </div>
      </div>
    </article>
  );
}
