'use client';

import { useRouter } from 'next/navigation';
import { Fragment, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { photoSrc } from '@/features/shell/Photo';
import { usePortal } from '@/features/shell/portal';
import { useDefaultView } from '@/features/shell/useDefaultView';
import { REGIONS, SECTORS } from '@/lib/domain';
import { opportunities } from '@/lib/mandate';
import { money } from '@/lib/money';
import { useFitHint } from '@/features/shell/useFitHint';
import { filtersToQuery, search } from '@/lib/search';
import { TA_SHORT, taBest, taNorm, taSearch } from '@/lib/typeahead';
import { useSearchContext } from './useSearch';

const Arrow = () => (
  <svg viewBox="0 0 14 10" aria-hidden="true"><path d="M0 5h12M8 1l4 4-4 4" /></svg>
);

/** Wraps the parts of a text that match what was typed in <mark>. */
function Marked({ text, toks }: { text: string; toks: string[] }) {
  const norm = taNorm(text);
  const out: ReactNode[] = [];
  let plain = '';
  let i = 0;
  while (i < text.length) {
    const hit = Math.max(0, ...toks.map((k) => (norm.startsWith(k, i) ? k.length : 0)));
    if (hit) {
      if (plain) { out.push(plain); plain = ''; }
      out.push(<mark key={i}>{text.slice(i, i + hit)}</mark>);
      i += hit;
    } else {
      plain += text[i];
      i += 1;
    }
  }
  if (plain) out.push(plain);
  return <>{out}</>;
}

interface Row { key: string; href: string; className: string; body: ReactNode }

/**
 * The search field with live suggestions: regions, countries, asset classes and investments, or "best match"
 * when the words read as filters. `small` is the compact version used above the results.
 */
const TA_HINTS = ['Search by name, city, country or asset type', 'Name, city or country', 'City or country', 'Name or city', 'City'];

export function Typeahead({ initial = '', small = false, onSubmitText, after }: { initial?: string; small?: boolean; onSubmitText: (q: string) => void; after?: ReactNode }) {
  const router = useRouter();
  const { design } = usePortal();
  const view = useDefaultView();
  const ctx = useSearchContext();
  const id = 'ta' + useId().replace(/[^a-z0-9]/gi, '');
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [hint, inputRef] = useFitHint(TA_HINTS, input);
  const [q, setQ] = useState(initial);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const root = design.root;

  useEffect(() => setQ(initial), [initial]);

  const text = q.trim();
  const r = taSearch(text);
  const smart = r.toks.length ? taBest(text, ctx) : null;
  // What the results page will show for these words.
  const total = r.toks.length ? search({ text }, ctx).hits.length : 0;
  const link = (path: string) => `${root}${path}`;
  const bestHref = smart ? link(`/search${filtersToQuery({ ...smart.f, view })}`) : '';

  const rows: Row[] = [];
  let body: ReactNode;
  if (!r.toks.length) {
    const quick = [
      ...REGIONS.slice(0, 5).map(([k, n]) => ({ href: link(`/search?region=${k}&view=${view}`), n })),
      ...SECTORS.slice(0, 4).map(([k]) => ({ href: link(`/search?sector=${k}&view=${view}`), n: TA_SHORT[k] })),
    ];
    quick.forEach((x) => rows.push({ key: x.href, href: x.href, className: 'ta-i', body: x.n }));
    body = (
      <>
        <p className="ta-h">Start with a place or an asset class</p>
        <div className="ta-quick">{rows.map((x, i) => <RowLink key={x.key} row={x} i={i} id={id} at={at} setAt={setAt} close={() => setOpen(false)} />)}</div>
      </>
    );
  } else if (!smart && !total && !r.regions.length && !r.countries.length && !r.sectors.length && !r.opps.length) {
    body = <p className="ta-none"><b>Nothing matches &quot;{text}&quot;.</b> Try a city, a country or an asset class, for example &quot;Dubai&quot; or &quot;hotels&quot;.</p>;
  } else {
    const groups: ReactNode[] = [];
    const push = (row: Row, heading?: string) => {
      const i = rows.length;
      rows.push(row);
      groups.push(
        <Fragment key={row.key}>
          {heading && <p className="ta-h">{heading}</p>}
          <RowLink row={row} i={i} id={id} at={at} setAt={setAt} close={() => setOpen(false)} />
        </Fragment>,
      );
    };
    if (smart) {
      push({
        key: 'smart', href: bestHref, className: 'ta-i ta-smart' + (smart.n ? '' : ' none'),
        body: (
          <>
            <span className="ta-sn" aria-hidden="true">{smart.n}</span>
            <span className="ta-st"><b>{opportunities(smart.n)}</b><span className="ta-sc">{smart.chips.map((c) => <i key={c}>{c}</i>)}</span></span>
            <Arrow />
          </>
        ),
      }, 'Best match');
    }
    const named = (title: string, items: { k?: string; n: string; c: number; href: string }[]) =>
      items.filter((x) => x.href !== bestHref).forEach((x, n) =>
        push({ key: title + x.n, href: x.href, className: 'ta-i ta-r', body: <><span className="ta-n"><Marked text={x.n} toks={r.toks} /></span><span className="ta-c">{x.c}</span></> }, n === 0 ? title : undefined),
      );
    named('Regions', r.regions.map((x) => ({ ...x, href: link(`/search${filtersToQuery({ region: x.k, view })}`) })));
    named('Countries', r.countries.map((x) => ({ ...x, href: link(`/search${filtersToQuery({ country: x.n, view })}`) })));
    named('Asset classes', r.sectors.map((x) => ({ ...x, href: link(`/search${filtersToQuery({ sector: x.k, view })}`) })));
    r.opps.slice(0, 5).forEach((p, n) =>
      push({
        key: p.slug, href: link(`/asset/${p.slug}`), className: 'ta-i ta-o',
        body: (
          <>
            <img src={photoSrc(p.photos[0])} alt="" width={56} height={40} />
            <span className="ta-t"><b><Marked text={p.name} toks={r.toks} /></b><small><Marked text={`${p.city}, ${p.country}`} toks={r.toks} /></small></span>
            <span className="ta-f">{p.asking_price ? money(p.asking_price, p.currency) : 'On application'}{p.yield_pct ? <small>{p.yield_pct}%</small> : null}</span>
          </>
        ),
      }, n === 0 ? 'Investments' : undefined),
    );
    if (total && !smart) {
      push({
        key: 'all', href: link(`/search?text=${encodeURIComponent(text)}&view=${view}`), className: 'ta-i ta-all',
        body: <><span>See all {total} {total === 1 ? 'result' : 'results'} for &quot;{text}&quot;</span><Arrow /></>,
      });
    }
    body = groups;
  }

  const move = (to: number) => setAt((to + rows.length) % rows.length);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); if (rows.length) move(at + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); if (rows.length) move(at - 1); }
    else if (e.key === 'Escape') { if (open) { e.preventDefault(); setOpen(false); setAt(-1); } }
    else if (e.key === 'Enter' && at >= 0 && rows[at]) { e.preventDefault(); setOpen(false); router.push(rows[at].href); }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setOpen(false);
    onSubmitText(q);
  };

  return (
    <form
      ref={form}
      className={`ta-form ${small ? 'small' : ''}`}
      role="search"
      onSubmit={submit}
      onBlur={() => setTimeout(() => { if (!form.current?.contains(document.activeElement)) setOpen(false); }, 60)}
    >
      <label className="sr" htmlFor="kw">Search investments</label>
      <div className="ta-field">
        <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4.5 4.5" /></svg>
        <input
          id="kw"
          ref={inputRef}
          name="q"
          autoComplete="off"
          value={q}
          placeholder={hint}
          role="combobox"
          aria-autocomplete="list"
          aria-controls={id}
          aria-expanded={open}
          aria-activedescendant={open && at >= 0 ? `${id}-${at}` : undefined}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setAt(-1); }}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onKeyDown={onKey}
        />
        <button className="btn">Search</button>
      </div>
      <div className="ta-panel" id={id} role="listbox" hidden={!open} onPointerDown={(e) => e.preventDefault()}>{open && body}</div>
      {after}
    </form>
  );
}

function RowLink({ row, i, id, at, setAt, close }: { row: Row; i: number; id: string; at: number; setAt: (i: number) => void; close: () => void }) {
  const router = useRouter();
  return (
    <a
      id={`${id}-${i}`}
      className={`${row.className}${at === i ? ' act' : ''}`}
      role="option"
      aria-selected={at === i}
      href={row.href}
      tabIndex={-1}
      onMouseMove={() => at !== i && setAt(i)}
      onClick={(e) => { e.preventDefault(); close(); router.push(row.href); }}
    >
      {row.body}
    </a>
  );
}
