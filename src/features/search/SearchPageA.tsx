'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { SaveButton } from '@/features/cards/buttons';
import { FitText } from '@/features/cards/PhotoBox';
import { ListingCard } from '@/features/cards/ListingCard';
import { LensPanel, LensRow } from '@/features/cards/LensRow';
import { Photo } from '@/features/shell/Photo';
import { usePortal } from '@/features/shell/portal';
import { ALL, REGIONS, SECTORS, SORTS } from '@/lib/domain';
import { kind, place, tenureOf } from '@/lib/format';
import { cap, inRegion, opportunities } from '@/lib/mandate';
import { convert, incomeOf, money, priceOf, priceYield, sqm, yieldNum, yieldOf } from '@/lib/money';
import { chips, cleanFilters, filtersToQuery, fit, readFilters, search } from '@/lib/search';
import { understand } from '@/lib/understand';
import type { Filters, Property } from '@/lib/types';
import { Dropdown, type Choice } from './Dropdown';
import { ResultsMap, markPin, type AreaState } from './ResultsMap';
import { MI, filterCount, moreCount } from './more';
import { MoreFilters } from './MoreFilters';
import { Typeahead } from './Typeahead';
import { useKeywordSearch } from './useKeywordSearch';
import { useSearchContext, useSearchResults } from './useSearch';

const PER = 20;

const NOUN: Record<string, string> = {
  industrial_logistics_dc: 'industrial', retail: 'retail', offices: 'office', hotels: 'hotel', mixed_use: 'mixed-use', other: 'specialist',
};

const IC = {
  split: <><rect x="2" y="3.5" width="16" height="13" /><path d="M8 3.5v13M10.8 7h4.4M10.8 10h4.4M10.8 13h4.4" /></>,
  cards: <><rect x="2.5" y="2.5" width="6.2" height="6.2" /><rect x="11.3" y="2.5" width="6.2" height="6.2" /><rect x="2.5" y="11.3" width="6.2" height="6.2" /><rect x="11.3" y="11.3" width="6.2" height="6.2" /></>,
  table: <><rect x="2" y="3.5" width="16" height="13" /><path d="M2 8h16M2 12h16M8 8v8.5" /></>,
  pin: <><path d="M10 18s5.6-5.2 5.6-9.4A5.6 5.6 0 0 0 4.4 8.6C4.4 12.8 10 18 10 18Z" /><circle cx="10" cy="8.6" r="2" /></>,
};

type View = 'split' | 'cards' | 'table' | 'map';

export function Seg<K extends string>({ name, items, value, onPick }: { name: string; items: ReadonlyArray<readonly [K, string, (keyof typeof IC)?]>; value: string; onPick: (k: K) => void }) {
  return (
    <div className="seg" role="group" aria-label={name}>
      {items.map(([k, t, ic]) => (
        <button key={k} type="button" aria-label={t} aria-pressed={value === k} onClick={() => onPick(k)}>
          {ic && <svg viewBox="0 0 20 20" aria-hidden="true">{IC[ic]}</svg>}
          <span>{t}</span>
        </button>
      ))}
    </div>
  );
}

const BASIS = [['quoted', 'As quoted'], ['net', 'After buying costs']] as const;

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 20 20" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />;

const Arrow = ({ back = false }: { back?: boolean }) => (
  <svg viewBox="0 0 14 10" aria-hidden="true"><path d={back ? 'M14 5H2M6 1 2 5l4 4' : 'M0 5h12M8 1l4 4-4 4'} /></svg>
);

const pageOf = (f: Filters, n: number) => {
  const pages = Math.max(1, Math.ceil(n / PER));
  const cur = Math.min(Math.max(1, Math.floor(Number(f.pg) || 1)), pages);
  return { pages, cur, from: (cur - 1) * PER, to: Math.min(n, cur * PER) };
};

function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const q = matchMedia('(max-width: 75rem)');
    const set = () => setNarrow(q.matches);
    set();
    q.addEventListener('change', set);
    return () => q.removeEventListener('change', set);
  }, []);
  return narrow;
}

/** The wide-screen default when the address names no view; the real width is read after mount. */
function useWideDefault(): View {
  const [view, setView] = useState<View>('split');
  useEffect(() => {
    const q = matchMedia('(min-width: 75.01rem)');
    const set = () => setView(q.matches ? 'split' : 'cards');
    set();
    q.addEventListener('change', set);
    return () => q.removeEventListener('change', set);
  }, []);
  return view;
}

