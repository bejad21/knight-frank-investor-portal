'use client';

/** The staff desk's list of investments. Filters live in the address, so Back returns to the same view. */
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Dropdown, type Choice } from '@/features/search/Dropdown';
import { Seg } from '@/features/search/SearchPageA';
import { Photo } from '@/features/shell/Photo';
import { usePortal } from '@/features/shell/portal';
import { useScrollRow } from '@/features/shell/useScrollRow';
import { allListings, applyAdmin, interestOf, readAdmin, saveAdmin, statusOf, withLog, type AdminData, type AdminStatus, type Listing } from '@/lib/admin';
import { REGIONS, SECTORS, labelOf } from '@/lib/domain';
import { SECTOR_SHORT } from '@/lib/mandate';
import { money } from '@/lib/money';
import { fit } from '@/lib/search';
import { AdmIcon } from './AdmIcon';
import { snack } from './Snack';

const ST_LABEL: Record<AdminStatus, string> = { live: 'Live', draft: 'Draft', archived: 'Archived' };
const SORTS: Choice[] = [['new', 'Newest first'], ['name', 'Name, A to Z'], ['price_desc', 'Price, high to low'], ['price_asc', 'Price, low to high'], ['yield_desc', 'Yield, high to low'], ['views_desc', 'Most viewed']];
const TABS = [['all', 'All'], ['live', 'Live'], ['draft', 'Drafts'], ['conf', 'Confidential'], ['offer', 'Under offer'], ['archived', 'Archived']] as const;
const PER = 20;

const priceText = (p: Listing) => (p.asking_price ? money(p.asking_price, p.currency) : 'On application');
const sectorText = (p: Listing) => SECTOR_SHORT[p.asset_class] || labelOf(SECTORS, p.asset_class);

type Row = { p: Listing; st: AdminStatus };

