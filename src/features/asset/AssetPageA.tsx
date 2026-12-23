'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { CompareButton, SaveButton } from '@/features/cards/buttons';
import { ListingCard } from '@/features/cards/ListingCard';
import { Tags } from '@/features/cards/Tags';
import { usePortal } from '@/features/shell/portal';
import { ADVISORS, labelOf, SECTORS } from '@/lib/domain';
import { place, tenureOf } from '@/lib/format';
import { inRegion } from '@/lib/mandate';
import { incomeOf, priceOf, yieldOf } from '@/lib/money';
import { similar } from '@/lib/similar';
import type { Property } from '@/lib/types';
import { MoreTabs, TABS, useFacts, type TabKey } from './AssetTabs';
import { MandateFit } from './MandateFit';
import { Peers } from './Peers';
import { useRoomFiles, useRoomAccess } from './DataRoom';
import { imWhenShort } from './files';
import { Gallery } from './Gallery';
import { Place } from './Place';
import { Sic } from './Sic';

const GLANCE: ReadonlyArray<readonly [string, string, string]> = [
  ['Asset class', 'asset', 'building'], ['Type', 'Type', 'building'], ['Size', 'Size', 'ruler'], ['Tenure', 'Tenure', 'key'],
  ['Strategy', 'Strategy', 'target'], ['Occupancy', 'Occupancy', 'users'], ['Average unexpired lease term', 'Average unexpired lease term', 'hourglass'], ['Offers due', 'Offers due', 'cal'],
];

const BACK = <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16.5 10h-13M8.5 4.5 3 10l5.5 5.5" /></svg>;
const IM_DL = <svg viewBox="0 0 20 20" aria-hidden="true" className="ico"><path d="M10 3v10M6 9.5l4 4 4-4M4 16.5h12" /></svg>;
const IM_TICK = <svg viewBox="0 0 16 16" aria-hidden="true" className="ico"><path d="m3 8.5 3.2 3.2L13 5" /></svg>;

/** Where the viewer was in the search results, kept for the Back link. */
export const LAST_SEARCH_KEY = 'kfm:lastSearch';

