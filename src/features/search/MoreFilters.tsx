'use client';

import { useEffect, useRef, useState } from 'react';
import { usePortal } from '@/features/shell/portal';
import { search } from '@/lib/search';
import type { Filters, Property } from '@/lib/types';
import { EXTRA_KEYS, MI, moreGroups, priceCurrency, rangeNote, type OneGroup, type RangeGroup } from './more';
import { useSearchContext } from './useSearch';

type Value = string | number;
type State = Record<string, Value>;

const noun = (n: number) => (n === 1 ? 'investment' : 'investments');
const num = (x: Value | undefined): number | null => (x === '' || x == null ? null : Number(x));
const bins = (g: RangeGroup) => Math.round((g.dom[1] - g.dom[0]) / g.w);
const edge = (g: RangeGroup, i: number) => +(g.dom[0] + i * g.w).toFixed(4);
const pctOf = (g: RangeGroup, v: number) => ((v - g.dom[0]) / (g.dom[1] - g.dom[0])) * 100;

/**
 * The More filters dialog. Choices are held here until "Show results", so the live counts on every choice and bar
 * can say what picking it would give without changing the page behind.
 */
export function MoreFilters({ f, onApply, onClose }: { f: Filters; onApply: (patch: Partial<Filters>) => void; onClose: () => void }) {
  const { settings } = usePortal();
  const ctx = useSearchContext();
  const dlg = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  const [st, setSt] = useState<State>(() => Object.fromEntries(EXTRA_KEYS.map((k) => [k, (f[k as keyof Filters] as Value | undefined) ?? ''])));
  // The text a number box shows while it is being typed in, which can differ from the clamped value it stores.
  const [typed, setTyped] = useState<Record<string, string | undefined>>({});
  const groups = moreGroups(f, settings);
  const choices = (): Partial<Filters> => {
    const out = Object.fromEntries(EXTRA_KEYS.map((k) => [k, st[k]])) as Partial<Filters>;
    if (st.minP !== '' || st.maxP !== '') out.pcur = priceCurrency(f, settings);
    return out;
  };

  useEffect(() => {
    opener.current = document.activeElement;
    dlg.current?.showModal();
  }, []);

  const cur = (over: State = {}) => ({ ...f, ...st, ...over }) as Filters;
  const facet = (over: State) => search(cur(over), ctx).hits;
  const n = facet({}).length;
  const anySet = groups.some((g) => (g.kind === 'one' ? st[g.key] !== '' : st[g.lo] !== '' || st[g.hi] !== ''));

  const summary = (g: OneGroup | RangeGroup): string => {
    if (g.kind === 'one') {
      const o = g.opts.find(([v]) => String(v) === String(st[g.key]));
      return st[g.key] === '' ? 'Any' : o ? o[1] : String(st[g.key]);
    }
    const lo = num(st[g.lo]);
    const hi = num(st[g.hi]);
    if (lo == null && hi == null) return 'Any';
    if (lo != null && hi != null) return `${g.fmt(lo)} to ${g.fmt(hi)}`;
    return lo != null ? `${g.fmt(lo)} or more` : `Up to ${g.fmt(hi as number)}`;
  };

  /** Keeps From at or below To, and treats either end of the scale as "no limit". */
  const setEnd = (g: RangeGroup, end: 'lo' | 'hi', raw: string, slider: boolean) => {
    const key = end === 'lo' ? g.lo : g.hi;
    const [a, b] = g.dom;
    let v: number | null = raw === '' || Number.isNaN(Number(raw)) ? null : Math.min(b, Math.max(a, Number(raw)));
    const other = num(st[end === 'lo' ? g.hi : g.lo]);
    if (v != null && other != null) v = end === 'lo' ? Math.min(v, other) : Math.max(v, other);
    if (slider && v != null && ((end === 'lo' && v <= a) || (end === 'hi' && v >= b))) v = null;
    setSt((s) => ({ ...s, [key]: v ?? '' }));
  };

  const takeBand = (g: RangeGroup, i: number) => {
    const s = edge(g, i);
    const e = edge(g, i + 1);
    const only = num(st[g.lo]) === s && num(st[g.hi]) === e;
    setSt((x) => ({ ...x, [g.lo]: only || s <= g.dom[0] ? '' : s, [g.hi]: only || e >= g.dom[1] ? '' : e }));
  };

  const close = () => dlg.current?.close();

  return (
    <dialog
      ref={dlg}
      id="fd"
      className="fd"
      aria-labelledby="fdh"
      onClick={(e) => { if (e.target === dlg.current) close(); }}
      onClose={() => { (opener.current as HTMLElement | null)?.focus?.(); onClose(); }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.target as HTMLElement).matches('[data-rn]')) {
          e.preventDefault();
          onApply(choices());
          close();
        }
      }}
    >
      <div className="fd-h">
        <h2 id="fdh">More filters</h2>
        <button type="button" className="fd-x" aria-label="Close" onClick={close}>Close</button>
      </div>
      <div className="fd-b">
        {groups.map((g) => (
          <fieldset key={g.id} className="mg" data-g={g.id}>
            <legend>
              <svg viewBox="0 0 20 20" aria-hidden="true" dangerouslySetInnerHTML={{ __html: MI[g.icon] }} />
              <span>{g.title}</span>
              <em>{summary(g)}</em>
            </legend>
            {g.kind === 'one' && (
              <div className="chipset">
                {g.opts.map(([v, l]) => {
                  const on = String(st[g.key]) === String(v);
                  const c = facet({ [g.key]: v }).length;
                  return (
                    <button
                      key={String(v)}
                      type="button"
                      className={`tog${c === 0 && !on ? ' zero' : ''}`}
                      aria-pressed={on}
                      onClick={() => setSt((s) => ({ ...s, [g.key]: on ? '' : v }))}
                    >
                      {l}<small>{c}</small>
                    </button>
                  );
                })}
              </div>
            )}
            {g.hint && <p className="ghint">{g.hint}</p>}
            {g.kind === 'range' && (
              <RangePanel
                g={g}
                lo={num(st[g.lo])}
                hi={num(st[g.hi])}
                st={st}
                typed={typed}
                all={facet({ [g.lo]: '', [g.hi]: '' })}
                onEnd={setEnd}
                onType={(key, text) => setTyped((t) => ({ ...t, [key]: text }))}
                onBand={takeBand}
              />
            )}
          </fieldset>
        ))}
        <p className="note">
          The number on each choice is how many investments you would have if you picked it. Bars show how many investments fall in each band, given your other filters. Occupancy and lease term are not reported for hotels and other operated assets, so they are left out when you use those two.
        </p>
      </div>
      <div className="fd-f">
        <button type="button" className="link" disabled={!anySet} onClick={() => setSt(Object.fromEntries(EXTRA_KEYS.map((k) => [k, ''])))}>Clear all</button>
        <button
          type="button"
          className="btn"
          onClick={() => { onApply(choices()); close(); }}
        >
          Show {n} {n === 1 ? 'result' : 'results'}
        </button>
      </div>
    </dialog>
  );
}

