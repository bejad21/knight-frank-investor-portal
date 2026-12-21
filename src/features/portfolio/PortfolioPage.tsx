'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMemo, type ReactNode } from 'react';
import { Dropdown } from '@/features/search/Dropdown';
import dynamic from 'next/dynamic';
import { rowsOf } from '@/features/plus/chart-style';

const PlusChart = dynamic(() => import('@/features/plus/chart').then((m) => m.PlusChart));
import { usePortal } from '@/features/shell/portal';
import { labelOf, REGIONS, SECTORS } from '@/lib/domain';
import { date } from '@/lib/format';
import { kfDate, portfolioPdf } from '@/lib/kfdocs';
import { download } from '@/features/asset/files';
import { pct, portfolioCurrency, portfolioMoney } from '@/lib/money';
import { portfolioModel, type PortfolioModel, type Share } from '@/lib/portfolio';
import { exposureChart, gainChart, ladderChart, sourceChart, twoBarsChart } from './charts';

type Tab = 'perf' | 'lease' | 'exp' | 'mand' | 'hold';
const OK = <svg className="ic" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" /><path d="m5.2 8.2 2 2 3.6-4" /></svg>;
const WARN = <svg className="ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.3 14.5 13.5h-13Z" /><path d="M8 6.6v3.1M8 11.5v.1" /></svg>;
const NAMES: Record<string, string> = { USD: 'US dollars', EUR: 'euros', GBP: 'pounds sterling', AED: 'UAE dirhams', SGD: 'Singapore dollars' };

const short = (n: string) => n.replace('Sample ', '');
const signed = (g: number, d = 0) => (g > 0 ? '+' : '−') + Math.abs(g * 100).toFixed(d) + '%';

/** Portfolio: performance, leases, exposure, mandate and the holdings table. */
export function PortfolioPage() {
  const params = useSearchParams();
  const { saved, mandate, settings, design, toast, logAct, profile } = usePortal();
  const root = design.root;
  const addSlug = params.get('add');
  const m = useMemo(() => portfolioModel(saved, mandate, addSlug), [saved, mandate, addSlug]);
  const pf = (n: number) => portfolioMoney(n, settings);
  const cur = portfolioCurrency(settings);
  const name = NAMES[cur] || cur;
  const tabParam = params.get('tab');
  const TABS: [Tab, string][] = [['perf', 'Performance'], ['lease', 'Income and leases'], ['exp', 'Exposure'], ['mand', 'Your mandate'], ['hold', 'Holdings']];
  const on: Tab = TABS.some(([k]) => k === tabParam) ? (tabParam as Tab) : 'perf';
  const sig = `${cur}|${addSlug}|${mandate.y}`;

  const pdf = () => {
    toast('Preparing your PDF');
    portfolioPdf(portfolioModel(saved, mandate, null), { usd: pf, currencyName: name, who: `${profile.contact}, ${profile.org}` }).then((b) => {
      download('knight-frank-portfolio-report.pdf', b);
      logAct('Downloaded the portfolio report');
      toast('Downloaded. Check your downloads folder');
    });
  };

  return (
    <main id="main" className="wrap portfolio">
      <div className="pfhead">
        <div>
          <h1>{m.H.length} assets, {pf(m.tot)}, yielding {pct((m.inc / m.tot) * 100)} with {m.wault.toFixed(1)} years of income</h1>
          <p className="note">Sample holdings for the sample investor. Values are in {name}.</p>
        </div>
        <div className="pfdl">
          <button className="btn ghost dlbtn" data-pfpdf onClick={pdf}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8M4.5 6.8 8 10.3l3.5-3.5M2.5 13.5h11" /></svg>Download portfolio</button>
          <small>PDF, 3 pages</small>
        </div>
      </div>
      <Ledger m={m} pf={pf} />
      <div className="tablist pftabs" role="tablist" aria-label="Portfolio">
        {TABS.map(([k, t]) => (
          <button key={k} role="tab" id={`pt-${k}`} aria-controls={`pp-${k}`} aria-selected={k === on} tabIndex={k === on ? 0 : -1} data-pt={k}
            onClick={() => history.replaceState(null, '', `${location.pathname}?tab=${k}${addSlug ? '&add=' + addSlug : ''}`)}>{t}</button>
        ))}
      </div>
      <Panel k="perf" on={on}><Perf m={m} pf={pf} sig={sig} /></Panel>
      <Panel k="lease" on={on}><Leases m={m} pf={pf} sig={sig} /></Panel>
      <Panel k="exp" on={on}><Exposure m={m} sig={sig} addSlug={addSlug} /></Panel>
      <Panel k="mand" on={on}><MandateTab m={m} y={mandate.y} root={root} /></Panel>
      <Panel k="hold" on={on}><Holdings m={m} pf={pf} y={mandate.y} name={name} /></Panel>
    </main>
  );
}

