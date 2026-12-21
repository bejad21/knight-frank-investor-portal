'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usePortal } from '@/features/shell/portal';
import { areaName, convert, money, moneyFull, pct, portfolioCurrency } from '@/lib/money';
import { SORTS, peerRows, rankSentence, ranked, separates, valueOf, type PeerRow, type PeerSort } from '@/lib/peers';
import type { Property } from '@/lib/types';

const FIRST = 5;

export function Peers({ p }: { p: Property }) {
  const { settings, mandate, design } = usePortal();
  const [by, setBy] = useState<PeerSort>('yield');
  const [all, setAll] = useState(false);
  const [seen, setSeen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const tops = useRef<Map<string, number> | null>(null);
  const c = portfolioCurrency(settings);
  const unit = areaName(settings);

  const rows = useMemo(() => peerRows(p, settings), [p, settings]);
  const sorts = useMemo(() => SORTS.filter(([k]) => k !== 'perArea' || separates(rows, 'perArea')), [rows]);
  const list = useMemo(() => ranked([...rows], by), [rows, by]);
  const at = list.findIndex((r) => r.q.slug === p.slug);
  const shown = all ? list : list.filter((_, i) => i < FIRST || i === at);
  const top = Math.max(0, ...list.map((r) => valueOf(r, by) ?? 0));
  const max = by === 'yield' ? Math.max(top, mandate.y) * 1.12 : top * 1.06;
  const fmt = (r: PeerRow) => {
    const v = valueOf(r, by) as number;
    return by === 'yield' ? pct(v) : by === 'price' ? money(v, c) : moneyFull(v, c);
  };
  const w = (v: number) => `${Math.min(100, (v / max) * 100).toFixed(2)}%`;
  const lo = convert(mandate.min, mandate.cur, c), hi = convert(mandate.max, mandate.cur, c);
  const sentence = at < 0 ? (by === 'yield' ? 'The yield is not disclosed.' : by === 'price' ? 'The price is on application.' : 'The size is not disclosed.') : rankSentence(at + 1, list.length, by, p.asset_class, settings);

  useEffect(() => {
    const el = box.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === 'undefined') { setSeen(true); return; }
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setSeen(true); io.disconnect(); } }, { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);

  const mark = () => { tops.current = new Map([...(box.current?.querySelectorAll<HTMLElement>('[data-slug]') ?? [])].map((e) => [e.dataset.slug as string, e.getBoundingClientRect().top])); };
  useLayoutEffect(() => {
    const before = tops.current;
    tops.current = null;
    if (!before || !box.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    box.current.querySelectorAll<HTMLElement>('[data-slug]').forEach((e, i) => {
      const was = before.get(e.dataset.slug as string), now = e.getBoundingClientRect().top;
      if (was == null) e.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 100 + i * 25, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
      else if (Math.abs(was - now) > 1) e.animate([{ transform: `translateY(${was - now}px)` }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.16,1,.3,1)' });
    });
  }, [by, all]);

  const guide = by === 'yield'
    ? <i className="pl-g" style={{ left: w(mandate.y) }} aria-hidden="true" />
    : by === 'price' && hi > 0 ? <i className="pl-zone" style={{ left: w(lo), width: `${Math.max(0, Math.min(100, (hi / max) * 100) - Math.min(100, (lo / max) * 100)).toFixed(2)}%` }} aria-hidden="true" /> : null;
  const key = by === 'yield' ? `Your minimum yield, ${mandate.y}%` : by === 'price' ? `Your price range, ${money(lo, c)} to ${money(hi, c)}` : '';

  return (
    <div className="pl" ref={box}>
      <div className="pl-tabs" role="group" aria-label="Rank by">
        {sorts.map(([k, t]) => (
          <button key={k} type="button" aria-pressed={by === k} onClick={() => { if (k !== by) { mark(); setBy(k); } }}>{k === 'perArea' ? `Price per ${unit}` : t}</button>
        ))}
      </div>
      <p className="pl-say" aria-live="polite">{sentence}</p>
      {key && <p className="pl-key"><i className={by === 'yield' ? 'line' : 'zone'} aria-hidden="true" />{key}</p>}
      <ol className={seen ? 'pl-rows in' : 'pl-rows'} aria-label={`Ranked by ${by === 'yield' ? 'yield' : by === 'price' ? 'price' : `price per ${unit}`}`}>
        {shown.map((r) => {
          const rank = list.indexOf(r) + 1, me = r.q.slug === p.slug;
          const inner = (
            <>
              <span className="pl-rk">{rank}</span>
              <span className="pl-nm">{r.q.name}<small>{r.q.city}</small></span>
              <span className="pl-v">{fmt(r)}</span>
              <span className="pl-bar" aria-hidden="true">{guide}<i className="pl-b" style={{ width: w(valueOf(r, by) as number), transitionDelay: `${rank * 40}ms` }} /></span>
            </>
          );
          return (
            <li key={r.q.slug} data-slug={r.q.slug} className={me ? 'pl-r me' : 'pl-r'}>
              {me ? <div className="pl-in" aria-current="true">{inner}<span className="sr"> (this investment)</span></div> : <Link className="pl-in" href={`${design.root}/asset/${r.q.slug}`}>{inner}</Link>}
            </li>
          );
        })}
      </ol>
      <p className="pl-foot">
        <span className="note">{list.length} investments in this asset class, every region. Prices in {c === 'AED' ? 'dirhams' : c}.</span>
        {list.length > shown.length || all ? <button type="button" className="link" aria-expanded={all} onClick={() => { mark(); setAll(!all); }}>{all ? 'Show fewer' : `Show all ${list.length}`}</button> : null}
      </p>
    </div>
  );
}
