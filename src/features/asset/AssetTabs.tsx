'use client';

import { autoUpdate, computePosition, flip, offset, shift } from '@floating-ui/dom';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import place from '@/data/place.json';
import { usePortal } from '@/features/shell/portal';
import { STRATEGIES, SECTORS, labelOf } from '@/lib/domain';
import { askAsset, qaSuggest, type Answer } from '@/lib/ask';
import { facts } from '@/lib/facts';
import { LONG, date, kind, stationLabel, tenureOf } from '@/lib/format';
import { afterCosts, areaIn, areaName, convert, money, moneyFull, moneyIn, pct, shownCurrency } from '@/lib/money';
import { SCEN, TARGET_IRR, model, solveExit, type Assumptions } from '@/lib/returns';
import { specOf, type SpecChart } from '@/lib/specifics';
import type { Property } from '@/lib/types';
import { useFitHint } from '@/features/shell/useFitHint';
import { useScrollRow } from '@/features/shell/useScrollRow';
import { DataRoom } from './DataRoom';
import { Sic } from './Sic';

type AreaData = { at: [number, number]; on: string; pop: [number, number, number] | null; rail: { km: number | null; name?: string; within1?: number } | null; air: { name: string; iata: string; km: number }; popDemo?: boolean };
const AREA = place.areaReal as unknown as Record<string, AreaData>;
const WB = place.areaWb as unknown as Record<string, [string, string, number][]>;

/** People within 1, 5 and 15 km, when the investment has a checked population figure. */
export const areaPop = (p: Property): [number, number, number] | null => {
  const a = AREA[p.slug];
  return a && a.at && a.at[0] === p.latitude && a.at[1] === p.longitude ? a.pop : null;
};

export const TABS = [['facts', 'Value drivers'], ['area', 'The area'], ['returns', 'Returns'], ['room', 'Data room'], ['ask', 'Ask a question']] as const;
export type TabKey = (typeof TABS)[number][0];

/** 1.2m, 340k: a count of people in the fewest characters. */
export const short = (n: number | null | undefined) => (n == null ? 'Undisclosed' : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + 'm' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n));
// A station name is shown only in Latin letters; a name in another script is left out rather than shown out of place.
const km = (v: number) => (v < 1 ? Math.round(v * 1000) + ' m' : v.toFixed(1) + ' km');

export function useFacts(p: Property) {
  const { settings } = usePortal();
  return facts(p, { settings });
}