function Panel({ k, on, children }: { k: Tab; on: Tab; children: ReactNode }) {
  return <div className="pfp" role="tabpanel" id={`pp-${k}`} aria-labelledby={`pt-${k}`} hidden={k !== on}>{children}</div>;
}

function Ledger({ m, pf }: { m: PortfolioModel; pf: (n: number) => string }) {
  const c = !!m.cand;
  const top3After = c ? ([...m.H.map((h) => h.valuation_usd), m.add].sort((a, b) => b - a).slice(0, 3).reduce((a, v) => a + v, 0) / m.nTot) * 100 : 0;
  return (
    <dl className="ledger">
      <div><dt>Cost</dt><dd>{pf(m.cost)}</dd></div>
      <div><dt>Value today</dt><dd>{pf(m.tot)}{c ? <small>to {pf(m.nTot)}</small> : <small>{m.tot >= m.cost ? '+' : '−'}{Math.abs((m.tot / m.cost - 1) * 100).toFixed(1)}% on cost</small>}</dd></div>
      <div><dt>Income yield</dt><dd>{((m.inc / m.tot) * 100).toFixed(1)}%{c ? <small>to {((m.nInc / m.nTot) * 100).toFixed(1)}%</small> : <small>{((m.inc / m.cost) * 100).toFixed(1)}% on cost</small>}</dd></div>
      <div><dt>Average income term</dt><dd>{m.wault.toFixed(1)} years{c && <small>to {m.nWault.toFixed(1)}</small>}</dd></div>
      <div><dt>Largest three</dt><dd>{(m.top3 * 100).toFixed(0)}%{c ? <small>to {top3After.toFixed(0)}%</small> : <small>of the value</small>}</dd></div>
    </dl>
  );
}

function Perf({ m, pf, sig }: { m: PortfolioModel; pf: (n: number) => string; sig: string }) {
  const mg = Math.max(...m.H.map((h) => Math.abs(h.gain)));
  const pos = Math.max(m.cap, 0);
  const w = (m.cum / (m.cum + pos)) * 100;
  const best = m.byGain[0], worst = m.byGain[m.byGain.length - 1];
  return (
    <section id="pf-perf" className="pf">
      <h2 className="sr">Performance</h2>
      <p className="lede">{m.perfText}</p>
      <div className="two">
        <div>
          <h3>Change in value since purchase</h3>
          <PlusChart kfc="gain" h={rowsOf(m.byGain.length)} sig={sig} option={(w) => gainChart(m, pf, w)}>
            <ul className="div" aria-label="Change in value since purchase">
              {m.byGain.map((h) => <li key={h.id} className={h.gain < 0 ? 'neg' : ''}><span>{short(h.name)}</span><span className="dv" aria-hidden="true"><i style={{ width: `${(Math.abs(h.gain) / mg) * 50}%` }} /></span><b>{signed(h.gain)}</b></li>)}
            </ul>
          </PlusChart>
        </div>
        <div>
          <h3>Where the return came from</h3>
          <PlusChart kfc="source" h={60} sig={sig} option={(w) => sourceChart(m, pf, w)}>
            <div className="sbar" role="img" aria-label="Income and change in value"><i className="t-ink" style={{ width: `${w}%` }} /><i className="t-red" style={{ width: `${(pos / (m.cum + pos)) * 100}%` }} /></div>
          </PlusChart>
          <p className="lg"><span><i className="t-ink" />Income received, about <b>{pf(m.cum)}</b></span><span><i className="t-red" />Change in value, <b>{m.cap >= 0 ? '+' : '−'}{pf(Math.abs(m.cap))}</b></span></p>
          <p className="note">Income is estimated as today&apos;s net income for each year held, so treat it as a guide. Cost {pf(m.cost)}, value {pf(m.tot)}.</p>
          <dl className="mini">
            <div><dt>Return since purchase</dt><dd>{(((m.tot - m.cost + m.cum) / m.cost) * 100).toFixed(1)}%</dd><small>income plus change in value, on cost</small></div>
            <div><dt>Best performer</dt><dd className="up">+{(best.gain * 100).toFixed(0)}%</dd><small>{short(best.name)}</small></div>
            <div><dt>Weakest</dt><dd className={worst.gain < 0 ? 'down' : ''}>{worst.gain < 0 ? '−' : '+'}{Math.abs(worst.gain * 100).toFixed(0)}%</dd><small>{short(worst.name)}</small></div>
          </dl>
        </div>
      </div>
    </section>
  );
}