function useLensWide(): boolean {
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const q = matchMedia('(min-width: 75.01rem)');
    const set = () => setWide(q.matches);
    set();
    q.addEventListener('change', set);
    return () => q.removeEventListener('change', set);
  }, []);
  return wide;
}

/** Investments: filters, a summary line, and the results as split, cards, table or map. */
export function SearchPageA() {
  const router = useRouter();
  const params = useSearchParams();
  const { design, settings, setSetting, toast } = usePortal();
  const ctx = useSearchContext();
  const goKeyword = useKeywordSearch(true);
  const f = readFilters(params.toString());
  const res = useSearchResults(f);
  const fallbackView = useWideDefault();
  const narrow = useNarrow();
  const view = (f.view as View) || fallbackView;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  // "12 investments in this map area" replaces the count while the map frame narrows the list.
  const [areaText, setAreaText] = useState<string | null>(null);
  const root = `${design.root}/search`;

  // The asset page's Back link returns to exactly this list, filters included.
  const query = params.toString();
  useEffect(() => { sessionStorage.setItem('kfm:lastSearch', `${root}${query ? '?' + query : ''}`); }, [root, query]);

  const go =(next: Filters, drop: string[] = []) => {
    const n = { ...next } as Record<string, unknown>;
    drop.forEach((k) => delete n[k]);
    router.replace(`${root}${filtersToQuery(n as Filters)}`, { scroll: false });
  };
  const setF = (patch: Partial<Filters>, drop: string[] = []) => go({ ...f, ...patch }, drop);
  const DROPS: Record<string, string[]> = { region: ['country', 'city', 'q'], sector: ['sub', 'q'], country: ['city', 'q'], sort: [] };
  const pick = (key: 'sector' | 'region' | 'country' | 'sort') => (v: string) => setF({ [key]: v }, DROPS[key]);

  /** How many results a choice in one of the three facet dropdowns would give, given every other filter. */
  const facet = (key: 'sector' | 'region' | 'country') => (v: string) =>
    search({ ...f, ...(key === 'region' ? { country: '', city: '' } : key === 'country' ? { city: '' } : { sub: '' }), [key]: v }, ctx).hits.length;

  const countries: Choice[] = [
    ['', 'Any country'],
    ...[...new Set(ALL.filter((p) => !f.region || p.region === f.region).map((p) => p.country))].sort().map((c) => [c, c] as const),
  ];

  const total = res.hits.length;
  const pg = pageOf(f, total);
  const shown = res.hits.slice(pg.from, pg.to);
  const clean = cleanFilters(f);
  const nFilters = filterCount(clean);
  const nMore = moreCount(f);
  const reading = f.q ? <Reading f={f} res={res} /> : null;

  const basis = (
    <Seg name="Yield basis" items={BASIS} value={settings.basis} onPick={(k) => setSetting('basis', k)} />
  );

  const on = nMore + (f.country ? 1 : 0) + (f.minY ? 1 : 0);

  const keyword = (
    <Typeahead
      small
      initial={f.text ?? ''}
      onSubmitText={goKeyword}
      after={
        <button type="button" className="ta-flt" aria-expanded={filtersOpen} aria-label={`Filters${on ? `, ${on} on` : ''}`} onClick={() => setFiltersOpen((o) => !o)}>
          <Icon d='<path d="M3 5h9M15 5h2M3 10h2M8 10h9M3 15h11M17 15h0"/><circle cx="13" cy="5" r="2"/><circle cx="6" cy="10" r="2"/><circle cx="15" cy="15" r="2"/>' />
          {on > 0 && <b>{on}</b>}
        </button>
      }
    />
  );

  // Design B names the asset class and region in its heading, so its bar asks for country and a minimum yield instead.
  const yields: Choice[] = [['', 'Any yield'], ...[...new Set([5, 5.5, 6, 6.5, 7, 7.5, 8, 9, ...(f.minY ? [f.minY] : [])])].sort((x, y) => x - y).map((n) => [String(n), n + '%'] as const)];
  const country = (
    <Field icon={design.key === 'b' ? MI.country : MI.flag} label="Country">
      <Dropdown name="Country" value={f.country ?? ''} choices={countries} onChange={pick('country')} count={facet('country')} />
    </Field>
  );
  const bar = (
    <section className="bar">
      <button type="button" className="btn ghost fbtn" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((o) => !o)}>Filters</button>
      <div className={`filters${filtersOpen ? ' open' : ''}`}>
        {design.key === 'b' ? (
          <>
            {country}
            <Field icon={MI.yield} label="Yield from">
              <Dropdown name="Yield from" value={String(f.minY ?? '')} choices={yields} onChange={(v) => (v ? setF({ minY: Number(v) }) : setF({}, ['minY']))} />
            </Field>
          </>
        ) : (
          <>
            <Field icon={MI.sector} label="Asset">
              <Dropdown name="Asset" value={f.sector ?? ''} choices={[['', 'All assets'], ...SECTORS.map(([k, n]) => [k, n] as const)]} onChange={pick('sector')} count={facet('sector')} />
            </Field>
            <Field icon={MI.country} label="Region">
              <Dropdown name="Region" value={f.region ?? ''} choices={[['', 'All regions'], ...REGIONS.map(([k, n]) => [k, n] as const)]} onChange={pick('region')} count={facet('region')} />
            </Field>
            {country}
          </>
        )}
        <Field icon={MI.sort} label="Sort by">
          <Dropdown name="Sort by" value={f.sort || 'fit'} choices={SORTS} onChange={pick('sort')} />
        </Field>
        <div className="field basisf">
          <span><Icon d={MI.yield} />Yield basis</span>
          {basis}
        </div>
        <div className="field more">
          <span className="sr">More filters</span>
          <button type="button" className="btn ghost morebtn" aria-haspopup="dialog" onClick={() => setMoreOpen(true)}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h9M15 5h2M3 10h2M8 10h9M3 15h11M17 15h0" /><circle cx="13" cy="5" r="2" /><circle cx="6" cy="10" r="2" /><circle cx="15" cy="15" r="2" /></svg>
            More filters{nMore ? <> <b>{nMore}</b></> : null}
          </button>
        </div>
      </div>
    </section>
  );

  return (
    <main id="main">
      <div className="wrap">
        {design.key === 'b' ? (
          <>
            <section className="where">
              <h1>
                <span className="sr">Investments: </span>
                <Dropdown big name="Asset class" value={f.sector ?? ''} choices={[['', 'All assets'], ...SECTORS.map(([k, n]) => [k, n] as const)]} onChange={pick('sector')} count={facet('sector')} />{' '}
                <span>in <Dropdown big name="Region" value={f.region ?? ''} choices={[['', 'all regions'], ...REGIONS.map(([k, n]) => [k, n] as const)]} onChange={pick('region')} count={facet('region')} /></span>
              </h1>
              {keyword}
            </section>
            {reading}
            {bar}
          </>
        ) : (
          <>
            <div className="invbar">
              <section className="where">
                <h1 className="sr">Investments</h1>
                {keyword}
              </section>
              {bar}
            </div>
            {reading}
          </>
        )}
        <section className="sum">
          <p><b>{areaText ?? opportunities(total)}</b></p>
          {!f.q && (
            <p className="chips">
              {chips(f).map((c) => (
                <button key={c.keys} className="chip" aria-label={`Remove ${c.text}`} onClick={() => setF({}, [...c.keys.split(' '), 'q'])}>
                  {c.text}
                  <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 1l8 8M9 1l-8 8" /></svg>
                </button>
              ))}
            </p>
          )}
          {nFilters > 0 && (
            <button
              type="button"
              className="link reset"
              onClick={() => { go(f.view ? { view: f.view } : {}); toast('All filters cleared'); }}
            >
              Reset all filters
            </button>
          )}
          <div className="opt">
            {basis}
            <Seg<View>
              name="View results as"
              items={[...(narrow ? [['cards', 'Cards', 'cards'], ['split', 'Split', 'split']] : [['split', 'Split', 'split'], ['cards', 'Cards', 'cards']]), ['table', 'Table', 'table'], ['map', 'Map', 'pin']] as [View, string, 'split' | 'cards' | 'table' | 'pin'][]}
              value={view}
              onPick={(k) => setF({ view: k })}
            />
          </div>
        </section>
        <Results f={f} view={view} hits={res.hits} shown={shown} root={root} onCount={setAreaText} />
        {view === 'cards' && <Pager f={f} n={total} root={root} />}
        <Near f={f} res={res} root={design.root} />
      </div>
      {moreOpen && <MoreFilters f={f} onApply={(patch) => setF(patch, ['n'])} onClose={() => setMoreOpen(false)} />}
    </main>
  );
}

