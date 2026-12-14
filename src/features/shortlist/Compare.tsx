'use client';

import Link from 'next/link';
import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { areaPop, short } from '@/features/asset/AssetTabs';
import { Sic } from '@/features/asset/Sic';
import { FitText } from '@/features/cards/PhotoBox';
import { Photo } from '@/features/shell/Photo';
import { usePortal } from '@/features/shell/portal';
import { ALL, bySlug, labelOf, REGIONS, SECTORS, STRATEGIES } from '@/lib/domain';
import { date, place, tenureOf } from '@/lib/format';
import { opportunities } from '@/lib/mandate';
import { afterCosts, incomeOf, money, pct, priceOf, sqm } from '@/lib/money';
import { fit } from '@/lib/search';
import type { Mandate, Property, Settings } from '@/lib/types';

export const CP_GROUPS = [['money', 'Price and income'], ['prop', 'The property'], ['sec', 'Income security'], ['fit', 'Fit and timing']] as const;

interface Ctx { s: Settings; m: Mandate }
export interface Row {
  g: string;
  t: string;
  /** What the cell shows. */
  f: (p: Property, c: Ctx) => ReactNode;
  /** The same cell as plain text, for the PDF. */
  plain: (p: Property, c: Ctx) => string;
  /** A number to rank by; rows without one are shown but never marked best or compared. */
  v?: (p: Property, c: Ctx) => number | null | undefined;
  s?: string;
  best?: 'low' | 'high';
  d?: (x: number, c: Ctx) => string;
  dw?: [string, string];
  n?: boolean;
  eps?: number;
}

const strategy = (p: Property) => labelOf(STRATEGIES, p.strategy);
const fitPlain = (p: Property, c: Ctx) => { const f = fit(p, c.m); return f.miss.length === 0 ? `Meets ${f.met} of 5` : `Meets ${f.met} of 5. ${f.miss[0]}`; };

export const CP_ROWS: Row[] = [
  { g: 'money', t: 'Asking price', f: (p, c) => priceOf(p, c.s), plain: (p, c) => priceOf(p, c.s), n: true },
  { g: 'money', t: 'In US dollars', s: 'price', v: (p, c) => fit(p, c.m).usd, f: (p, c) => (p.asking_price ? money(fit(p, c.m).usd, 'USD') : 'On application'), plain: (p, c) => (p.asking_price ? money(fit(p, c.m).usd, 'USD') : 'On application'), best: 'low', d: (x) => money(Math.abs(x), 'USD'), dw: ['more', 'less'], n: true },
  { g: 'money', t: 'Yield as quoted', s: 'yield', v: (p) => p.yield_pct, f: (p) => pct(p.yield_pct), plain: (p) => pct(p.yield_pct), best: 'high', d: (x) => Math.abs(x).toFixed(1) + ' pts', dw: ['higher', 'lower'], n: true, eps: 0.05 },
  { g: 'money', t: 'Yield after buying costs', s: 'net yield', v: (p) => afterCosts(p), f: (p) => pct(afterCosts(p)), plain: (p) => pct(afterCosts(p)), best: 'high', d: (x) => Math.abs(x).toFixed(1) + ' pts', dw: ['higher', 'lower'], n: true, eps: 0.05 },
  { g: 'money', t: 'Net income', f: (p, c) => incomeOf(p, c.s), plain: (p, c) => incomeOf(p, c.s), n: true },
  { g: 'prop', t: 'Asset class', f: (p) => labelOf(SECTORS, p.asset_class), plain: (p) => labelOf(SECTORS, p.asset_class) },
  { g: 'prop', t: 'Region', f: (p) => labelOf(REGIONS, p.region), plain: (p) => labelOf(REGIONS, p.region) },
  { g: 'prop', t: 'Size', s: 'size', v: (p) => p.size_sqm, f: (p, c) => `${sqm(p.size_sqm, c.s)} ${p.size_basis}`, plain: (p, c) => `${sqm(p.size_sqm, c.s)} ${p.size_basis}`, best: 'high', d: (x, c) => sqm(Math.abs(x), c.s), dw: ['larger', 'smaller'], n: true },
  { g: 'prop', t: 'Tenure', f: (p) => tenureOf(p), plain: (p) => tenureOf(p) },
  { g: 'prop', t: 'People within 5 km', s: 'catchment', v: (p) => areaPop(p)?.[1], f: (p) => { const a = areaPop(p); return a ? short(a[1]) : 'Not available yet'; }, plain: (p) => { const a = areaPop(p); return a ? short(a[1]) : 'Not available yet'; }, best: 'high', d: (x) => short(Math.abs(x)), dw: ['more', 'fewer'], n: true },
  { g: 'sec', t: 'Average unexpired lease term', s: 'lease term', v: (p) => p.wault_years || null, f: (p) => (p.wault_years ? p.wault_years + ' years' : 'Operated'), plain: (p) => (p.wault_years ? p.wault_years + ' years' : 'Operated'), best: 'high', d: (x) => Math.abs(x).toFixed(1) + ' years', dw: ['longer', 'shorter'], n: true },
  { g: 'sec', t: 'Occupancy', s: 'occupancy', v: (p) => p.occupancy_pct || null, f: (p) => (p.occupancy_pct ? p.occupancy_pct + '%' : 'Operated'), plain: (p) => (p.occupancy_pct ? p.occupancy_pct + '%' : 'Operated'), best: 'high', d: (x) => Math.abs(x) + ' pts', dw: ['higher', 'lower'], n: true },
  { g: 'fit', t: 'Strategy', f: (p) => strategy(p), plain: (p) => strategy(p) },
  { g: 'fit', t: 'Your mandate', s: 'mandate', v: (p, c) => fit(p, c.m).met, f: (p) => <FitText p={p} />, plain: fitPlain, best: 'high', d: (x) => Math.abs(x) + (Math.abs(x) === 1 ? ' criterion' : ' criteria'), dw: ['more', 'fewer'] },
  { g: 'fit', t: 'Offers due', f: (p) => (p.offers_due ? date(p.offers_due) : 'No date set'), plain: (p) => (p.offers_due ? date(p.offers_due) : 'No date set') },
];