function Leases({ m, pf, sig }: { m: PortfolioModel; pf: (n: number) => string; sig: string }) {
  const lmx = Math.max(...m.ladder.map((x) => x[1]));
  const rows = m.sector.map((r) => ({ label: r.label, v: r.now, i: ((m.incBy[r.k] || 0) / m.inc) * 100 }));
  return (
    <section id="pf-lease" className="pf">
      <h2 className="sr">Income and leases</h2>
      <p className="lede"><b>{(m.by2030 * 100).toFixed(0)}%</b> of your income is due to end by 2030. {m.firstName} is the first, in {m.firstYear}. The average term is {m.wault.toFixed(1)} years.</p>
      <div className="two">
        <div>
          <h3>Income by the year its lease ends</h3>
          <PlusChart kfc="ladder" h={250} sig={sig} option={() => ladderChart(m, pf)}>
            <div className="col" role="img" aria-label="Income by lease end year">
              {m.ladder.map(([y, v]) => <div key={y} className={parseInt(y) <= 2030 ? 'soon' : ''}><b>{((v / m.inc) * 100).toFixed(0)}%</b><i style={{ height: `${(v / lmx) * 100}%` }} /><span>{y}</span></div>)}
            </div>
          </PlusChart>
          <p className="note">Red marks income that ends by 2030. Dates are the end of the main lease in each holding.</p>
        </div>
        <div>
          <h3>Where income comes from, against where the money is</h3>
          <PlusChart kfc="twobars" h={rowsOf(rows.length) + 8} sig={sig} option={() => twoBarsChart(rows)}>
            <ul className="two-bars">
              {m.sector.map((r) => { const ip = ((m.incBy[r.k] || 0) / m.inc) * 100; return <li key={r.k}><span>{r.label}</span><span className="tb"><i style={{ width: `${r.now}%` }} title="Value" /><i className="r" style={{ width: `${ip}%` }} title="Income" /></span><b>{r.now.toFixed(0)}% <small>{ip.toFixed(0)}%</small></b></li>; })}
            </ul>
          </PlusChart>
          <p className="lg"><span><i className="t-ink" />Share of value</span><span><i className="t-red" />Share of income</span></p>
        </div>
      </div>
    </section>
  );
}

function Bars({ title, rows, sub, cand, sig }: { title: string; rows: Share[]; sub?: string; cand: boolean; sig: string }) {
  const mx = Math.max(...rows.map((r) => Math.max(r.now, r.after)));
  return (
    <section className="exp">
      <h2>{title}</h2>
      {sub && <p className="sub">{sub}</p>}
      <PlusChart kfc="exp" h={rowsOf(rows.length) + (cand ? 28 : 0)} sig={sig + title} option={() => exposureChart(rows, cand)}>
        <ul>
          {rows.map((r) => (
            <li key={r.k}><span>{r.label}</span><span className="bt" aria-hidden="true"><i style={{ width: `${((r.now / mx) * 100).toFixed(1)}%` }} />{cand && <em style={{ width: `${((r.after / mx) * 100).toFixed(1)}%` }} />}</span><b>{r.now.toFixed(0)}%{cand && <small> to {r.after.toFixed(0)}%</small>}</b></li>
          ))}
        </ul>
      </PlusChart>
    </section>
  );
}

