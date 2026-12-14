'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { usePortal } from '@/features/shell/portal';
import { ALL } from '@/lib/domain';
import { place } from '@/lib/format';
import { convert, money, pct, portfolioCurrency, yieldNum } from '@/lib/money';
import type { Property } from '@/lib/types';

const Y0 = 3, Y1 = 11.5, P0 = 15, P1 = 520;
const H = 240, L = 40, T = 12, B = 30, RGT = 14;

/** Asking price against yield for every investment in the same sector, with this one marked by a larger diamond. */
export function PeersList({ p }: { p: Property }) {
  const { settings, design } = usePortal();
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(0);
  const [hot, setHot] = useState<number | null>(null);

  // The plot is drawn to the width it is given, so it is measured before the first paint and again on resize.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const set = () => setW(Math.max(280, el.clientWidth));
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const c = portfolioCurrency(settings);
  const lo = convert(P0 * 1e6, 'USD', c), hi = convert(P1 * 1e6, 'USD', c);
  const lx = Math.log(lo), hx = Math.log(hi);
  const x = (v: number) => L + (Math.log(Math.min(hi, Math.max(lo, v))) - lx) / (hx - lx) * (W - L - RGT);
  const y = (v: number) => T + (Y1 - Math.min(Y1, Math.max(Y0, v))) / (Y1 - Y0) * (H - T - B);
  const pts = ALL.filter((q) => q.asset_class === p.asset_class && q.asking_price && q.yield_pct).map((q) => ({ q, v: convert(q.asking_price as number, q.currency, c), y: yieldNum(q, settings) as number }));
  const ticks = (c === 'AED' ? [100, 200, 500, 1000] : [20, 50, 100, 200, 400]).filter((t) => t * 1e6 >= lo && t * 1e6 <= hi);
  const d = hot === null ? null : pts[hot];

  return (
    <div id="peers" className="plotbox kf-fb" ref={box}>
      {W > 0 && (
        <>
          <svg className="plot" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Asking price against yield for ${pts.length} investments`}>
            {[4, 6, 8, 10].map((t) => (
              <g key={t}>
                <line className="grid" x1={L} x2={W - RGT} y1={y(t)} y2={y(t)} />
                <text className="tick" x={L - 8} y={y(t) + 4} textAnchor="end">{t}%</text>
              </g>
            ))}
            {ticks.map((t) => <text key={t} className="tick" x={x(t * 1e6)} y={H - 8} textAnchor="middle">{money(t * 1e6, c)}</text>)}
            <g className="pts">
              {pts.map((e, i) => {
                const me = e.q.slug === p.slug;
                return (
                  <Link
                    key={e.q.slug}
                    href={`${design.root}/asset/${e.q.slug}`}
                    className={me ? 'in me' : undefined}
                    data-i={i}
                    aria-label={`${e.q.name}, ${money(e.v, c)}, ${pct(e.y)}`}
                    onMouseEnter={() => setHot(i)}
                    onFocus={() => setHot(i)}
                    onMouseLeave={() => setHot(null)}
                    onBlur={() => setHot(null)}
                  >
                    <circle r="11" cx={x(e.v)} cy={y(e.y)} />
                    <path transform={`translate(${x(e.v)} ${y(e.y)})`} d={me ? 'M0-10L10 0 0 10-10 0z' : 'M0-6L6 0 0 6-6 0z'} />
                  </Link>
                );
              })}
            </g>
          </svg>
          <div className="tip" hidden={!d} style={d ? { left: Math.min(W - 200, Math.max(0, x(d.v) - 100)), top: y(d.y) > 100 ? y(d.y) - 86 : y(d.y) + 16 } : undefined}>
            {d && <><b>{d.q.name}</b>{place(d.q)}<br />{money(d.v, c)}, {pct(d.y)}</>}
          </div>
        </>
      )}
    </div>
  );
}