function Field({ icon, label, children }: { icon: string; label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span><Icon d={icon} />{label}</span>
      {children}
    </label>
  );
}

function Results({ f, view, hits, shown, root, onCount }: { f: Filters; view: View; hits: Property[]; shown: Property[]; root: string; onCount: (t: string | null) => void }) {
  if (!hits.length) return <Empty f={f} />;
  if (view === 'table') return <Rows list={hits} />;
  if (view === 'cards') return <div className="cards crows">{shown.map((p) => <ListingCard key={p.slug} p={p} row />)}</div>;
  if (view === 'map') {
    return (
      <div className="mapcol" style={{ position: 'relative', height: '70vh' }}>
        <ResultsMap list={hits} withList={false} onArea={(a) => onCount(a.narrowed ? opportunities(a.show.length) + ' in this map area' : null)} />
      </div>
    );
  }
  return <SplitView f={f} hits={hits} root={root} onCount={onCount} />;
}

/** The list beside the map. The list follows the map frame when the investor asks it to. */
function SplitView({ f, hits, root, onCount }: { f: Filters; hits: Property[]; root: string; onCount: (t: string | null) => void }) {
  const [area, setArea] = useState<AreaState>({ show: hits, narrowed: false });
  const [pg, setPg] = useState(Math.max(1, Number(f.pg) || 1));
  const { design } = usePortal();
  const lensWide = useLensWide();
  const lens = design.key === 'a' && lensWide;
  const [picked, setPicked] = useState<string | null>(null);
  const key = area.show.map((p) => p.slug).join();
  const lastKey = useRef<string | null>(null);
  const closing = useRef<Animation | null>(null);
  const pickedP = lens && picked ? hits.find((h) => h.slug === picked) : undefined;
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** Opens an investment over the map, first bringing the map to the top of the screen so the panel is whole. */
  const open = (slug: string) => {
    closing.current?.cancel();
    closing.current = null;
    setPicked(slug);
    const col = document.querySelector<HTMLElement>('.split .mapcol');
    if (!col || matchMedia('(max-width: 75rem)').matches) return;
    const top = col.getBoundingClientRect().top - (parseFloat(getComputedStyle(col).top) || 0);
    if (top > 8) scrollBy({ top, behavior: calm() ? 'auto' : 'smooth' });
  };
  const close = () => {
    const was = picked;
    const el = document.querySelector<HTMLElement>('.lp');
    const done = () => {
      setPicked(null);
      document.querySelector<HTMLElement>(`.split .card[data-s="${was}"] .kc-open`)?.focus({ preventScroll: true });
    };
    if (!el || calm()) { done(); return; }
    const a = el.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 100% 0 0)' }], { duration: 320, easing: 'cubic-bezier(.5, 0, .75, 0)', fill: 'forwards' });
    closing.current = a;
    a.onfinish = () => {
      if (closing.current !== a) return;
      closing.current = null;
      done();
      setTimeout(() => a.cancel(), 80);
    };
  };

  // The panel slides in when something is chosen, and Escape closes it.
  useEffect(() => {
    if (!pickedP) return;
    const el = document.querySelector<HTMLElement>('.lp');
    if (el && !calm()) el.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 520, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    document.querySelector<HTMLElement>('[data-lensclose]')?.focus({ preventScroll: true });
  }, [pickedP?.slug]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!pickedP) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) close(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  // A different set in the list starts again at its first page.
  useEffect(() => {
    if (lastKey.current !== null && lastKey.current !== key) setPg(1);
    lastKey.current = key;
  }, [key]);

  useEffect(() => {
    onCount(area.narrowed ? opportunities(area.show.length) + ' in this map area' : null);
    return () => onCount(null);
  }, [area, onCount]);

  // Pointing at a card lights its label on the map.
  useEffect(() => {
    let last: string | undefined;
    const over = (e: MouseEvent) => {
      const s = (e.target as Element).closest<HTMLElement>('.split .card')?.dataset.s;
      if (s === last) return;
      last = s;
      markPin(s);
    };
    document.addEventListener('mouseover', over);
    return () => document.removeEventListener('mouseover', over);
  }, []);

  const p = pageOf({ pg }, area.show.length);
  const shown = area.show.slice(p.from, p.to);
  return (
    <div className="split">
      <div className="lcol">
        <div className="cards">
          {shown.length ? shown.map((c) => (lens ? <LensRow key={c.slug} p={c} selected={picked === c.slug} onOpen={open} /> : <ListingCard key={c.slug} p={c} row />)) : (
            <div className="nores" role="status">
              <h3>No investments in this map area</h3>
              <p>Move or zoom the map to look somewhere else. {hits.length} {hits.length === 1 ? 'investment matches' : 'investments match'} your search elsewhere.</p>
              <button className="btn ghost" onClick={() => window.dispatchEvent(new CustomEvent('kf:mapfit'))}>Show all {hits.length}</button>
            </div>
          )}
        </div>
        <Pager f={{ ...f, pg: p.cur }} n={area.show.length} root={root} onPage={(i) => { setPg(i); document.querySelector('.sum')?.scrollIntoView({ block: 'start' }); }} />
      </div>
      <div className="mapcol">
        <ResultsMap list={hits} withList onArea={setArea} picked={pickedP?.slug ?? null} onPick={lens ? open : undefined} />
        {lens && <aside className={`lp${pickedP ? ' on' : ''}`} aria-label="Investment details">{pickedP && <LensPanel key={pickedP.slug} p={pickedP} onClose={close} />}</aside>}
      </div>
    </div>
  );
}