/** Everything under the asset's tab strip. Only the chosen tab is visible; the others stay in the page, hidden. */
export function MoreTabs({ p, tab, onTab }: { p: Property; tab: TabKey; onTab: (k: TabKey) => void }) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const keys = TABS.map(([k]) => k);
  const move = (to: number) => { const k = keys[(to + keys.length) % keys.length]; onTab(k); refs.current[k]?.focus(); };
  const row = useScrollRow<HTMLDivElement>(tab);
  return (
    <section className="tabsx" aria-label={`More about ${p.name}`}>
      <div className="tablist" role="tablist" aria-label="More about this investment" ref={row}>
        {TABS.map(([k, t], i) => (
          <button
            key={k}
            ref={(el) => { refs.current[k] = el; }}
            role="tab"
            id={`mt-${k}`}
            aria-controls={`mp-${k}`}
            aria-selected={k === tab}
            tabIndex={k === tab ? 0 : -1}
            data-mt={k}
            onClick={() => onTab(k)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') { e.preventDefault(); move(i + 1); }
              else if (e.key === 'ArrowLeft') { e.preventDefault(); move(i - 1); }
              else if (e.key === 'Home') { e.preventDefault(); move(0); }
              else if (e.key === 'End') { e.preventDefault(); move(keys.length - 1); }
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {TABS.map(([k]) => (
        <div key={k} role="tabpanel" id={`mp-${k}`} aria-labelledby={`mt-${k}`} hidden={k !== tab}>
          {k === 'facts' && <Facts p={p} />}
          {k === 'area' && <Area p={p} />}
          {k === 'returns' && <Returns p={p} />}
          {k === 'room' && <DataRoom p={p} />}
          {k === 'ask' && <Ask p={p} onTab={onTab} />}
        </div>
      ))}
    </section>
  );
}

function Facts({ p }: { p: Property }) {
  return <Specialist p={p} />;
}

function Specialist({ p }: { p: Property }) {
  const s = specOf(p);
  return (
    <section className="spec" aria-labelledby="spech">
      <h2 id="spech" className="sr">Value drivers</h2>
      <div className="spec-g">
        <dl className="spec-t">
          {s.tiles.map(([k, v, h, c]) => (
            <div key={k} className={c || ''}><Sic k={SPEC_IC[k] || 'info'} /><dt>{k}</dt><dd>{v}</dd><small>{h}</small></div>
          ))}
        </dl>
        {s.chart && <SpecChartView c={s.chart} />}
      </div>
      <p className="note">Sample figures for a fictional investment, produced by a fixed formula. They are not taken from any real building.</p>
    </section>
  );
}

const SPEC_IC: Record<string, string> = {
  'Clear height': 'ruler', Contract: 'fileinfo', 'Energy rating': 'leaf', 'Largest tenant': 'users', 'Rent against market': 'trendline', 'Rent cover': 'shield',
  'Rent increases': 'arrowup', 'Linked to inflation, capped at 4%': 'percent', Operator: 'building', 'Power available': 'lightning', 'Power efficiency (PUE)': 'lightning',
  'Power leased': 'lightning', 'Price per room': 'tag', 'Average room rate': 'tag', 'Profit margin (GOP)': 'percent', 'Rent as a share of sales': 'percent',
  'Revenue per room (RevPAR)': 'coins', Rooms: 'key', 'Established, national': 'star', Tenancies: 'users', 'Term to first break': 'hourglass', Uses: 'layers', 'Visits a year': 'usersthree',
};

function SpecChartView({ c }: { c: SpecChart }) {
  if (c.kind === 'ladder') {
    const soon = c.rows[0][1] + c.rows[1][1];
    const mx = Math.max(...c.rows.map((r) => r[1]));
    return (
      <div className="sc">
        <h3>{c.title}</h3>
        <ul className="lad">
          {c.rows.map(([l, v], i) => (
            <li key={l} className={i < 2 && soon >= 30 ? 'soon' : ''}><span>{l}</span><i style={{ '--w': `${((v / mx) * 100).toFixed(0)}%` } as React.CSSProperties} /><b>{v}%</b></li>
          ))}
        </ul>
        <p className="note">{c.note} {soon >= 30 ? <><b>{soon}% ends within three years</b>, so the renewal plan matters.</> : `Only ${soon}% ends within three years.`}</p>
      </div>
    );
  }
  if (c.kind === 'split') {
    return (
      <div className="sc">
        <h3>{c.title}</h3>
        <div className="sbar" role="img" aria-label={c.parts.map((x) => x[0] + ' ' + x[1] + c.unit).join(', ')}>
          {c.parts.map(([l, v, t]) => <i key={l} className={`t-${t}`} style={{ width: `${v}%` }} />)}
        </div>
        <p className="lg">{c.parts.map(([l, v, t]) => <span key={l}><i className={`t-${t}`} />{l} <b>{v}{c.unit}</b></span>)}</p>
        <p className="note">{c.note}</p>
      </div>
    );
  }
  const pos = Math.min(100, Math.max(0, ((c.value - 80) / 50) * 100));
  return (
    <div className="sc">
      <h3>{c.title}</h3>
      <div className="idx" role="img" aria-label={`Index ${c.value}, where 100 is the peer set`}><i className="mid" /><i className="me" style={{ left: `${pos}%` }}><b>{c.value}</b></i></div>
      <p className="idxl"><span>80</span><span>Peer set = 100</span><span>130</span></p>
      <p className="note">{c.note}</p>
    </div>
  );
}

function stationLine(rail: { name?: string; within1?: number }, hidden: boolean): string {
  const label = stationLabel(rail.name, hidden);
  const n = rail.within1 || 0;
  const near = !n ? 'None within 1 km' : !label ? `${n} within 1 km` : n === 1 ? 'The only one within 1 km' : `${n - 1} more within 1 km`;
  return label ? `${label}. ${near}` : near;
}

function Area({ p }: { p: Property }) {
  const { ndas } = usePortal();
  const hidden = p.confidential && !ndas[p.slug];
  const fixed = AREA[p.slug];
  const same = fixed && fixed.at && fixed.at[0] === p.latitude && fixed.at[1] === p.longitude;
  if (!same) return <section className="area" id="area"><h2>The area</h2><p className="src">The area figures for this investment have not been worked out yet.</p></section>;
  const { pop, rail, air } = fixed;
  const wb = WB[p.country] || [];
  return (
    <section className="area" id="area">
      <h2>The area</h2>
      <dl className="grid3">
        <div>
          <Sic k="usersthree" />
          <dt>People within 5 km</dt>
          <dd>
            {pop ? short(pop[1]) : 'Not available'}
            <small>
              {pop ? `${short(pop[0])} within 1 km, ${short(pop[2])} within 15 km` : 'No population file for this country in the local service'}
              {fixed.popDemo && <><br /><em className="demo">Sample figure. In the live product this fills in automatically from Kontur Population data, with stations from OpenStreetMap and country figures from the World Bank.</em></>}
            </small>
          </dd>
        </div>
        <div>
          <Sic k="train" />
          <dt>Nearest rail or metro station</dt>
          <dd>
            {rail && rail.km != null ? km(rail.km) : 'Not available'}
            <small>{rail && rail.km != null ? stationLine(rail, hidden) : 'The map service did not answer'}</small>
          </dd>
        </div>
        <div>
          <Sic k="airplane" />
          <dt>Nearest airport</dt>
          <dd>{Math.round(air.km)} km<small>{air.name} ({air.iata}), in a straight line</small></dd>
        </div>
      </dl>
      {wb.length > 0 && (
        <>
          <h3 className="ar-h">{p.country}</h3>
          <dl className="ar-c">{wb.map(([k, v, yr]) => <div key={k}><dt>{k}</dt><dd>{v}</dd><small>{yr}</small></div>)}</dl>
        </>
      )}
      <p className="src">
        Worked out on {fixed.on || 'the date the pin was set'} around the map pin (a sample pin for this investment), not an exact address. People:{' '}
        <a href="https://data.humdata.org/organization/kontur" target="_blank" rel="noopener">Kontur Population</a> (CC BY), 400 m hexagons whose centres fall inside each radius, within this country only. Station:{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> (ODbL), straight line. Airport:{' '}
        <a href="https://ourairports.com/data/" target="_blank" rel="noopener">OurAirports</a> (public domain), with scheduled flights, straight line. Country figures:{' '}
        <a href="https://data.worldbank.org/" target="_blank" rel="noopener">World Bank</a> (CC BY 4.0), most recent year.
      </p>
    </section>
  );
}

const RT_TERMS: Record<string, [string, string]> = {
  irr: ['Levered IRR', 'The average yearly return on the cash you put in, after paying the loan’s interest and repaying it at the sale. It counts when money comes back as well as how much, so money received sooner is worth more.'],
  mult: ['Equity multiple', 'Everything that comes back divided by the cash you put in. 1.27× means each 1 you put in returns 1.27. It ignores timing, so read it with the hold period.'],
  equity: ['Equity required', 'Your own cash: the price plus buying costs, less the loan.'],
  exit: ['Exit yield', 'The yield a buyer accepts when you sell: rent divided by price. A lower exit yield means a higher sale price.'],
};

const InfoIcon = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></svg>;

function Returns({ p }: { p: Property }) {
  const { settings } = usePortal();
  const { net_income: inc, asking_price: price, yield_pct: y } = p;
  const [scen, setScen] = useState<string | null>('base');
  const [open, setOpen] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const [hot, setHot] = useState<string | null>(null);
  const bars = useRef<Record<string, HTMLElement | null>>({});
  const box = useRef<HTMLDivElement>(null);
  const touch = useRef(false);
  useEffect(() => {
    const bar = hot ? bars.current[hot] : null;
    const el = box.current;
    if (!bar || !el) return;
    const stacked = parseFloat(getComputedStyle(el.parentElement as Element).getPropertyValue('--lw')) === 0;
    const stop = autoUpdate(bar, el, () => computePosition(bar, el, { placement: stacked ? 'bottom' : 'top', middleware: [offset(10), flip({ padding: 8 }), shift({ padding: 8 })] })
      .then(({ x, y: top }) => Object.assign(el.style, { left: x + 'px', top: top + 'px' })));
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setHot(null); };
    const down = (e: PointerEvent) => { if (!(e.target as Element).closest?.('.rt-row')) setHot(null); };
    addEventListener('keydown', key);
    addEventListener('pointerdown', down);
    return () => { stop(); removeEventListener('keydown', key); removeEventListener('pointerdown', down); };
  }, [hot]);
  const [tip, setTip] = useState<string | null>(null);
  const btns = useRef<Record<string, HTMLButtonElement | null>>({});
  const card = useRef<HTMLDivElement>(null);
  const plot = useRef<HTMLDivElement>(null);
  const [pw, setPw] = useState(600);
  useEffect(() => {
    const el = plot.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setPw(Math.round(e.contentRect.width - parseFloat(getComputedStyle(el).getPropertyValue('--lw')) * parseFloat(getComputedStyle(document.documentElement).fontSize) || 0)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { const id = requestAnimationFrame(() => requestAnimationFrame(() => setDrawn(true))); return () => cancelAnimationFrame(id); }, []);
  useEffect(() => {
    const btn = tip ? btns.current[tip] : null;
    const el = card.current;
    if (!btn || !el) return;
    const stop = autoUpdate(btn, el, () => computePosition(btn, el, { strategy: 'fixed', placement: 'bottom-start', middleware: [offset(8), flip(), shift({ padding: 12 })] })
      .then(({ x, y: top }) => Object.assign(el.style, { left: x + 'px', top: top + 'px' })));
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setTip(null); btn.focus(); } };
    const down = (e: PointerEvent) => { const t = e.target as Node; if (!el.contains(t) && !btn.contains(t)) setTip(null); };
    addEventListener('keydown', key);
    addEventListener('pointerdown', down);
    return () => { stop(); removeEventListener('keydown', key); removeEventListener('pointerdown', down); };
  }, [tip]);
  const baseY = Math.round((y ?? 0) * 4) / 4;
  const lo = Math.max(3, (y ?? 0) - 2);
  const hi = (y ?? 0) + 2;
  const clampExit = (v: number) => Math.min(hi, Math.max(lo, v));
  const [o, setO] = useState<Assumptions>({ ltv: 50, rate: 5, hold: 5, g: 2, exit: clampExit(baseY + 0.25) });
  if (!inc || !price || y == null) return <NoReturns p={p} />;

  const tgt = TARGET_IRR[p.strategy] || 8;
  const r = model(p, o);
  const irr = r.irr == null ? null : r.irr * 100;
  const ok = irr != null && irr >= tgt;
  const m = (v: number) => moneyIn(v, p, settings);
  const cur = shownCurrency(p, settings);
  const cv = (v: number) => convert(v, p.currency, cur);
  const amt = (v: number) => (v < 0 ? '−' : '') + money(Math.abs(v), cur);
  const signed = (v: number) => (v < 0 ? '−' : '+') + money(Math.abs(v), cur);
  const perArea = p.size_sqm ? moneyFull(cv(price) / areaIn(p.size_sqm, settings), cur) : null;
  const caseName = scen ? SCEN[scen][0] + ' case' : 'Your case';
  const need = p.asset_class === 'hotels' ? 1.4 : 1.25;
  const eIrr = solveExit(p, o, (x) => (x.irr ?? -1) * 100, tgt);
  const set = (k: keyof Assumptions) => (e: { target: { value: string } }) => { setScen(null); setO((c) => ({ ...c, [k]: Number(e.target.value) })); };
  const pick = (k: string) => { const [, g, dx] = SCEN[k]; setScen(k); setO((c) => ({ ...c, g, exit: clampExit(baseY + dx) })); };
  const toggleTip = (k: string) => setTip((t) => (t === k ? null : k));

  const E = cv(r.equity), R = cv(r.inc), S = cv(r.sale), gain = R + S - E;
  const rows = [
    { k: 'in', l: 'You put in', t: 'You put in', a: 0, b: -E, v: amt(-E), d: 'Your cash on day one: price and buying costs, less the loan.' },
    { k: 'rent', l: 'Rent after interest', t: 'Rent after interest', a: -E, b: -E + R, v: signed(R), d: `${o.hold} years of rent, after paying the loan interest.` },
    { k: 'sale', l: 'Sale, after the loan', t: 'Sale, after repaying the loan', a: -E + R, b: -E + R + S, v: signed(S), d: `Sold at a ${o.exit.toFixed(2)}% exit yield, less 2% selling costs and the loan.` },
    { k: 'gain', l: gain >= 0 ? 'Profit' : 'Loss', t: gain >= 0 ? 'Profit' : 'Loss', a: 0, b: gain, v: amt(gain), d: gain >= 0 ? 'What you end up with above the cash you put in.' : 'What you end up short of the cash you put in.' },
  ];
  const ends = rows.flatMap((w) => [w.a, w.b]);
  const span = Math.max(...ends) - Math.min(...ends) || 1;
  const room = Math.max(...rows.map((w) => w.v.length)) * 8 + 14;
  const pad = (span * room) / Math.max(pw - 2 * room, 80);
  const d0 = Math.min(...ends) - pad, d1 = Math.max(...ends) + pad;
  const X = (v: number) => ((v - d0) / (d1 - d0)) * 100;
  const raw = (d1 - d0) / 5, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= raw) ?? raw;
  const ticks: number[] = [];
  for (let t = Math.ceil(d0 / step) * step; t <= d1; t += step) if (X(t) > 7 && X(t) < 93) ticks.push(Math.abs(t) < step / 1e6 ? 0 : t);
  const cases = Object.entries(SCEN).map(([k, [nm, g, dx]]) => [nm, model(p, { ...o, g, exit: clampExit(baseY + dx) })] as const);
  const here: Record<string, string> = {
    irr: o.ltv && r.uirr != null && irr != null ? `Borrowing ${o.ltv}% at ${o.rate.toFixed(2)}% ${irr >= r.uirr * 100 ? 'adds' : 'takes away'} ${Math.abs(irr - r.uirr * 100).toFixed(1)} points: ${(r.uirr * 100).toFixed(1)}% without a loan.` : 'With no loan, the return is the same as the property’s own return.',
    mult: `Over ${o.hold} years here.`,
    equity: `${m(r.equity)} here, with ${o.ltv}% borrowed.`,
    exit: `This case assumes ${o.exit.toFixed(2)}%; the asset is bought at ${pct(y)}.`,
  };
  const term = (k: string, label = RT_TERMS[k][0]) => (
    <button type="button" className="rt-term" ref={(el) => { btns.current[k] = el; }} aria-expanded={tip === k} aria-controls="rt-card" onClick={() => toggleTip(k)}>{label}</button>
  );

  return (
    <section className="returns rt" id="returns" data-slug={p.slug}>
      <h2>Returns on your terms</h2>
      <p className="rt-lead">
        <span>Yield after buying costs <b>{pct(afterCosts(p))}</b> (quoted {pct(y)})</span>
        {perArea && <span>Price per {areaName(settings)} <b>{perArea}</b></span>}
      </p>
      <p className="rt-ans" aria-live="polite">
        {irr == null ? 'No return can be worked out on these assumptions.'
          : `An estimated ${irr.toFixed(1)}% a year on your money after the loan, ${Math.abs(irr - tgt).toFixed(1)} points ${ok ? 'above' : 'below'} the ${tgt}% a ${labelOf(STRATEGIES, p.strategy).toLowerCase()} investment usually aims for.`}
      </p>
      <p className="rt-asm">
        {caseName}: rent grows {o.g.toFixed(2)}% a year and you sell after {o.hold} years at a {o.exit.toFixed(2)}% exit yield, {o.ltv ? `with ${o.ltv}% borrowed at a fixed ${o.rate.toFixed(2)}%, interest only` : 'with no loan'}.
      </p>
      <div className="rt-ctl">
        <div className="seg" role="group" aria-label="Case">
          {Object.entries(SCEN).map(([k, v]) => <button key={k} type="button" aria-pressed={scen === k} onClick={() => pick(k)}>{v[0]}</button>)}
        </div>
        <button type="button" className="rt-tog" aria-expanded={open} aria-controls={`rt-work-${p.slug}`} onClick={() => setOpen((v) => !v)}>Test your own assumptions</button>
      </div>
      <div className="rt-work" id={`rt-work-${p.slug}`} hidden={!open}>
        <div className="inputs">
          <label><span>Loan to value <output>{o.ltv}%</output></span><input type="range" min={0} max={65} step={5} value={o.ltv} onChange={set('ltv')} /></label>
          <label><span>Interest rate <output>{o.rate.toFixed(2)}%</output></span><input type="range" min={2} max={9} step={0.25} value={o.rate} onChange={set('rate')} /></label>
          <label><span>Hold period <output>{o.hold} years</output></span><input type="range" min={3} max={10} step={1} value={o.hold} onChange={set('hold')} /></label>
          <label><span>Rent growth a year <output>{o.g.toFixed(2)}%</output></span><input type="range" min={-2} max={5} step={0.25} value={o.g} onChange={set('g')} /></label>
          <label><span>Exit yield <output>{o.exit.toFixed(2)}%</output></span><input type="range" min={lo.toFixed(1)} max={hi.toFixed(1)} step={0.25} value={o.exit} onChange={set('exit')} /></label>
        </div>
        <dl className="rt-sec" aria-live="polite">
          <div><dt data-kf-t="1">Unlevered IRR</dt><dd>{r.uirr == null ? 'n/a' : (r.uirr * 100).toFixed(1) + '%'}</dd><small>The return before borrowing</small></div>
          <div className={r.dscr != null && r.dscr < need ? 'bad' : ''}><dt data-kf-t="1">Interest cover</dt><dd>{r.dscr == null ? 'No loan' : r.dscr.toFixed(2) + '×'}</dd><small>{r.dscr == null ? 'Nothing for a lender to test' : `Lenders usually ask for at least ${need}×${p.asset_class === 'hotels' ? ' for a hotel' : ''}`}</small></div>
        </dl>
      </div>
      <figure className="rt-fig">
        <h3>From your cash to the profit</h3>
        <p className="rt-fsub">{caseName}, over {o.hold} years. <span className="rt-hov">Hover or tab through the bars for detail.</span><span className="rt-tap">Tap a bar for detail.</span></p>
        <div className="rt-wf" ref={plot}>
          <div className="rt-axis" aria-hidden="true">
            {ticks.map((t) => <span key={t} className={t === 0 ? 'zero' : ''} style={{ left: `${X(t)}%` }}><b>{t === 0 ? money(0, cur) : signed(t)}</b></span>)}
            <span className="zero" style={{ left: `${X(0)}%` }} />
          </div>
          {rows.map((w, i) => (
            <div key={w.k} className={`rt-row k-${w.k}${hot && hot !== w.k ? ' dim' : ''}`} tabIndex={0} role="img" aria-label={`${w.l}: ${w.v}. ${w.d}`}
              onPointerDown={(e) => { touch.current = e.pointerType !== 'mouse'; }}
              onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHot(w.k); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHot(null); }}
              onClick={() => { if (touch.current) setHot((h) => (h === w.k ? null : w.k)); }}
              onFocus={() => { if (!touch.current) setHot(w.k); }} onBlur={() => { if (!touch.current) setHot(null); }}>
              <span className="rt-l">{w.l}</span>
              <span className="rt-p">
                <i className="rt-bar" ref={(el) => { bars.current[w.k] = el; }} style={{ left: `${X(drawn ? Math.min(w.a, w.b) : w.a)}%`, width: drawn ? `max(1px, ${Math.abs(X(w.b) - X(w.a))}%)` : 0 }} />
                <b className={`rt-v ${w.b < w.a ? 'neg' : 'pos'}`} style={{ left: `${X(drawn ? w.b : w.a)}%` }}>{w.v}</b>
                {i < 2 && <em className="rt-conn" style={{ left: `${X(w.b)}%` }} />}
              </span>
            </div>
          ))}
          {hot && (() => { const w = rows.find((x) => x.k === hot)!; return (
            <div className="rt-tipbox" ref={box} aria-hidden="true"><b>{w.t}, {w.v.replace(/^\+/, '')}</b>{w.d}</div>
          ); })()}
        </div>
        <details className="rt-tbl">
          <summary>Show as a table</summary>
          <table>
            <thead><tr><th scope="col">Case</th><th scope="col">A year on your money</th><th scope="col" className="cb">Comes back</th><th scope="col">Profit</th><th scope="col">Multiple</th></tr></thead>
            <tbody>
              {cases.map(([nm, c]) => <tr key={nm}><th scope="row">{nm}</th><td>{c.irr == null ? 'n/a' : (c.irr * 100).toFixed(1) + '%'}</td><td className="cb">{m(c.inc + c.sale)}</td><td>{m(c.inc + c.sale - c.equity)}</td><td>{c.multiple.toFixed(2)}×</td></tr>)}
            </tbody>
          </table>
        </details>
      </figure>
      <dl className="rt-facts" aria-live="polite">
        <div>
          <dt data-kf-t="1">Levered IRR<button type="button" className="rt-info" ref={(el) => { btns.current.irr = el; }} aria-label="What levered IRR means" aria-expanded={tip === 'irr'} aria-controls="rt-card" onClick={() => toggleTip('irr')}><InfoIcon /></button></dt>
          <dd>{irr == null ? 'n/a' : irr.toFixed(1) + '%'}</dd><small>A year on your cash, after the loan</small>
        </div>
        <div><dt data-kf-t="1">{term('mult')}</dt><dd>{r.multiple.toFixed(2)}×</dd><small>Each 1 you put in returns {r.multiple.toFixed(2)} over {o.hold} years</small></div>
        <div><dt data-kf-t="1">{term('equity')}</dt><dd>{m(r.equity)}</dd><small>Price and buying costs, less the loan</small></div>
        <div><dt data-kf-t="1">{term('exit', `Exit yield for ${tgt}%`)}</dt><dd>{eIrr == null ? 'Out of reach' : eIrr.toFixed(2) + '%'}</dd><small>{o.exit.toFixed(2)}% assumed; bought at {pct(y)}</small></div>
      </dl>
      {tip && (
        <div className="rt-card" id="rt-card" role="dialog" aria-label={RT_TERMS[tip][0]} ref={card}>
          <h4>{RT_TERMS[tip][0]}</h4><p>{RT_TERMS[tip][1]}</p><p>{here[tip]}</p>
        </div>
      )}
      <p className="note">Estimates on the assumptions shown, not a forecast or investment advice. Interest-only loan, {p.buying_costs_pct}% buying costs and 2% selling costs. Sample data.</p>
    </section>
  );
}

