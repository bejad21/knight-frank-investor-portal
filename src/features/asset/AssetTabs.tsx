'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import place from '@/data/place.json';
import { usePortal } from '@/features/shell/portal';
import { STRATEGIES, SECTORS, labelOf } from '@/lib/domain';
import { askAsset, qaSuggest, type Answer } from '@/lib/ask';
import { facts } from '@/lib/facts';
import { LONG, date, kind, tenureOf } from '@/lib/format';
import { cap } from '@/lib/mandate';
import { afterCosts, moneyIn, pct, sqm } from '@/lib/money';
import { SCEN, TARGET_IRR, model, solveExit, type Assumptions } from '@/lib/returns';
import { fit } from '@/lib/search';
import { specOf, type SpecChart } from '@/lib/specifics';
import type { Property } from '@/lib/types';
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
const isLatin = (s?: string) => !/[^\p{Script=Latin}\p{N}\p{P}\p{S}\p{Z}]/u.test(s || '');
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
  return (
    <section className="tabsx" aria-label={`More about ${p.name}`}>
      <div className="tablist" role="tablist" aria-label="More about this investment">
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

function Area({ p }: { p: Property }) {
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
            <small>{rail && rail.km != null ? `${rail.name && isLatin(rail.name) ? rail.name + '. ' : ''}${rail.within1 ? rail.within1 + ' within 1 km' : 'None within 1 km'}` : 'The map service did not answer'}</small>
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

const HEAD_ORDER: Record<string, string[]> = { core: ['uirr', 'irr', 'mult'], core_plus: ['uirr', 'irr', 'mult'], value_add: ['irr', 'mult', 'uirr'], opportunistic: ['irr', 'mult', 'uirr'] };
const HEAD: Record<string, [string, string]> = {
  irr: ['Levered IRR', 'return on your equity, after the loan'],
  uirr: ['Unlevered IRR', 'return with no loan'],
  mult: ['Equity multiple', 'cash back for each 1 put in'],
  coc: ['Cash yield, year 1', 'income after interest, on equity'],
};

const OkIcon = () => <svg className="ic" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" /><path d="m5.2 8.2 2 2 3.6-4" /></svg>;
const WarnIcon = () => <svg className="ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.3 14.5 13.5h-13Z" /><path d="M8 6.6v3.1M8 11.5v.1" /></svg>;

/** The returns calculator: scenario, assumptions, verdict, outputs, lender test and a sensitivity grid. */
function Returns({ p }: { p: Property }) {
  const { settings, mandate } = usePortal();
  const { net_income: inc, asking_price: price, yield_pct: y } = p;
  const [scen, setScen] = useState<string | null>('base');
  const baseY = Math.round((y ?? 0) * 4) / 4;
  const lo = Math.max(3, (y ?? 0) - 2);
  const hi = (y ?? 0) + 2;
  const clampExit = (v: number) => Math.min(hi, Math.max(lo, v));
  const [o, setO] = useState<Assumptions>({ ltv: 50, rate: 5, hold: 5, g: 2, exit: clampExit(baseY + 0.25) });
  if (!inc || !price || y == null) return <NoReturns p={p} />;

  const tgt = TARGET_IRR[p.strategy] || 8;
  const r = model(p, o);
  const f = (v: number | null) => (v == null ? 'n/a' : (v * 100).toFixed(1) + '%');
  const ok = r.irr != null && r.irr * 100 >= tgt;
  const mand = y >= mandate.y;
  const fm = fit(p, mandate);
  const name = scen ? SCEN[scen][0].toLowerCase() + ' case' : 'case you set';
  const need = p.asset_class === 'hotels' ? 1.4 : 1.25;
  const dyMin = p.asset_class === 'hotels' ? 10 : 8;
  const dOk = r.dscr == null ? null : r.dscr >= need;
  const yOk = r.dy == null ? null : r.dy >= dyMin;
  const tot = r.inc + r.sale;
  const mx = Math.max(tot, r.equity, 1);
  const eIrr = solveExit(p, o, (m) => (m.irr ?? -1) * 100, tgt);
  const set = (k: keyof Assumptions) => (e: { target: { value: string } }) => { setScen(null); setO((c) => ({ ...c, [k]: Number(e.target.value) })); };
  const pick = (k: string) => { const [, g, dx] = SCEN[k]; setScen(k); setO((c) => ({ ...c, g, exit: clampExit(baseY + dx) })); };
  const stress = eIrr == null ? 'bad' : eIrr >= o.exit ? 'good' : 'warn';
  const exits = [-0.5, -0.25, 0, 0.25, 0.5].map((d) => o.exit + d);
  const growths = [o.g - 1, o.g, o.g + 1];
  const order = HEAD_ORDER[p.strategy] || HEAD_ORDER.core;
  const val: Record<string, string> = { irr: f(r.irr), uirr: f(r.uirr), mult: r.multiple.toFixed(2) + '×' };

  return (
    <section className="returns" id="returns" data-slug={p.slug}>
      <h2>Returns on your terms</h2>
      <p className="verdict" aria-live="polite">
        {cap(name)}, held for {o.hold} years.{' '}
        <span className={`chip2 ${ok ? 'good' : 'low'}`}>{ok ? <OkIcon /> : <WarnIcon />}{ok ? 'Above' : 'Below'} the {tgt}% target</span>{' '}
        <span className={`chip2 ${mand ? 'good' : 'low'}`}>{mand ? <OkIcon /> : <WarnIcon />}{mand ? 'Meets' : 'Below'} your {mandate.y}% minimum yield</span>{' '}
        <span className={`chip2 ${fm.miss.length ? 'low' : 'good'}`}>{fm.miss.length ? <WarnIcon /> : <OkIcon />}{`Meets ${fm.met} of 5 mandate points`}</span>
      </p>
      <div className="ctl">
        <div className="seg" role="group" aria-label="Scenario">
          {Object.entries(SCEN).map(([k, v]) => <button key={k} type="button" aria-pressed={scen === k} onClick={() => pick(k)}>{v[0]}</button>)}
        </div>
        <details className="adj">
          <summary>Adjust the assumptions</summary>
          <div className="inputs">
            <label><span>Loan to value <output>{o.ltv}%</output></span><input type="range" min={0} max={65} step={5} value={o.ltv} onChange={set('ltv')} /></label>
            <label><span>Interest rate <output>{o.rate.toFixed(2)}%</output></span><input type="range" min={2} max={9} step={0.25} value={o.rate} onChange={set('rate')} /></label>
            <label><span>Hold <output>{o.hold} years</output></span><input type="range" min={3} max={10} step={1} value={o.hold} onChange={set('hold')} /></label>
            <label><span>Income growth a year <output>{o.g.toFixed(2)}%</output></span><input type="range" min={-2} max={5} step={0.25} value={o.g} onChange={set('g')} /></label>
            <label><span>Exit yield <output>{o.exit.toFixed(2)}%</output></span><input type="range" min={lo.toFixed(1)} max={hi.toFixed(1)} step={0.25} value={o.exit} onChange={set('exit')} /></label>
            <TargetPrice p={p} />
          </div>
        </details>
      </div>
      <dl className="out" aria-live="polite">
        {order.map((k, i) => <div key={k} className={i === 0 ? 'first' : ''}><dt>{HEAD[k][0]}</dt><dd>{val[k]}</dd><small>{HEAD[k][1]}</small></div>)}
        <div className="yl"><dt>Yield</dt><dd>{pct(y)}</dd><small>quoted, {pct(afterCosts(p))} after buying costs</small></div>
      </dl>
      <p className={`stress ${stress}`} aria-live="polite">
        <Sic k="target" />
        <span>
          {eIrr == null ? `Even at the lowest exit yield tested the levered return stays below ${tgt}%, so this price does not reach the target on these assumptions.`
            : eIrr >= o.exit ? <>To still reach {tgt}%, the exit yield can rise to <b>{eIrr.toFixed(2)}%</b>: <b>{(eIrr - o.exit).toFixed(2)} points</b> of headroom over the {o.exit.toFixed(2)}% you assumed.</>
              : <>To reach {tgt}%, the exit yield would need to fall to <b>{eIrr.toFixed(2)}%</b>, which is <b>{(o.exit - eIrr).toFixed(2)} points</b> below the {o.exit.toFixed(2)}% you assumed.</>}
        </span>
      </p>
      <div className="rflow">
        <p className="fcap">Where the return comes from</p>
        <div className="rf-bar" aria-hidden="true">
          <div className="rbar">
            <i className="inc" style={{ width: `${Math.max(0, (r.inc / mx) * 100)}%` }} />
            <i className="sal" style={{ width: `${Math.max(0, (r.sale / mx) * 100)}%` }} />
            <em style={{ left: `${(r.equity / mx) * 100}%` }}><span>Equity in <b>{moneyIn(r.equity, p, settings)}</b></span></em>
          </div>
        </div>
        <p className="lg rf-lg"><span><i className="inc" />Income <b>{moneyIn(r.inc, p, settings)}</b></span><span><i className="sal" />Sale <b>{moneyIn(r.sale, p, settings)}</b></span></p>
        <p className="rf-note" aria-live="polite">
          Over {o.hold} years you collect {moneyIn(r.inc, p, settings)} of income after interest, and the sale adds {moneyIn(r.sale, p, settings)} after 2% selling costs and repaying the loan. You put in {moneyIn(r.equity, p, settings)}.{' '}
          {r.sale > r.inc ? `${Math.round((r.sale / tot) * 100)}% of what comes back arrives at the sale, so the exit yield matters most.` : 'Most of what comes back is income.'}
        </p>
      </div>
      <details className="adj lendsens">
        <summary>Lender test and sensitivity</summary>
        <div className="lend">
          <dl>
            <div><dt>Equity required (incl. costs)</dt><dd>{moneyIn(r.equity, p, settings)}</dd><small>Your cheque, with buying costs</small></div>
            <div className={dOk == null ? '' : dOk ? 'ok' : 'bad'}><dt>Interest cover</dt><dd>{r.dscr == null ? 'No loan' : r.dscr.toFixed(2) + '×'}</dd><small>{dOk == null ? '' : `Lenders ask for ${need}× or more`}</small></div>
            <div className={yOk == null ? '' : yOk ? 'ok' : 'bad'}><dt>Debt yield</dt><dd>{r.dy == null ? 'No loan' : r.dy.toFixed(1) + '%'}</dd><small>{yOk == null ? '' : `Lenders ask for ${dyMin}% or more`}</small></div>
          </dl>
          <p className={r.dscr == null ? '' : dOk && yOk ? 'fine' : 'bad'}>
            {r.dscr == null ? 'With no loan there is nothing for a lender to test.'
              : dOk && yOk ? <><OkIcon />Inside typical institutional lender covenants ({need}× cover and a debt yield of {dyMin}% or more).</>
                : <><WarnIcon />A lender is likely to push back: they usually ask for {need}× cover and a debt yield of {dyMin}% or more for {p.asset_class === 'hotels' ? 'a hotel' : 'this type of asset'}.</>}
          </p>
        </div>
        <p className="fcap">Levered IRR by exit yield and income growth</p>
        <div className="scroll" tabIndex={0} role="region" aria-label="IRR sensitivity">
          <table className="sens">
            <caption className="sr">Levered IRR by exit yield and income growth</caption>
            <thead><tr><th scope="col">Growth \ exit</th>{exits.map((e) => <th key={e} scope="col">{e.toFixed(2)}%</th>)}</tr></thead>
            <tbody>
              {growths.map((g) => (
                <tr key={g}>
                  <th scope="row">{g.toFixed(2)}%</th>
                  {exits.map((e) => { const v = model(p, { ...o, g, exit: e }).irr; return <td key={e} className={`${g === o.g && e === o.exit ? 'base' : ''} ${v != null && v * 100 < tgt ? 'low' : 'good'}`}>{f(v)}</td>; })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">
          The boxed cell is the case you have set. Red cells fall below the {tgt}% target for a {labelOf(STRATEGIES, p.strategy).toLowerCase()} strategy; green cells reach it. {o.hold}-year hold, {o.ltv}% loan at {o.rate.toFixed(2)}%, {p.buying_costs_pct}% buying costs, 2% sale costs. Sample data, not investment advice.
        </p>
      </details>
      <p className="note">Interest-only loan, {p.buying_costs_pct}% buying costs, 2% sale costs. Sample data, not advice.</p>
    </section>
  );
}

/** "Your target yield after buying costs": the price an investor could pay to reach it. */
function TargetPrice({ p }: { p: Property }) {
  const { mandate, settings } = usePortal();
  const [t, setT] = useState(Number(mandate.y.toFixed(1)));
  if (!p.net_income || !p.asking_price) return null;
  const pay = p.net_income / (Math.max(t, 0.1) / 100) / (1 + p.buying_costs_pct / 100);
  const d = (pay / p.asking_price - 1) * 100;
  return (
    <div className="target" data-slug={p.slug}>
      <label htmlFor="ty">Your target yield after buying costs<output id="tyo">{t.toFixed(1)}%</output></label>
      <input type="range" id="ty" min={4} max={11} step={0.1} value={t} onChange={(e) => setT(Number(e.target.value))} />
      <p id="typ" aria-live="polite">
        You could pay <b>{moneyIn(pay, p, settings)}</b>, {Math.abs(d) < 0.5 ? 'in line with the asking price' : `${Math.abs(d).toFixed(0)}% ${d < 0 ? 'below' : 'above'} the asking price`}.
      </p>
    </div>
  );
}

/** Shown when the record has no net income or asking price: the investor can add their own estimate, kept in this browser. */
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

function Ask({ p, onTab }: { p: Property; onTab: (k: TabKey) => void }) {
  const { settings, mandate, ndas } = usePortal();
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
        <input id="qa" name="q" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask anything in this record, for example: how much is vacant?" />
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