export function StaffList() {
  const { design, ims, ndas, mandate, ready } = usePortal();
  const router = useRouter();
  const params = useSearchParams();
  const [adm, setAdm] = useState<AdminData>(readAdmin);
  const [sure, setSure] = useState('');
  const [text, setText] = useState(params.get('q') || '');
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const root = `${design.root}/admin`;

  // Another tab, or the form on the way here, may have changed the records.
  useEffect(() => { setAdm(readAdmin()); }, [ready]);
  useEffect(() => () => clearTimeout(typing.current), []);
  const tabRow = useScrollRow<HTMLElement>(params.get('s') || 'all');

  if (!ready) return <main id="main" className="adm" />;

  const s = params.get('s') || 'all';
  const q = (params.get('q') || '').trim().toLowerCase();
  const fr = params.get('r') || '';
  const fc = params.get('c') || '';
  const fa = params.get('a') || '';
  const so = params.get('o') || 'new';
  const view = params.get('v') === 'cards' ? 'cards' : 'table';

  const href = (over: Record<string, string> = {}) => {
    const next: Record<string, string> = { ...Object.fromEntries(params), ...over };
    if (!('pg' in over)) delete next.pg;
    const keep = Object.entries(next).filter(([k, v]) => v && !((k === 's' && v === 'all') || (k === 'o' && v === 'new') || (k === 'v' && v === 'table') || (k === 'pg' && v === '1')));
    return root + (keep.length ? '?' + keep.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&') : '');
  };
  const go = (over: Record<string, string>) => router.push(href(over), { scroll: false });

  const all: Row[] = allListings(adm).map((p) => ({ p, st: statusOf(adm, p) }));
  const n: Record<string, number> = { all: all.length, live: 0, draft: 0, archived: 0, conf: 0, offer: 0 };
  all.forEach(({ p, st }) => {
    n[st]++;
    if (st !== 'archived' && p.confidential) n.conf++;
    if (st === 'live' && p.status === 'under_offer') n.offer++;
  });
  const pass = ({ p, st }: Row) =>
    (s === 'all' || s === st || (s === 'conf' && st !== 'archived' && p.confidential) || (s === 'offer' && st === 'live' && p.status === 'under_offer'))
    && (!fr || p.region === fr) && (!fc || p.asset_class === fc) && (!fa || (fa === 'conf') === !!p.confidential)
    && (!q || `${p.name} ${p.ref} ${p.city} ${p.country} ${p.private_name || ''}`.toLowerCase().includes(q));

  const interest = (p: Listing) => interestOf(p, ims, ndas);
  const usd = (p: Listing) => fit(p, mandate).usd;
  const num = (v: number | null | undefined) => (v == null ? -Infinity : v);
  const order: Record<string, (a: Row, b: Row) => number> = {
    new: (a, b) => (b.p.listed_on + b.p.ref).localeCompare(a.p.listed_on + a.p.ref),
    name: (a, b) => a.p.name.localeCompare(b.p.name),
    price_desc: (a, b) => num(b.p.asking_price ? usd(b.p) : null) - num(a.p.asking_price ? usd(a.p) : null),
    price_asc: (a, b) => (a.p.asking_price ? usd(a.p) ?? Infinity : Infinity) - (b.p.asking_price ? usd(b.p) ?? Infinity : Infinity),
    yield_desc: (a, b) => num(b.p.yield_pct) - num(a.p.yield_pct),
    views_desc: (a, b) => interest(b.p).views - interest(a.p).views,
  };
  const rows = all.filter(pass).sort(order[so] || order.new);
  const filtered = !!(fr || fc || fa || q);
  const pages = Math.max(1, Math.ceil(rows.length / PER));
  const cur = Math.min(Math.max(1, parseInt(params.get('pg') || '', 10) || 1), pages);
  const from = (cur - 1) * PER;
  const slice = rows.slice(from, from + PER);

  const save = (next: AdminData) => {
    setAdm(next);
    saveAdmin(next);
    applyAdmin();
  };

  const setState = (slug: string, to: AdminStatus, verb: string) => {
    const p = allListings(adm).find((x) => x.slug === slug);
    if (!p) return;
    const prev = adm.state[slug];
    const next = withLog({ ...adm, state: { ...adm.state, [slug]: to } }, `${verb} ${p.name} (${p.ref})`);
    save(next);
    snack({
      text: `${verb} ${p.name}.`,
      undo: () => {
        const back = { ...next.state };
        if (prev) back[slug] = prev;
        else delete back[slug];
        save(withLog({ ...next, state: back }, `Undid: ${verb.toLowerCase()} ${p.name}`));
      },
    });
  };

  const toggleConf = (slug: string, from_: AdminData = adm) => {
    const p = allListings(from_).find((x) => x.slug === slug);
    if (!p) return;
    const conf = !p.confidential;
    const added = from_.added.some((a) => a.slug === slug);
    const next = withLog({
      ...from_,
      added: added ? from_.added.map((a) => (a.slug === slug ? { ...a, confidential: conf } : a)) : from_.added,
      edits: added ? from_.edits : { ...from_.edits, [slug]: { ...(from_.edits[slug] || {}), confidential: conf } },
    }, `${conf ? 'Made confidential' : 'Made open'}: ${p.name} (${p.ref})`);
    save(next);
    snack({
      text: conf ? `${p.name} is now confidential. Investors need an NDA for the exact location and the IM.` : `${p.name} is now open. No NDA needed.`,
      undo: () => toggleConf(slug, next),
    });
  };

  const remove = (slug: string) => {
    if (sure !== slug) {
      setSure(slug);
      setTimeout(() => setSure((x) => (x === slug ? '' : x)), 4000);
      return;
    }
    const p = adm.added.find((a) => a.slug === slug);
    const state = { ...adm.state };
    delete state[slug];
    const next: AdminData = { ...adm, added: adm.added.filter((a) => a.slug !== slug), state };
    save(p ? withLog(next, `Deleted draft ${p.name} (${p.ref})`) : next);
    snack({ text: 'Deleted.' });
  };

  const actions = ({ p, st }: Row) => (
    <div className="acts">
      <Link className="rb edit" href={`${root}/edit/${p.slug}`} data-tip="Edit this investment"><AdmIcon k="edit" /><span>Edit</span></Link>
      {st !== 'archived' && (
        <button className="rb ic" aria-pressed={!!p.confidential} data-tip={p.confidential ? 'Make open' : 'Make confidential'} onClick={() => toggleConf(p.slug)}>
          <AdmIcon k={p.confidential ? 'unlock' : 'lock'} /><span>{p.confidential ? 'Make open' : 'Make confidential'}</span>
        </button>
      )}
      {st === 'archived'
        ? <button className="rb ic" data-tip="Restore" onClick={() => setState(p.slug, 'live', 'Restored')}><AdmIcon k="restore" /><span>Restore</span></button>
        : <button className="rb ic" data-tip="Archive" onClick={() => setState(p.slug, 'archived', 'Archived')}><AdmIcon k="archive" /><span>Archive</span></button>}
      {adm.added.some((a) => a.slug === p.slug) && (
        <button className="rb ic danger" data-tip="Delete this draft" onClick={() => remove(p.slug)}><AdmIcon k="trash" /><span>{sure === p.slug ? 'Delete for good?' : 'Delete'}</span></button>
      )}
    </div>
  );

  const counts = (p: Listing) => {
    const i = interest(p);
    return ([['eye', i.views, 'views', 'Views'], ['doc', i.ims, 'IMs', 'IMs downloaded'], ['shield', i.ndas, 'NDAs', 'NDAs signed']] as const).map(([k, count, short, tip]) => (
      <span tabIndex={0} data-tip={tip} aria-label={`${count} ${tip.toLowerCase()}`} key={k}><AdmIcon k={k} /><b>{count}</b><em>{short}</em></span>
    ));
  };

  const sortHead = (label: string, asc: string, desc: string, cls = '') => {
    const on = so === asc || so === desc;
    const next = desc ? (so === desc && asc ? asc : desc) : asc;
    const dir = so === desc ? 'descending' : so === asc ? 'ascending' : 'none';
    return (
      <th scope="col" className={cls} aria-sort={dir}>
        <Link className={`srt${on ? ' on' : ''}`} href={href({ o: next, pg: '' })} scroll={false} title={`Sort by ${label.toLowerCase()}`}>
          {label}
          <svg viewBox="0 0 10 14" aria-hidden="true"><path className={`u${dir === 'ascending' ? ' lit' : ''}`} d="M5 1 1 5h8z" /><path className={`d${dir === 'descending' ? ' lit' : ''}`} d="M5 13 1 9h8z" /></svg>
        </Link>
      </th>
    );
  };

  const row = (r: Row) => {
    const { p, st } = r;
    return (
      <tr className={`st-${st}`} data-row={p.slug} key={p.slug}>
        <td className="c-op">
          <div className="opc">
            <Link className="th" href={`${root}/edit/${p.slug}`} tabIndex={-1} aria-hidden="true"><Photo id={p.photos[0] || 'up-ph'} /></Link>
            <div className="tx">
              <Link className="nm" href={`${root}/edit/${p.slug}`}>{p.name}</Link>
              <small>{p.ref} · {sectorText(p)}{p.private_name ? ` · ${p.private_name}` : ''}<span className="loc-s"><i aria-hidden="true"> · </i>{p.city}</span></small>
            </div>
          </div>
        </td>
        <td className="c-loc"><b>{p.city}</b><small>{p.country}</small></td>
        <td className="c-num" data-l="Asking price"><b>{priceText(p)}</b></td>
        <td className="c-y" data-l="Yield">
          <b>{p.yield_pct != null ? p.yield_pct.toFixed(1) + '%' : 'No yield'}</b>
          {p.yield_pct != null && <span className="yb" aria-hidden="true"><i style={{ width: `${Math.round(Math.max(6, Math.min(100, ((p.yield_pct - 3) / 8) * 100)))}%` }} /></span>}
        </td>
        <td className="c-vis"><span className={`chip ${p.confidential ? 'conf' : 'open'}`}><AdmIcon k={p.confidential ? 'lock' : 'unlock'} />{p.confidential ? 'Confidential' : 'Open'}</span></td>
        <td className="c-st"><span className={`sdot ${st}`}><i />{ST_LABEL[st]}</span>{st === 'live' && p.status === 'under_offer' && <small>Under offer</small>}</td>
        <td className="c-int"><span className="ist">{counts(p)}</span></td>
        <td className="c-act">{actions(r)}</td>
      </tr>
    );
  };

  const card = (r: Row) => {
    const { p, st } = r;
    return (
      <article className={`ac st-${st}`} data-row={p.slug} key={p.slug}>
        <div className="ac-ph">
          <Link href={`${root}/edit/${p.slug}`} aria-label={`Edit ${p.name}`} tabIndex={-1}><Photo id={p.photos[0] || 'up-ph'} /></Link>
          <span className="ac-tags">
            <span className={`tg st ${st}`}>{ST_LABEL[st]}</span>
            {st === 'live' && p.status === 'under_offer' && <span className="tg offer">Under offer</span>}
            {p.confidential && <span className="tg conf"><AdmIcon k="lock" />Confidential</span>}
          </span>
          <div className="ac-hov">{actions(r)}</div>
        </div>
        <div className="ac-b">
          <h3><Link href={`${root}/edit/${p.slug}`}>{p.name}</Link></h3>
          <p className="ac-meta">{p.ref} · {sectorText(p)} · {p.city}, {p.country}</p>
          <div className="ac-n"><span>{priceText(p)}</span><small>{p.yield_pct != null ? <><b>{p.yield_pct.toFixed(1)}%</b> yield</> : 'No yield'}</small></div>
        </div>
        <div className="ac-i">{counts(p)}</div>
      </article>
    );
  };

  const pager = () => {
    if (pages < 2) return null;
    const to = (i: number) => href({ pg: i > 1 ? String(i) : '' });
    const nums = pages <= 7 ? Array.from({ length: pages }, (_, i) => i + 1) : [...new Set([1, pages, cur - 1, cur, cur + 1].filter((i) => i >= 1 && i <= pages))].sort((a, b) => a - b);
    const arrow = (next: boolean) => <svg viewBox="0 0 14 10" aria-hidden="true"><path d={next ? 'M0 5h12M8 1l4 4-4 4' : 'M14 5H2M6 1 2 5l4 4'} /></svg>;
    return (
      <nav className="pager" aria-label="Pages of investments">
        <p className="pg-of">Showing <b>{from + 1}–{Math.min(rows.length, from + PER)}</b> of {rows.length}</p>
        <ul>
          {cur > 1 && <li className="pv"><Link href={to(cur - 1)} rel="prev" aria-label="Previous page">{arrow(false)}<span>Previous</span></Link></li>}
          {nums.flatMap((i, k) => [
            k > 0 && i - nums[k - 1] > 1 ? <li className="gap" aria-hidden="true" key={`gap${i}`}>…</li> : null,
            <li key={i}><Link href={to(i)} aria-current={i === cur ? 'page' : undefined} aria-label={`Page ${i}${i === cur ? ', current page' : ''}`}>{i}</Link></li>,
          ])}
          {cur < pages && <li className="nx"><Link href={to(cur + 1)} rel="next" aria-label="Next page"><span>Next</span>{arrow(true)}</Link></li>}
        </ul>
      </nav>
    );
  };

  const filter = (key: string, label: string, value: string, choices: Choice[]) => (
    <label className="field"><span>{label}</span><Dropdown name={label} value={value} choices={choices} onChange={(v) => go({ [key]: v })} /></label>
  );

  const search = (value: string) => {
    setText(value);
    clearTimeout(typing.current);
    typing.current = setTimeout(() => router.replace(href({ q: value.trim() }), { scroll: false }), 220);
  };

  const log = adm.log.slice(0, 8);

  return (
    <main id="main" className="adm">
      <div className="wrap">
        <p className="admstrip"><AdmIcon k="info" /><span><b>Staff desk, sample.</b> Investors never see this area. The working build asks Knight Frank staff to sign in, and the database enforces it.</span></p>
        <div className="phead">
          <div><h1>Investments</h1><p>Add, edit, hide or archive what investors can see. Published changes show on the investor site straight away.</p></div>
          <div className="pact"><Link className="btn" href={`${root}/new`}><AdmIcon k="plus" /><span>Add investment</span></Link></div>
        </div>
        <div className="admtools">
          <nav className="admtabs" aria-label="Filter by status" ref={tabRow}>
            {TABS.map(([k, label]) => <Link key={k} href={href({ s: k })} scroll={false} aria-current={s === k ? 'true' : undefined}>{label} <b>{n[k]}</b></Link>)}
          </nav>
          <div className="admright">
            <form className="admsearch" role="search" onSubmit={(e) => { e.preventDefault(); clearTimeout(typing.current); go({ q: text.trim() }); }}>
              <label className="sr" htmlFor="adq">Search investments</label><AdmIcon k="search" />
              <input id="adq" type="search" placeholder="Name, reference or city" value={text} onChange={(e) => search(e.target.value)} autoComplete="off" />
            </form>
            <Seg name="View investments as" items={[['cards', 'Cards', 'cards'], ['table', 'Table', 'table']] as const} value={view} onPick={(v) => go({ v, pg: '' })} />
          </div>
        </div>
        <div className="admfilter" role="group" aria-label="Filter and sort">
          {filter('r', 'Region', fr, [['', 'All regions'], ...REGIONS.map(([k, name]) => [k, name] as const)])}
          {filter('c', 'Asset class', fc, [['', 'All asset classes'], ...SECTORS.map(([k]) => [k, SECTOR_SHORT[k]] as const)])}
          {filter('a', 'Access', fa, [['', 'Open and confidential'], ['open', 'Open only'], ['conf', 'Confidential only']])}
          {filter('o', 'Sort by', so, SORTS)}
          <p className="admcount" aria-live="polite"><b>{rows.length}</b> of {all.length} shown{filtered && <> <Link className="link" href={href({ r: '', c: '', a: '', q: '' })} onClick={() => setText('')}>Clear filters</Link></>}</p>
        </div>
        {!rows.length ? (
          <div className="empty">
            <h2>{q ? 'Nothing matches that search' : 'Nothing here yet'}</h2>
            <p>{q ? 'Try a name, a reference such as KFS-012, or a city.' : s === 'draft' ? 'Drafts you save while adding an investment appear here, hidden from investors.' : 'Choose another filter.'}</p>
            <p><Link className="btn" href={`${root}/new`}>Add investment</Link></p>
          </div>
        ) : view === 'cards' ? (
          <div className="admcards" aria-label="Investments">
            {cur === 1 && !q && s === 'all' && !filtered && (
              <Link className="ac-add" href={`${root}/new`}><i><AdmIcon k="plus" /></i><b>Add investment</b><span>Seven short steps, with the investor card building as you go.</span></Link>
            )}
            {slice.map(card)}
          </div>
        ) : (
          <div className="admtable" tabIndex={0} role="region" aria-label="Investments, scroll sideways on small screens">
            <table>
              <caption className="sr">Investments, sortable by the column headings</caption>
              <thead><tr>
                {sortHead('Investment', 'name', '')}
                <th scope="col" className="c-loc-h">Location</th>
                {sortHead('Asking price', 'price_asc', 'price_desc', 'num')}
                {sortHead('Yield', '', 'yield_desc', 'num')}
                <th scope="col">Access</th>
                <th scope="col">Status</th>
                {sortHead('Interest', '', 'views_desc', 'int')}
                <th scope="col"><span className="sr">Actions</span></th>
              </tr></thead>
              <tbody>{slice.map(row)}</tbody>
            </table>
          </div>
        )}
        {pager()}
        <section className="admlog" aria-labelledby="alh">
          <h2 id="alh">Recent changes</h2>
          {log.length
            ? <ul>{log.map((l) => <li key={l.at + l.text}><span>{l.text}</span><time dateTime={l.at}>{new Date(l.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time></li>)}</ul>
            : <p className="note">Changes you make here are recorded, with who made them and when. Nothing yet.</p>}
        </section>
      </div>
    </main>
  );
}