function RangePanel({ g, lo, hi, st, typed, all, onEnd, onType, onBand }: {
  g: RangeGroup;
  lo: number | null;
  hi: number | null;
  st: State;
  typed: Record<string, string | undefined>;
  all: Property[];
  onEnd: (g: RangeGroup, end: 'lo' | 'hi', raw: string, slider: boolean) => void;
  onType: (key: string, text: string | undefined) => void;
  // Typing and the clamped value are separate so a half-typed number is not rewritten under the cursor.
  onBand: (g: RangeGroup, i: number) => void;
}) {
  const [a, b] = g.dom;
  const pool = all.filter((p) => g.val(p) != null);
  const missing = rangeNote(g, all);
  const from = lo ?? a;
  const to = hi ?? b;
  const nb = bins(g);
  const counts = Array<number>(nb).fill(0);
  pool.forEach((p) => {
    const v = g.val(p) as number;
    counts[Math.min(nb - 1, Math.max(0, Math.floor((v - a) / g.w + 1e-9)))]++;
  });
  const mx = Math.max(1, ...counts);
  const inRange = pool.filter((p) => { const v = g.val(p) as number; return v >= from && v <= to; }).length;
  const box = (end: 'lo' | 'hi') => {
    const key = end === 'lo' ? g.lo : g.hi;
    return (
      <input
        type="number"
        inputMode="decimal"
        data-rn={g.id}
        data-end={end}
        min={a}
        max={b}
        step={g.step}
        placeholder={String(end === 'lo' ? a : b)}
        value={typed[key] ?? String(st[key])}
        onChange={(e) => { onType(key, e.target.value); onEnd(g, end, e.target.value, false); }}
        onBlur={() => onType(key, undefined)}
      />
    );
  };
  return (
    <div className="rpanel" data-rp={g.id}>
      <div className="rhist" data-hist={g.id} role="group" aria-label={`${g.title}: investments in each band. Choose a bar to take that band.`}>
        {counts.map((c, i) => {
          const s = edge(g, i);
          const e = edge(g, i + 1);
          const on = e > from && s < to;
          const text = `${c} ${noun(c)}, ${g.fmt(s)} to ${g.fmt(e)}`;
          return (
            <button key={i} type="button" tabIndex={-1} className={`rbin${on ? ' in' : ''}${c ? '' : ' nil'}`} title={text} aria-label={text} onClick={() => onBand(g, i)}>
              <span className="rn">{c || ''}</span>
              <span className="rbar" style={{ height: `${c ? Math.max(6, (c / mx) * 100) : 0}%` }} />
            </button>
          );
        })}
      </div>
      <div className="rtrack" data-top={from > (a + b) / 2 ? 'lo' : 'hi'}>
        <span className="rfill" style={{ left: `${pctOf(g, from)}%`, right: `${100 - pctOf(g, to)}%` }} />
        <input type="range" data-rs={g.id} data-end="lo" min={a} max={b} step={g.step} value={from} aria-label={`Minimum ${g.title.toLowerCase()}`} onChange={(e) => onEnd(g, 'lo', e.target.value, true)} />
        <input type="range" data-rs={g.id} data-end="hi" min={a} max={b} step={g.step} value={to} aria-label={`Maximum ${g.title.toLowerCase()}`} onChange={(e) => onEnd(g, 'hi', e.target.value, true)} />
      </div>
      <div className="raxis" aria-hidden="true"><span>{g.fmt(a)}</span><span>{g.fmt((a + b) / 2)}</span><span>{g.fmt(b)}</span></div>
      <div className="rbox">
        <label><span>From</span><span className="rin">{box('lo')}<i>{g.unit}</i></span></label>
        <b aria-hidden="true">to</b>
        <label><span>To</span><span className="rin">{box('hi')}<i>{g.unit}</i></span></label>
      </div>
      <p className="rcount" aria-live="polite"><b>{inRange}</b> of {pool.length} {noun(pool.length)} sit in this range{missing && <span className="rmiss">. {missing}</span>}</p>
    </div>
  );
}