function Glance({ p }: { p: Property }) {
  const facts = Object.fromEntries(useFacts(p));
  return (
    <section className="glance" aria-labelledby="gh">
      <h2 id="gh">Overview</h2>
      <dl>
        {GLANCE.map(([k, f, ic], i) => (
          <div key={k} className={i === 0 ? 'lead' : undefined}>
            <Sic k={i === 0 ? p.asset_class : ic} />
            <dt>{k}</dt>
            <dd>{facts[f === 'asset' ? 'Asset class' : f]}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** The memorandum button: a download once the room is open, otherwise a route to the NDA in the data room. */
function ImBlock({ p, onRoom }: { p: Property; onRoom: () => void }) {
  const access = useRoomAccess(p);
  const { ims, ndas } = usePortal();
  const { get } = useRoomFiles(p);
  const e = ims[p.slug];
  let inner;
  if (access) {
    inner = (
      <>
        <button className="btn imbtn" data-dl="5.1" data-slug={p.slug} onClick={() => get('5.1')}>
          {IM_DL}<span>{e ? 'Download the IM again' : 'Download the IM'}</span><small>PDF</small>
        </button>
        {e && <p className="imdone" role="status">{IM_TICK}<span>IM downloaded {imWhenShort(e.last)}{e.n > 1 ? `, ${e.n} times` : ''}. Your name is printed on every page.</span></p>}
      </>
    );
  } else if (ndas[p.slug]) {
    inner = <p className="asked">Access requested. Your advisor will reply here.</p>;
  } else {
    inner = <button className="btn" data-gotab="room" onClick={onRoom}>{p.confidential ? 'Sign NDA for full details' : 'Open the data room'}</button>;
  }
  return <div className="imblock" data-imb={p.slug}>{inner}</div>;
}

export function AssetPageA({ p }: { p: Property }) {
  const { design, settings, pushRecent, logAct, ndas } = usePortal();
  const [tab, setTab] = useState<TabKey>('facts');
  const [lb, setLb] = useState<number | null>(null);
  const [back, setBack] = useState(`${design.root}/search`);
  const tabs = useRef<HTMLDivElement>(null);

  // A visit is remembered once, so the recent list and the activity log do not fill up on every re-render.
  useEffect(() => {
    pushRecent(p.slug);
    logAct(`Viewed ${p.name}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.slug]);

  useEffect(() => {
    const last = sessionStorage.getItem(LAST_SEARCH_KEY);
    if (last) setBack(last);
    const t = new URLSearchParams(location.search).get('tab');
    if (TABS.some(([k]) => k === t)) setTab(t as TabKey);
  }, [p.slug]);

  const openTab = (k: TabKey, scroll = false) => {
    setTab(k);
    const q = new URLSearchParams(location.search);
    q.set('tab', k);
    history.replaceState(null, '', `${location.pathname}?${q}`);
    if (scroll) {
      const el = tabs.current;
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      // The panel is shown on the next paint, so scroll after it exists.
      setTimeout(() => el?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }), 30);
    }
  };

  const advisor = ADVISORS.find((a) => a.id === p.advisor_id)?.name ?? ADVISORS[0].name;
  const sector = labelOf(SECTORS, p.asset_class);
  const dialog = () => window.dispatchEvent(new CustomEvent('kf:dialog', { detail: { name: 'enquire', slug: p.slug } }));
  const roomLink = ndas[p.slug] ? 'Open' : p.confidential ? 'After NDA' : 'Summary open';

  return (
    <main id="main" className="wrap asset">
      <div className="backrow">
        <Link className="back" href={back} data-back>{BACK}<span>Back to investments</span></Link>
        <p className="crumb"><Link className="link" href={`${design.root}/search?region=${p.region}&sector=${p.asset_class}`}>{sector} in {inRegion({ region: p.region, country: '', city: '' })}</Link></p>
      </div>
      <Place p={p} onOpenPhoto={setLb} />
      {lb !== null && <Gallery p={p} start={lb} onClose={() => setLb(null)} />}
      <div className="cols">
        <div className="body">
          <h1>{p.name}</h1>
          <p className="loc">{place(p)} <Tags p={p} /></p>
          <p className="intro">{p.summary}</p>
          <Glance p={p} />
          <div className="two sec">
            <section>
              <h2>Highlights</h2>
              <ul className="points hl">{p.highlights.map((h) => <li key={h}><Sic k="checkc" /><span>{h}</span></li>)}</ul>
            </section>
            {p.yield_pct ? (
              <section>
                <h2>Against its peers</h2>
                <Peers p={p} />
              </section>
            ) : null}
          </div>
          <div className="tabin" ref={tabs}><MoreTabs p={p} tab={tab} onTab={(k) => openTab(k)} /></div>
        </div>
        <aside className="side">
          <dl>
            <div className="big"><dt>Asking price</dt><dd>{priceOf(p, settings)}</dd></div>
            <div><dt>Yield, <span className="nobr">{settings.basis === 'net' ? 'after buying costs' : 'as quoted'}</span></dt><dd>{yieldOf(p, settings)}</dd></div>
            <div><dt>Net income</dt><dd>{incomeOf(p, settings)}</dd></div>
            <div><dt>Tenure</dt><dd>{tenureOf(p)}</dd></div>
          </dl>
          <MandateFit p={p} />
          <ImBlock p={p} onRoom={() => openTab('room', true)} />
          <button className="btn ghost" data-dialog="enquire" data-slug={p.slug} onClick={dialog}>Speak to Knight Frank</button>
          <div className="icons wide"><SaveButton p={p} text /><CompareButton p={p} text /></div>
          <p className="adv"><b>{advisor}</b>Your contact for this investment<span className="refno">Reference {p.ref}</span></p>
          <ul className="docs">
            <li><span>The area</span><button className="link" data-gotab="area" onClick={() => openTab('area', true)}>Population and transport</button></li>
            <li><span>Returns</span><button className="link" data-gotab="returns" onClick={() => openTab('returns', true)}>Model the IRR</button></li>
            <li><span>Data room</span><button className="link" data-gotab="room" onClick={() => openTab('room', true)}>{roomLink}</button></li>
          </ul>
        </aside>
      </div>
      <section className="also">
        <h2>Similar investments</h2>
        <div className="cards crows sim">{similar(p, design.key === 'c' ? 3 : 4).map((q) => <ListingCard key={q.slug} p={q} />)}</div>
      </section>
    </main>
  );
}