function NoReturns({ p }: { p: Property }) {
  const miss = (['net_income', 'asking_price'] as const).filter((k) => !p[k]);
  return (
    <section className="returns noret" id="returns" data-slug={p.slug}>
      <h2>Returns on your terms</h2>
      <p className="stress">
        The records do not give the {miss.map((k) => (k === 'net_income' ? 'net income' : 'asking price')).join(' or the ')} for {p.confidential ? p.ref : p.name}, so no return can be worked out from them. Ask your advisor for the figures.
      </p>
    </section>
  );
}

const toAskAi = (q?: string) => window.dispatchEvent(new CustomEvent('kf:ask', { detail: { q } }));

const QA_HINTS = ['Ask anything in this record, for example: how much is vacant?', 'For example: how much is vacant?', 'How much is vacant?'];

function Ask({ p, onTab }: { p: Property; onTab: (k: TabKey) => void }) {
  const { settings, mandate, ndas } = usePortal();
  const [hint, qaRef] = useFitHint(QA_HINTS);
  const ctx = useMemo(() => ({ mandate, nda: !!ndas[p.slug] }), [mandate, ndas, p.slug]);
  const [q, setQ] = useState('');
  const [asked, setAsked] = useState<{ q: string; a: Answer } | null>(null);
  const suggestions = useMemo(() => qaSuggest(p, settings, ctx), [p, settings, ctx]);
  const ans = useMemo(() => (asked ? askAsset(p, asked.q, settings, ctx) : null), [asked, p, settings, ctx]);
  const run = (question: string) => {
    const text = question.trim();
    if (!text) return;
    const a = askAsset(p, text, settings, ctx);
    setAsked({ q: text, a });
    if (a.auto && a.ai) toAskAi(a.ai);
  };
  const submit = (e: FormEvent) => { e.preventDefault(); run(q); };
  const enquire = () => window.dispatchEvent(new CustomEvent('kf:dialog', { detail: { name: 'enquire', slug: p.slug } }));
  return (
    <section className="qa">
      <h2>Ask about this investment</h2>
      <form onSubmit={submit}>
        <label className="sr" htmlFor="qa">Your question</label>
        <input id="qa" name="q" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} placeholder={hint} ref={qaRef} />
        <button className="btn ghost">Ask</button>
      </form>
      <p className="eg"><span>Try</span>{suggestions.map((e) => <button key={e} className="link" onClick={() => { setQ(e); run(e); }}>{e}</button>)}</p>
      <div id="qaout" aria-live="polite">
        {asked && ans && (
          <div className="ans" data-kind={ans.auto ? 'ai' : ans.miss ? 'miss' : ans.rows ? 'rows' : 'text'}>
            <b>{asked.q}</b>
            <p>{ans.text}</p>
            {ans.rows && (
              <ul className="ansrows">
                {ans.rows.map(([l, v], i) => (l ? <li key={i}><span>{l}</span><strong>{v}</strong></li> : <li key={i} className="plain">{v}</li>))}
              </ul>
            )}
            {ans.after && <p className="after">{ans.after}</p>}
            {(ans.ai || ans.tab || ans.next || ans.miss) && (
              <span className="ansact">
                {ans.ai && <button type="button" className="btn ghost" onClick={() => toAskAi(ans.auto ? undefined : ans.ai)}>{ans.aiLabel ?? 'Ask AI'}</button>}
                {ans.next && <button type="button" className="btn ghost" onClick={() => { setQ(ans.next!); run(ans.next!); }}>{ans.nextLabel ?? ans.next}</button>}
                {ans.tab && <button type="button" className="btn ghost" onClick={() => onTab(ans.tab!)}>{ans.tabLabel ?? 'Open'}</button>}
                {ans.miss && <button type="button" className="btn ghost" onClick={enquire}>Send this question to the advisor</button>}
              </span>
            )}
            {ans.source && <small>{ans.auto ? 'The answer appears in the Ask AI panel.' : `Source: ${ans.source}`}</small>}
          </div>
        )}
      </div>
    </section>
  );
}