const COL = ['#202320', '#d0103a', '#1d6a43', '#b07d12'];

export interface Delta { dir: 'flat' | 'good' | 'bad'; txt: string; words?: string; icon: string }
/** How p differs from the reference in one row, or null when the two cannot be compared. */
export function cpDelta(m: Row, p: Property, lead: Property, c: Ctx): Delta | null {
  if (!m.v || p.slug === lead.slug) return null;
  const a = m.v(p, c), b = m.v(lead, c);
  if (a == null || b == null || Number.isNaN(a) || Number.isNaN(b)) return null;
  const x = a - b;
  if (Math.abs(x) < (m.eps || 1e-9)) return { dir: 'flat', txt: 'Level', icon: 'equals' };
  const up = x > 0;
  const good = m.best === 'low' ? !up : up;
  return { dir: good ? 'good' : 'bad', txt: `${up ? '+' : '-'}${m.d!(x, c)}`, words: `${m.d!(x, c)} ${m.dw![up ? 0 : 1]}`, icon: up ? 'arrowup' : 'arrowdown' };
}
/** The best figure in each ranked row, or NaN where there is no clear best. */
export function cpBest(list: Property[], c: Ctx): number[] {
  return CP_ROWS.map((m) => {
    if (!m.best || !m.v) return NaN;
    const v = list.map((p) => m.v!(p, c)).filter((x): x is number => x != null);
    return v.length > 1 && new Set(v).size > 1 ? (m.best === 'low' ? Math.min(...v) : Math.max(...v)) : NaN;
  });
}
function cpBalance(list: Property[], lead: Property, c: Ctx) {
  return list.filter((p) => p.slug !== lead.slug).map((p) => {
    const on = { good: [] as string[], bad: [] as string[], flat: 0 };
    CP_ROWS.filter((m) => m.best).forEach((m) => {
      const d = cpDelta(m, p, lead, c);
      if (!d) return;
      if (d.dir === 'flat') on.flat++; else on[d.dir].push(m.s || m.t.toLowerCase());
    });
    return { p, ...on };
  });
}

