'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type CSSProperties } from 'react';
import { ListingCard } from '@/features/cards/ListingCard';
import { RecsHead } from '@/features/cards/RecsHead';
import { Photo } from '@/features/shell/Photo';
import { usePortal } from '@/features/shell/portal';
import { ALL, bySlug } from '@/lib/domain';
import type { Property } from '@/lib/types';
import { opportunities } from '@/lib/mandate';
import { fit } from '@/lib/search';
import { Compare } from './Compare';
import { useImBoost } from './Ims';
import { comparePdf } from './comparePdf';

type Tab = 'saved' | 'compare';

export function ShortlistPage({ initialTab }: { initialTab?: Tab }) {
  const params = useSearchParams();
  const { saved, setCmp, mandate, design, toast, logAct, settings, profile } = usePortal();
  const boost = useImBoost();
  const root = design.root;
  const idsParam = params.get('ids');
  const tabParam = params.get('tab');
  const router = useRouter();

  useEffect(() => {
    if (tabParam === 'mand' || tabParam === 'act') router.replace(`${root}/account?tab=${tabParam}${location.hash}`);
  }, [tabParam, root, router]);

  // A link with ids (the assistant's "Open the comparison") loads them into the one comparison basket, then drops them from the address.
  useEffect(() => {
    if (idsParam === null) return;
    const ids = idsParam.split(',').filter((x) => bySlug(x)).slice(0, 4);
    if (ids.length) setCmp(ids);
    history.replaceState(null, '', `${location.pathname}?tab=${tabParam || 'compare'}`);
    // Runs once per arrival with ids.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsParam]);

  const mine = saved.map(bySlug).filter((p): p is NonNullable<typeof p> => !!p);
  const recs = ALL.filter((p) => !saved.includes(p.slug) && p.status === 'available')
    .sort((a, b) => fit(b, mandate).met - fit(a, mandate).met || boost(b) - boost(a) || (b.yield_pct ?? 0) - (a.yield_pct ?? 0)).slice(0, design.key === 'c' ? 3 : 4);

  const on: Tab = tabParam === 'saved' || tabParam === 'compare' ? tabParam : idsParam !== null ? 'compare' : (initialTab ?? 'saved');
  const urlIds = (ids: string[]) => history.replaceState(null, '', `${location.pathname}?tab=compare${ids.length ? '&ids=' + ids.join(',') : ''}`);

  return (
    <main id="main" className="wrap sl">
      <div className="slhead">
        <h1>Shortlist</h1>
        <button className="btn ghost" data-dialog="enquire" onClick={() => window.dispatchEvent(new CustomEvent('kf:dialog', { detail: { name: 'enquire', title: 'Send to Knight Frank' } }))}>Send to Knight Frank</button>
      </div>
      <Switch on={on} mine={mine} />
      <div className="slp" role="tabpanel" id="pp-saved" aria-labelledby="pt-saved" hidden={on !== 'saved'}>
        <section className="saved" aria-labelledby="sh">
          <h2 id="sh">Your shortlist</h2>
          {mine.length ? <div className="cards">{mine.map((p) => <ListingCard key={p.slug} p={p} />)}</div> : (
            <div className="empty"><h2>Your shortlist is empty</h2><p>Use the bookmark on any investment to keep it here.</p><p><Link className="btn" href={`${root}/search`}>Browse investments</Link></p></div>
          )}
        </section>
        <section className="recs" aria-labelledby="rh"><RecsHead id="rh" /><div className="cards">{recs.map((p) => <ListingCard key={p.slug} p={p} />)}</div></section>
      </div>
      <div className="slp" role="tabpanel" id="pp-compare" aria-labelledby="pt-compare" hidden={on !== 'compare'}>
        <Compare ids={idsParam ? idsParam.split(',').filter(Boolean) : []} onUrl={urlIds} onPdf={(list, lead) => { toast('Preparing your PDF'); comparePdf(list, lead, { s: settings, m: mandate, who: `${profile.contact}, ${profile.org}` }).then(() => { logAct(`Downloaded a comparison of ${list.length}`); toast('Downloaded. Check your downloads folder'); }); }} />
      </div>
    </main>
  );
}

const TAB_KEYS: Tab[] = ['saved', 'compare'];

function Switch({ on, mine }: { on: Tab; mine: Property[] }) {
  const { cmp } = usePortal();
  const [kbd, setKbd] = useState(false);
  const inCmp = cmp.map(bySlug).filter((p): p is Property => !!p).slice(0, 4);
  const open = (k: Tab, byKey = false) => {
    setKbd(byKey);
    history.replaceState(null, '', `${location.pathname}?tab=${k}`);
    if (byKey) document.getElementById(`pt-${k}`)?.focus();
  };
  const half = (k: Tab) => k === 'saved' ? (
    <>
      <span className="sw-txt"><b>Saved</b><small>{opportunities(mine.length)}</small></span>
      <span className="sw-stack">{mine.slice(0, 5).map((p, i) => <Photo key={p.slug} id={p.photos[0]} style={{ '--i': i } as CSSProperties} />)}</span>
    </>
  ) : (
    <>
      <span className="sw-txt"><b>Compare</b><small>{inCmp.length} of 4 chosen</small></span>
      <span className="sw-slots">{[0, 1, 2, 3].map((n) => inCmp[n]
        ? <span key={inCmp[n].slug} style={{ '--i': n + 5 } as CSSProperties}><Photo id={inCmp[n].photos[0]} /><em>{n + 1}</em></span>
        : <span key={'e' + n} className="sw-free" />)}</span>
    </>
  );
  return (
    <div className={`slsw${kbd ? ' kbd' : ''}`} data-on={on}>
      <div className="sw-row" role="tablist" aria-label="Shortlist" onKeyDown={(e) => {
        const i = TAB_KEYS.indexOf(on);
        const to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? 1 : null;
        if (to == null) return;
        e.preventDefault();
        open(TAB_KEYS[(to + 2) % 2], true);
      }}>
        {TAB_KEYS.map((k) => (
          <button key={k} type="button" role="tab" id={`pt-${k}`} aria-controls={`pp-${k}`} aria-selected={k === on} tabIndex={k === on ? 0 : -1} data-pt={k} onClick={() => open(k)}>{half(k)}</button>
        ))}
      </div>
      <div className="sw-row sw-ink" aria-hidden="true">{TAB_KEYS.map((k) => <div key={k}>{half(k)}</div>)}</div>
    </div>
  );
}
