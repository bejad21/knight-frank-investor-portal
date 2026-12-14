'use client';

import Link from 'next/link';
import { kind, place } from '@/lib/format';
import { incomeOf, pct, priceOf, sqm } from '@/lib/money';
import type { Property } from '@/lib/types';
import { Carousel } from './Carousel';
import { CardChips, Dots, Pips, useCard } from './card-data';
import { Kci, Money, PopButton } from './parts';

/** The listing card of Design C, called "Ledger": the yield beside the name and the figures ruled in rows. */
export function LedgerCard({ p }: { p: Property }) {
  const c = useCard(p);
  return (
    <article className="card kc kc-ledger" data-card data-s={p.slug}>
      <Carousel p={p} className="kc-ph car" head={<CardChips p={p} />} tail={(at) => <Dots count={p.photos.length} at={at} />} />
      <div className="kc-main">
        <div className="kc-hd">
          <div>
            <h3><Link href={c.href} data-hero>{p.name}</Link></h3>
            <p className="kc-loc"><Kci k="pin" /><span>{kind(p)} in {place(p)}</span></p>
          </div>
          <div className="kc-yl">{c.y == null ? <b className="nd">Not disclosed</b> : <b>{pct(c.y)}</b>}<span>Yield</span></div>
        </div>
        <dl className="kc-led">
          <div><dt>Asking price</dt><dd><Money value={priceOf(p, c.settings)} /></dd></div>
          <div><dt>Net income</dt><dd><Money value={incomeOf(p, c.settings)} /></dd></div>
          <div><dt>Size</dt><dd>{sqm(p.size_sqm, c.settings)} {p.size_basis}</dd></div>
          <div><dt>Tenure</dt><dd>{c.tenure}</dd></div>
          <div><dt>Let and strategy</dt><dd>{[c.letText, c.strategy].filter(Boolean).join(' · ')}</dd></div>
        </dl>
      </div>
      <div className="kc-ft">
        <span className={`kc-acc ${c.accKind}`} title={c.access.title}><Kci k={c.accIcon} />{c.access.label}</span>
        <div className={`kc-fit${c.f.miss.length ? '' : ' all'}`} title={c.fitTitle}>
          <Pips met={c.f.met} className="kc-seg" />
          <div>
            <b>{c.fitLabel}</b>
            {!!c.f.miss.length && <span>{c.f.miss[0]}{c.f.miss.length > 1 ? ` and ${c.f.miss.length - 1} more` : ''}</span>}
          </div>
        </div>
        <div className="kc-btns">
          <PopButton on={c.onSave} className="kc-tbtn kc-save" onPress={c.save}>
            <span className="kc-ico"><Kci k="bookmark" /><Kci k="bookmark_fill" /></span>{c.onSave ? 'Shortlisted' : 'Shortlist'}<span className="sr"> {p.name}</span>
          </PopButton>
          <PopButton on={c.onCmp} className="kc-tbtn kc-cmp" onPress={c.compare}>
            <span className="kc-ico"><Kci k="compare" /><Kci k="check" /></span>{c.onCmp ? 'Comparing' : 'Compare'}<span className="sr"> {p.name}</span>
          </PopButton>
        </div>
      </div>
    </article>
  );
}