/** The Compare tab: one investment is the reference and the others are read against it. */
export function Compare({ ids, onUrl, onPdf }: { ids: string[]; onUrl: (ids: string[]) => void; onPdf: (list: Property[], lead: Property) => void }) {
  const { saved, settings, mandate, cmp, setCmp, setSaved, toast, design } = usePortal();
  const [leadSlug, setLeadSlug] = useState<string | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const from = useRef<Record<string, DOMRect>>({});
  const root = design.root;
  const c: Ctx = { s: settings, m: mandate };
  const list = (ids.length ? ids : cmp).map(bySlug).filter((p): p is Property => !!p).slice(0, 4);
  const lead = list.find((p) => p.slug === leadSlug) ?? list[0];

  // When the reference changes, the cards glide from where they were to where they now are.
  useLayoutEffect(() => {
    const prev = from.current;
    from.current = {};
    if (!Object.keys(prev).length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    grid.current?.querySelectorAll<HTMLElement>('[data-cpcard]').forEach((el) => {
      const a = prev[el.dataset.cpcard as string];
      if (!a) return;
      const n = el.getBoundingClientRect(), dx = a.left - n.left, dy = a.top - n.top;
      if (Math.abs(dx) + Math.abs(dy) > 2) el.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: 650, easing: 'cubic-bezier(.16,1,.3,1)' });
    });
    const g = document.querySelector('.cp-bal');
    if (g) scrollTo({ top: g.getBoundingClientRect().top + scrollY - 150, behavior: 'smooth' });
  }, [leadSlug]);

  const remove = (slug: string) => { const next = list.map((p) => p.slug).filter((s) => s !== slug); setCmp(next); onUrl(next); };

  if (list.length < 2) {
    return (
      <div className="compare">
        <h2>Choose two to four investments</h2>
        <p style={{ marginTop: '1rem' }}>Use the compare icon on any investment, or ask: &quot;compare the three highest-yielding offices in the UK&quot;.</p>
        <p style={{ marginTop: '1.5rem', display: 'flex', gap: '.75rem', flexWrap: 'wrap' }}>
          {saved.length > 1 && <button className="btn" data-cmpsaved onClick={() => { const n = saved.slice(0, 4); setCmp(n); onUrl(n); }}>Compare your shortlist</button>}
          <Link className="btn ghost" href={`${root}/search`}>Browse investments</Link>
        </p>
      </div>
    );
  }
  const others = list.filter((p) => p !== lead);
  const order = [lead, ...others];
  const bests = cpBest(list, c);
  const more = [...saved.map(bySlug).filter((p): p is Property => !!p), ...ALL.filter((p) => !saved.includes(p.slug))].filter((p) => !list.some((l) => l.slug === p.slug));
  const rankedCount = CP_ROWS.filter((m) => m.best).length;

  return (
    <div className="compare cpx">
      <div className="phead">
        <div>
          <h2>Side by side</h2>
          <p>{opportunities(list.length)}, read against {lead.name}. Prices shown in {settings.cur === 'local' ? 'each quoted currency, with US dollars below' : settings.cur}. Green is better than the reference, red is worse; for price, lower is better.</p>
        </div>
        <div className="pact">
          <button className="btn ghost" data-addall={list.map((p) => p.slug).join(',')} onClick={() => {
            const before = saved.length;
            const next = [...new Set([...saved, ...list.map((p) => p.slug)])];
            setSaved(next);
            toast(`${next.length - before} added to your shortlist`);
          }}>Add all to shortlist</button>
          <button className="btn dlbtn" data-cmppdf onClick={() => onPdf(order, lead)}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8M4.5 6.8 8 10.3l3.5-3.5M2.5 13.5h11" /></svg>Download PDF
          </button>
        </div>
      </div>
      <div className="cp-pick" aria-label="Investments in the comparison">
        {list.map((p, i) => (
          <span key={p.slug} className="cp-chip" style={{ '--c': COL[i] } as React.CSSProperties}>
            <i /><Photo id={p.photos[0]} />
            <Link href={`${root}/asset/${p.slug}`}>{p.name}</Link>
            <button type="button" data-uncmp={p.slug} aria-label={`Remove ${p.name}`} onClick={() => remove(p.slug)}><Sic k="x" /></button>
          </span>
        ))}
        {list.length < 4 ? (
          <details className="cp-add">
            <summary><Sic k="plus" />Add an investment</summary>
            <ul>
              {more.map((p) => (
                <li key={p.slug}>
                  <button type="button" data-cpadd={p.slug} onClick={() => { const n = [...list.map((x) => x.slug), p.slug]; setCmp(n); onUrl(n); }}>
                    <Photo id={p.photos[0]} />
                    <span><b>{p.name}</b><small>{place(p)}{saved.includes(p.slug) ? '. On your shortlist' : ''}</small></span>
                  </button>
                </li>
              ))}
            </ul>
          </details>
        ) : <span className="cp-add cp-full"><span><Sic k="plus" />Four is the most</span></span>}
      </div>
      <div className="cp-balh">Measured against {lead.name}<small>on the {rankedCount} ranked measures</small></div>
      <div className="cp-bal" style={{ '--m': others.length } as React.CSSProperties}>
        {cpBalance(list, lead, c).map((o, k) => (
          <div key={o.p.slug} style={{ '--k': k } as React.CSSProperties}>
            <h3>{o.p.name}</h3>
            <div className="cp-split" aria-hidden="true"><i className="cp-sg" style={{ flex: o.good.length }} /><i className="cp-sf" style={{ flex: o.flat }} /><i className="cp-sr" style={{ flex: o.bad.length }} /></div>
            <p><b>{o.good.length} better</b>{o.good.length ? ': ' + o.good.join(', ') : ''}.<br /><b>{o.bad.length} behind</b>{o.bad.length ? ': ' + o.bad.join(', ') : ''}.</p>
          </div>
        ))}
      </div>
      <div className="cp-grid" style={{ '--n': list.length } as React.CSSProperties} ref={grid}>
        {order.map((p) => {
          const isL = p === lead;
          return (
            <article key={p.slug} className={`cp-card${isL ? ' cp-lead' : ''}`} data-cpcard={p.slug}>
              <div className="cp-ph">
                <Link href={`${root}/asset/${p.slug}`} aria-label={p.name}><Photo id={p.photos[0]} /></Link>
                {isL && <span className="cp-tag"><Sic k="target" />Your reference</span>}
                <button className="cp-x" data-uncmp={p.slug} aria-label={`Remove ${p.name}`} data-tip="Remove" onClick={() => remove(p.slug)}><Sic k="x" /></button>
              </div>
              <div className="cp-hd"><h3><Link href={`${root}/asset/${p.slug}`}>{p.name}</Link></h3><small><Sic k="pin" />{place(p)}</small></div>
              <div className="cp-mk">
                {isL ? <div className="cp-base"><Sic k="check" />Others are read against this</div> : (
                  <button type="button" data-cplead={p.slug} onClick={() => {
                    const r: Record<string, DOMRect> = {};
                    grid.current?.querySelectorAll<HTMLElement>('[data-cpcard]').forEach((el) => { r[el.dataset.cpcard as string] = el.getBoundingClientRect(); });
                    from.current = r;
                    setLeadSlug(p.slug);
                  }}><Sic k="swap" />Compare against this</button>
                )}
              </div>
              {CP_GROUPS.map(([g, t]) => (
                <Fragment key={g}>
                  <div className="cp-gh">{t}</div>
                  {CP_ROWS.map((m, i) => ({ m, i })).filter(({ m }) => m.g === g).map(({ m, i }) => {
                    const d = isL ? null : cpDelta(m, p, lead, c);
                    const top = !!m.v && m.v(p, c) === bests[i];
                    return (
                      <dl key={m.t} className={`cp-r${top ? ' cp-best' : ''}`}>
                        <dt>{m.t}</dt>
                        <dd className={m.n ? 'cp-n' : ''}>{m.f(p, c)}</dd>
                        {d && <span className={`cp-d cp-${d.dir}`} title={d.words || 'Level with ' + lead.name}><Sic k={d.icon} />{d.txt}</span>}
                      </dl>
                    );
                  })}
                </Fragment>
              ))}
              <div className="cp-pad" />
            </article>
          );
        })}
      </div>
      <p className="note" style={{ marginTop: '1.5rem' }}>Sample data. Yield after buying costs adds illustrative taxes and fees for each country so that investments in different countries can be compared. A red square marks the best figure in a row.</p>
    </div>
  );
}