function Empty({ f }: { f: Filters }) {
  return (
    <div className="empty">
      <h2>Nothing matches today</h2>
      <p>Remove a filter, or send this search to Knight Frank as a standing requirement. An advisor will contact you when something suitable comes up.</p>
      <p className="chips">{chips(f).map((c) => <span key={c.keys} className="chip">{c.text}</span>)}</p>
      <button className="btn" onClick={() => window.dispatchEvent(new CustomEvent('kf:dialog', { detail: { name: 'requirement' } }))}>Register this requirement</button>
    </div>
  );
}

function Pager({ f, n, root, onPage }: { f: Filters; n: number; root: string; onPage?: (i: number) => void }) {
  const { pages, cur, from, to } = pageOf(f, n);
  if (pages < 2) return null;
  const base = `${root}${filtersToQuery(f)}`;
  const href = (i: number) => (i > 1 ? `${base}${base.includes('?') ? '&' : '?'}pg=${i}` : base);
  const nums = pages <= 7
    ? Array.from({ length: pages }, (_, i) => i + 1)
    : [...new Set([1, pages, cur - 1, cur, cur + 1].filter((i) => i >= 1 && i <= pages))].sort((a, b) => a - b);
  // Beside the map the pages are just a slice of what the map frame holds, so no address changes.
  const PageLink = ({ i, ...rest }: { i: number } & Omit<React.ComponentProps<typeof Link>, 'href'>) =>
    onPage ? <a href={href(i)} onClick={(e) => { e.preventDefault(); onPage(i); }} {...(rest as object)} /> : <Link href={href(i)} {...rest} />;
  return (
    <nav className="pager" aria-label="Pages of results">
      <p className="pg-of">Showing <b>{from + 1}–{to}</b> of {n}</p>
      <ul>
        {cur > 1 && <li className="pv"><PageLink i={cur - 1} rel="prev" aria-label="Previous page"><Arrow back /><span>Previous</span></PageLink></li>}
        {nums.map((i, k) => (
          <Fragment key={i}>
            {k > 0 && i - nums[k - 1] > 1 && <li className="gap" aria-hidden="true">…</li>}
            <li><PageLink i={i} aria-current={i === cur ? 'page' : undefined} aria-label={`Page ${i}${i === cur ? ', current page' : ''}`}>{i}</PageLink></li>
          </Fragment>
        ))}
        {cur < pages && <li className="nx"><PageLink i={cur + 1} rel="next" aria-label="Next page"><span>Next</span><Arrow /></PageLink></li>}
      </ul>
    </nav>
  );
}

