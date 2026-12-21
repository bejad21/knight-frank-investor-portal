'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { ListingCard } from '@/features/cards/ListingCard';
import { usePortal } from '@/features/shell/portal';
import { ALL, bySlug, labelOf, REGIONS, SECTORS } from '@/lib/domain';
import { mandateText, opportunities, SECTOR_SHORT } from '@/lib/mandate';
import { money } from '@/lib/money';
import { fit } from '@/lib/search';
import { Activity } from './Activity';
import { Compare } from './Compare';
import { useImBoost } from './Ims';
import { comparePdf } from './comparePdf';

type Tab = 'saved' | 'compare' | 'mand' | 'act';

function Tog({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" className="tog" aria-pressed={on} onClick={onClick}>{children}</button>;
}

function MandateTab() {
  const { mandate: M, setMandate, logAct, toast } = usePortal();
  const usd = (p: (typeof ALL)[number]) => fit(p, M).usd;
  const steps: [string, number][] = ([
    ['In your regions', (p) => M.regions.includes(p.region)],
    ['In your asset classes', (p) => M.sectors.includes(p.asset_class)],
    [`Priced ${money(M.min, 'USD')} to ${money(M.max, 'USD')}`, (p) => usd(p) != null && usd(p)! >= M.min && usd(p)! <= M.max],
    [`Yield ${M.y}% or more`, (p) => p.yield_pct != null && p.yield_pct >= M.y],
    [M.tenure ? 'Freehold' : 'Any tenure', (p) => !M.tenure || p.tenure === M.tenure],
    ['All five at once', (p) => fit(p, M).miss.length === 0],
  ] as [string, (p: (typeof ALL)[number]) => boolean][]).map(([l, fn]) => [l, ALL.filter(fn).length]);
  const met = ALL.filter((p) => fit(p, M).miss.length === 0).length;
  const change = (next: typeof M, msg = 'Mandate updated') => { setMandate(next); logAct('Changed your mandate'); toast(msg); };
  const flip = (key: 'regions' | 'sectors', v: string) =>
    change({ ...M, [key]: (M[key] as string[]).includes(v) ? (M[key] as string[]).filter((x) => x !== v) : [...M[key], v] } as typeof M, 'Mandate updated. Every "Meets … of 5" line has changed');
  const num = (key: 'min' | 'max' | 'y', el: HTMLInputElement) => {
    const v = Number(el.value);
    if (Number.isNaN(v) || v < 0) return;
    const stored = key === 'y' ? v : v * 1e6;
    if (stored === M[key]) return;
    change({ ...M, [key]: stored });
  };
  const field = (key: 'min' | 'max' | 'y', label: string, step: number) => {
    const shown = key === 'y' ? M.y : M[key] / 1e6;
    return (
      <label className="field"><span>{label}</span>
        <input key={shown} type="number" min="0" step={step} data-mnum={key} defaultValue={shown} onBlur={(e) => num(key, e.currentTarget)} onKeyDown={(e) => { if (e.key === 'Enter') num(key, e.currentTarget); }} />
      </label>
    );
  };
  return (
    <section className="mand" id="mand" aria-labelledby="mh">
      <div className="mhd">
        <div><h2 id="mh">Investment mandate</h2><p className="note">{mandateText(M)}. Every “Meets N of 5” line, the map pins and your recommendations change as you adjust it.</p></div>
        <p className="mq"><b>{met}</b> of {ALL.length} investments qualify</p>
      </div>
      <div className="mgrid">
        <div className="mctl">
          <fieldset><legend>Regions</legend><div className="chipset">{REGIONS.map(([k, n]) => <Tog key={k} on={(M.regions as string[]).includes(k)} onClick={() => flip('regions', k)}>{n}</Tog>)}</div></fieldset>
          <fieldset><legend>Asset classes</legend><div className="chipset">{SECTORS.map(([k]) => <Tog key={k} on={(M.sectors as string[]).includes(k)} onClick={() => flip('sectors', k)}>{SECTOR_SHORT[k]}</Tog>)}</div></fieldset>
          <div className="trio">{field('min', 'Minimum price, $m', 5)}{field('max', 'Maximum price, $m', 5)}{field('y', 'Minimum yield, %', 0.25)}</div>
          <fieldset><legend>Tenure</legend><div className="chipset"><Tog on={!M.tenure} onClick={() => change({ ...M, tenure: '' })}>Any</Tog><Tog on={M.tenure === 'freehold'} onClick={() => change({ ...M, tenure: 'freehold' })}>Freehold only</Tog></div></fieldset>
        </div>
        <aside className="funnel" aria-labelledby="fnh">
          <h3 id="fnh">Live mandate funnel</h3>
          <p className="sub">How many of the {ALL.length} investments pass each point on its own, and how many pass all five.</p>
          <ul>{steps.map(([l, n], i) => <li key={l} className={i === steps.length - 1 ? 'all' : ''}><span className="fl">{l}</span><span className="ft" aria-hidden="true"><i style={{ width: `${(n / ALL.length) * 100}%` }} /></span><b>{n}</b></li>)}</ul>
        </aside>
      </div>
    </section>
  );
}

/** Shortlist: what you saved, the comparison, the mandate and your activity, as four tabs. */
export function ShortlistPage({ initialTab }: { initialTab?: Tab }) {
  const params = useSearchParams();
  const { saved, cmp, setCmp, mandate, design, toast, logAct, settings, profile } = usePortal();
  const boost = useImBoost();
  const root = design.root;
  const idsParam = params.get('ids');
  const tabParam = params.get('tab');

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

  const TABS: [Tab, string, number | null][] = [['saved', 'Saved', mine.length], ['compare', 'Compare', cmp.length], ['mand', 'Mandate', null], ['act', 'Activity', null]];
  const on: Tab = TABS.some(([k]) => k === tabParam) ? (tabParam as Tab) : idsParam !== null ? 'compare' : (initialTab ?? 'saved');
  const open = (k: Tab) => history.replaceState(null, '', `${location.pathname}?tab=${k}`);
  const urlIds = (ids: string[]) => history.replaceState(null, '', `${location.pathname}?tab=compare${ids.length ? '&ids=' + ids.join(',') : ''}`);

  return (
    <main id="main" className="wrap sl">
      <div className="phead">
        <div>
          <h1>Shortlist</h1>
          <p>{mine.length ? `${opportunities(mine.length)} saved.` : 'Nothing saved yet.'} Compare up to four side by side, and set the mandate that decides how many of your five criteria each investment meets.</p>
        </div>
        <div className="pact">
          {mine.length > 1 && <button className="btn" data-cmpsaved onClick={() => { setCmp(saved.slice(0, 4)); open('compare'); }}>Compare {Math.min(4, mine.length)}{mine.length > 4 ? ' of ' + mine.length : ''}</button>}
          <button className="btn ghost" data-dialog="enquire" onClick={() => window.dispatchEvent(new CustomEvent('kf:dialog', { detail: { name: 'enquire' } }))}>Send to Knight Frank</button>
        </div>
      </div>
      <TabStrip tabs={TABS} on={on} />
      <div className="slp" role="tabpanel" id="pp-saved" aria-labelledby="pt-saved" hidden={on !== 'saved'}>
        <section className="saved" aria-labelledby="sh">
          <h2 id="sh">Your shortlist</h2>
          {mine.length ? <div className="cards">{mine.map((p) => <ListingCard key={p.slug} p={p} row />)}</div> : (
            <div className="empty"><h2>Your shortlist is empty</h2><p>Use the bookmark on any investment to keep it here.</p><p><Link className="btn" href={`${root}/search`}>Browse investments</Link></p></div>
          )}
        </section>
        <section className="recs" aria-labelledby="rh"><h2 id="rh">Recommended for your mandate</h2><div className="cards">{recs.map((p) => <ListingCard key={p.slug} p={p} row />)}</div></section>
      </div>
      <div className="slp" role="tabpanel" id="pp-compare" aria-labelledby="pt-compare" hidden={on !== 'compare'}>
        <Compare ids={idsParam ? idsParam.split(',').filter(Boolean) : []} onUrl={urlIds} onPdf={(list, lead) => { toast('Preparing your PDF'); comparePdf(list, lead, { s: settings, m: mandate, who: `${profile.contact}, ${profile.org}` }).then(() => { logAct(`Downloaded a comparison of ${list.length}`); toast('Downloaded. Check your downloads folder'); }); }} />
      </div>
      <div className="slp" role="tabpanel" id="pp-mand" aria-labelledby="pt-mand" hidden={on !== 'mand'}><MandateTab /></div>
      <div className="slp" role="tabpanel" id="pp-act" aria-labelledby="pt-act" hidden={on !== 'act'}><Activity /></div>
    </main>
  );
}

function TabStrip({ tabs, on }: { tabs: [Tab, string, number | null][]; on: Tab }) {
  return (
    <div className="tablist sltabs" role="tablist" aria-label="Shortlist">
      {tabs.map(([k, t, n]) => (
        <button key={k} role="tab" id={`pt-${k}`} aria-controls={`pp-${k}`} aria-selected={k === on} tabIndex={k === on ? 0 : -1} data-pt={k}
          onClick={() => { history.replaceState(null, '', `${location.pathname}?tab=${k}`); }}>
          {t}{n != null && <> <b>{n}</b></>}
        </button>
      ))}
    </div>
  );
}
