'use client';

import type { ReactNode } from 'react';
import { usePortal } from '@/features/shell/portal';
import { ALL, REGIONS, SECTORS } from '@/lib/domain';
import { SECTOR_SHORT } from '@/lib/mandate';
import { budgetMoney, convert, portfolioCurrency, roundBudget, signOf } from '@/lib/money';
import { fit } from '@/lib/search';

function Tog({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" className="tog" aria-pressed={on} onClick={onClick}>{children}</button>;
}

export function Mandate() {
  const { mandate: M, setMandate, logAct, toast, settings } = usePortal();
  const cur = portfolioCurrency(settings);
  const cash = (v: number) => budgetMoney(v, 'USD', cur);
  const inCur = (v: number) => roundBudget(convert(v, 'USD', cur) / 1e6);
  const usd = (p: (typeof ALL)[number]) => fit(p, M).usd;
  const steps: [string, number][] = ([
    ['In your regions', (p) => M.regions.includes(p.region)],
    ['In your asset classes', (p) => M.sectors.includes(p.asset_class)],
    [`Priced ${cash(M.min)} to ${cash(M.max)}`, (p) => usd(p) != null && usd(p)! >= M.min && usd(p)! <= M.max],
    [`Yield ${M.y}% or more`, (p) => p.yield_pct != null && p.yield_pct >= M.y],
    [M.tenure ? 'Freehold' : 'Any tenure', (p) => !M.tenure || p.tenure === M.tenure],
    ['All five at once', (p) => fit(p, M).miss.length === 0],
  ] as [string, (p: (typeof ALL)[number]) => boolean][]).map(([l, fn]) => [l, ALL.filter(fn).length]);
  const met = ALL.filter((p) => fit(p, M).miss.length === 0).length;
  const change = (next: typeof M, msg = 'Mandate updated') => { setMandate(next); logAct('Changed your mandate'); toast(msg); };
  const flip = (key: 'regions' | 'sectors', v: string) =>
    change({ ...M, [key]: (M[key] as string[]).includes(v) ? (M[key] as string[]).filter((x) => x !== v) : [...M[key], v] } as typeof M, 'Mandate updated');
  const num = (key: 'min' | 'max' | 'y', el: HTMLInputElement) => {
    const v = Number(el.value);
    if (Number.isNaN(v) || v < 0 || v === (key === 'y' ? M.y : inCur(M[key]))) return;
    change({ ...M, [key]: key === 'y' ? v : Math.round(convert(v * 1e6, cur, 'USD')) });
  };
  const field = (key: 'min' | 'max' | 'y', label: string, step: number) => {
    const shown = key === 'y' ? M.y : inCur(M[key]);
    return (
      <label className="field"><span>{label}</span>
        <input key={shown} type="number" min="0" step={step} data-mnum={key} defaultValue={shown} onBlur={(e) => num(key, e.currentTarget)} onKeyDown={(e) => { if (e.key === 'Enter') num(key, e.currentTarget); }} />
      </label>
    );
  };
  return (
    <section className="mand" id="mand" aria-labelledby="mh">
      <div className="mhd">
        <div><h2 id="mh">Investment mandate</h2><p className="note">Set what you invest in. We score and recommend investments against it.</p></div>
        <p className="mq"><b>{met}</b> of {ALL.length} investments qualify</p>
      </div>
      <div className="mgrid">
        <div className="mctl">
          <fieldset><legend>Regions</legend><div className="chipset">{REGIONS.map(([k, n]) => <Tog key={k} on={(M.regions as string[]).includes(k)} onClick={() => flip('regions', k)}>{n}</Tog>)}</div></fieldset>
          <fieldset><legend>Asset classes</legend><div className="chipset">{SECTORS.map(([k]) => <Tog key={k} on={(M.sectors as string[]).includes(k)} onClick={() => flip('sectors', k)}>{SECTOR_SHORT[k]}</Tog>)}</div></fieldset>
          <div className="trio">{field('min', `Minimum price, ${signOf(cur)}m`, 5)}{field('max', `Maximum price, ${signOf(cur)}m`, 5)}{field('y', 'Minimum yield, %', 0.25)}</div>
          <fieldset><legend>Tenure</legend><div className="chipset"><Tog on={!M.tenure} onClick={() => change({ ...M, tenure: '' })}>Any</Tog><Tog on={M.tenure === 'freehold'} onClick={() => change({ ...M, tenure: 'freehold' })}>Freehold only</Tog></div></fieldset>
        </div>
        <aside className="funnel" aria-labelledby="fnh">
          <h3 id="fnh">Live mandate funnel</h3>
          <p className="sub">How many of the {ALL.length} investments pass each point.</p>
          <ul>{steps.map(([l, n], i) => <li key={l} className={i === steps.length - 1 ? 'all' : ''}><span className="fl">{l}</span><span className="ft" aria-hidden="true"><i style={{ width: `${(n / ALL.length) * 100}%` }} /></span><b>{n}</b></li>)}</ul>
        </aside>
      </div>
    </section>
  );
}