function answerOf(f: Filters, hits: Property[], settings: ReturnType<typeof usePortal>['settings']): string {
  const n = hits.length;
  const top = hits.filter((p) => yieldNum(p, settings) != null).sort((a, b) => (yieldNum(b, settings) ?? 0) - (yieldNum(a, settings) ?? 0))[0];
  if (!n) return `Nothing in ${inRegion(f)} matches today.`;
  return `${opportunities(n, f.sub || NOUN[f.sector ?? ''])} in ${inRegion(f)}.${top && n > 1 ? ` ${top.name} has the highest yield, at ${yieldOf(top, settings)}.` : ''}`;
}

/** What the typed question was understood to mean, so nothing the parser guessed is silent. */
function Reading({ f, res }: { f: Filters; res: ReturnType<typeof search> }) {
  const { settings } = usePortal();
  const u = understand(f.q ?? '');
  const cs = chips(f);
  return (
    <section className="reading">
      <p className="say" aria-live="polite">{answerOf(f, res.hits, settings)}</p>
      <dl>
        <div>
          <dt>Searched for</dt>
          <dd className="chips">
            {cs.length ? cs.map((c) => (
              <ChipButton key={c.keys} keys={c.keys} text={c.text} />
            )) : 'Everything'}
          </dd>
        </div>
        {u.assumed.length > 0 && <div><dt>Assumed</dt><dd>{u.assumed.join('. ')}</dd></div>}
        {u.skipped.length > 0 && <div><dt>Could not apply</dt><dd>We do not hold {u.skipped.join(' or ')}</dd></div>}
        {res.unknown > 0 && <div><dt>Left out</dt><dd>{res.unknown} with undisclosed figures</dd></div>}
      </dl>
    </section>
  );
}