function Exposure({ m, sig, addSlug }: { m: PortfolioModel; sig: string; addSlug: string | null }) {
  const cand = !!m.cand;
  const pick = (v: string) => history.replaceState(null, '', `${location.pathname}?tab=exp${v ? '&add=' + v : ''}`);
  return (
    <section id="pf-exp" className="pf">
      <h2 className="sr">Exposure</h2>
      <div className="with">
        <label>See how an investment changes this</label>
        <Dropdown name="See how an investment changes this" value={addSlug ?? ''} onChange={pick}
          choices={[['', m.mine.length ? 'Choose from your shortlist' : 'Your shortlist is empty'], ...m.mine.map((p) => [p.slug, p.name] as const)]} />
        {cand && <button className="link" data-padd data-padd-clear onClick={() => pick('')}>Clear</button>}
      </div>
      {m.sentence ? <p className="sentence" role="status">{m.sentence}</p> : <p className="lede">Share of value by region, sector and currency. Choose an investment from your shortlist to see how it would change these.</p>}
      <div className="three">
        <Bars title="By region" rows={m.region} cand={cand} sig={sig} />
        <Bars title="By sector" rows={m.sector} cand={cand} sig={sig} />
        <Bars title="By currency" rows={m.currency} sub="Currency each holding is valued in, as sample data" cand={cand} sig={sig} />
      </div>
      <section className="exp conc">
        <h2>How concentrated</h2>
        <dl>
          <div><dt>Largest holding</dt><dd>{((m.top[0].valuation_usd / m.tot) * 100).toFixed(0)}%{cand && <small> to {(m.nTop * 100).toFixed(0)}%</small>}</dd><small>{short(m.top[0].name)}</small></div>
          <div><dt>Largest three</dt><dd>{(m.top3 * 100).toFixed(0)}%</dd><small>of the value</small></div>
          <div><dt>Equal-sized holdings</dt><dd>{(1 / m.hhi).toFixed(1)}</dd><small>the spread of {m.H.length}, as if all were the same size</small></div>
        </dl>
      </section>
    </section>
  );
}

function MandateTab({ m, root }: { m: PortfolioModel; y: number; root: string }) {
  return (
    <section id="pf-mand" className="pf">
      <h2 className="sr">Against your mandate</h2>
      <div className="mhd">
        <p className="lede">{m.mandateText}. <Link className="link" href={`${root}/shortlist?tab=mand`}>Change your mandate</Link></p>
        <p className={`mq ${m.mandOn === 4 ? 'ok' : 'gap'}`}><b>{m.mandOn}</b> of 4 measures on target</p>
      </div>
      <ul className="mrows">
        <li className="mh"><span>Measure</span><span className="n">Your portfolio</span><span className="g">Your mandate</span><span className="s" /><span className="w" /></li>
        {m.mandRows.map((r) => (
          <li key={r.t} className={r.ok ? 'ok' : 'gap'}>
            <span className="t">{r.t}</span><span className="n">{r.now}</span><span className="g">{r.goal}</span>
            <span className="s"><span className={`pill ${r.ok ? 'ok' : 'gap'}`}>{r.ok ? OK : WARN}{r.ok ? 'On target' : 'Gap'}</span></span>
            <span className="w">{r.why}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Holdings({ m, pf, y, name }: { m: PortfolioModel; pf: (n: number) => string; y: number; name: string }) {
  return (
    <section id="pf-hold" className="pf">
      <h2 className="sr">Holdings</h2>
      <p className="tkey"><i aria-hidden="true" />Marked cells need a look: value or return below cost, yield under your {y}% minimum, or a lease ending within 4 years.</p>
      <div className="scroll" tabIndex={0} role="region" aria-label="Holdings">
        <table className="tbl">
          <thead><tr><th scope="col">Holding</th><th scope="col">Region</th><th scope="col">Asset class</th><th scope="col" className="n">Cost</th><th scope="col" className="n">Value</th><th scope="col" className="n">Change</th><th scope="col" className="n">Net income</th><th scope="col" className="n">Yield</th><th scope="col" className="n">Return a year</th><th scope="col">Lease to</th></tr></thead>
          <tbody>
            {m.H.map((h) => (
              <tr key={h.id}>
                <th scope="row"><span className="cell"><span><b>{h.name}</b><small>{h.country}, held {h.held.toFixed(1)} years</small></span></span></th>
                <td>{labelOf(REGIONS, h.region)}</td><td>{labelOf(SECTORS, h.asset_class)}</td>
                <td className="n">{pf(h.acquisition_price_usd)}</td><td className="n">{pf(h.valuation_usd)}</td>
                <td className={`n ${h.gain < 0 ? 'down flag' : ''}`}>{signed(h.gain)}</td>
                <td className="n">{pf(h.net_income_usd)}</td>
                <td className={`n y ${h.yov * 100 < y ? 'flag' : ''}`}>{pct(h.yov * 100)}</td>
                <td className={`n ${h.tr < 0 ? 'down flag' : ''}`}>{pct(h.tr * 100)}</td>
                <td className={h.left < 4 ? 'flag' : ''}>{date(h.lease_expiry, { month: 'short', year: 'numeric' })}<small className="left">{h.left.toFixed(1)} years</small></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">Return a year is income plus the change in value, as a share of cost, spread over the years held. A simple guide, not an internal rate of return. Sample holdings for the sample investor, in {name}.</p>
    </section>
  );
}

export { kfDate };