function ChipButton({ keys, text }: { keys: string; text: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const { design } = usePortal();
  return (
    <button
      className="chip"
      aria-label={`Remove ${text}`}
      onClick={() => {
        const next = { ...readFilters(params.toString()) } as Record<string, unknown>;
        [...keys.split(' '), 'q'].forEach((k) => delete next[k]);
        router.replace(`${design.root}/search${filtersToQuery(next as Filters)}`, { scroll: false });
      }}
    >
      {text}
      <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 1l8 8M9 1l-8 8" /></svg>
    </button>
  );
}

function Tags({ p }: { p: Property }) {
  return (
    <>
      {p.confidential && <i className="tag">Confidential</i>}
      {p.status === 'under_offer' && <i className="tag">Under offer</i>}
    </>
  );
}

function Rows({ list }: { list: Property[] }) {
  const { design, settings, mandate } = usePortal();
  return (
    <>
      <div className="scroll" tabIndex={0} role="region" aria-label="Investments table">
        <table className="tbl">
          <thead>
            <tr>
              <th scope="col">Investment</th>
              <th scope="col" className="n">Price</th>
              <th scope="col" className="n">Yield</th>
              <th scope="col" className="n">Net income</th>
              <th scope="col" className="n">Size</th>
              <th scope="col">Tenure</th>
              <th scope="col">Your mandate</th>
              <td><span className="sr">Shortlist</span></td>
            </tr>
          </thead>
          <tbody>
            {list.map((p) => {
              const miss = fit(p, mandate).miss.length > 0;
              return (
                <tr key={p.slug}>
                  <th scope="row">
                    <Link className="cell" href={`${design.root}/asset/${p.slug}`} data-hero>
                      <Photo id={p.photos[0]} />
                      <span><b>{p.name}</b><small>{kind(p)}, {place(p)}</small><Tags p={p} /></span>
                    </Link>
                  </th>
                  <td className="n">{priceOf(p, settings)}</td>
                  <td className="n y">{yieldOf(p, settings)}</td>
                  <td className="n">{incomeOf(p, settings)}</td>
                  <td className="n">{sqm(p.size_sqm, settings)}</td>
                  <td>{tenureOf(p)}</td>
                  <td className={miss ? 'flag' : ''}><FitText p={p} /></td>
                  <td><SaveButton p={p} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** What a slightly looser search would add: a little under the minimum yield or a little over the top price. */
function Near({ f, res, root }: { f: Filters; res: ReturnType<typeof search>; root: string }) {
  const ctx = useSearchContext();
  const { settings } = usePortal();
  if (!res.hits.length || res.hits.length > 8 || f.n || !(f.minY || f.maxP)) return null;
  const loose: Filters = { ...f };
  if (f.minY) loose.minY = f.minY - 0.5;
  if (f.maxP) loose.maxP = f.maxP * 1.15;
  const extra = search(loose, ctx).hits.filter((p) => !res.hits.includes(p)).slice(0, 3);
  if (!extra.length) return null;
  const cur = f.pcur || 'USD';
  const why = (p: Property) => {
    const out: string[] = [];
    const v = convert(p.asking_price ?? 0, p.currency, cur);
    if (f.maxP && v > f.maxP * 1e6) out.push(`${money(v - f.maxP * 1e6, cur)} over your maximum`);
    const y = yieldNum(p, settings);
    if (f.minY && y != null && y < f.minY) out.push(`yield ${(f.minY - y).toFixed(1)} points short`);
    return cap(out.join(', '));
  };
  return (
    <section className="near">
      <h2>Just outside this search</h2>
      <ul>
        {extra.map((p) => (
          <li key={p.slug}>
            <Link href={`${root}/asset/${p.slug}`}>{p.name}</Link>
            <span>{place(p)}</span>
            <span>{priceYield(p, settings)}</span>
            <span>{why(p)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
