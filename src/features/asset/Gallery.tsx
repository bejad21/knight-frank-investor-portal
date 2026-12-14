'use client';

import { useEffect, useRef, useState, type PointerEvent as RPointerEvent, type WheelEvent } from 'react';
import place from '@/data/place.json';
import { photoSrc } from '@/features/shell/Photo';
import { usePortal } from '@/features/shell/portal';
import { ChevL, ChevR } from '@/features/cards/parts';
import type { Property } from '@/lib/types';

const CREDITS = place.credits as unknown as Record<string, [string, string]>;

/** The full-screen photograph viewer: next and previous, thumbnails, zoom with the wheel, buttons or a double click, and drag when zoomed. */
export function Gallery({ p, start, onClose }: { p: Property; start: number; onClose: () => void }) {
  const { design } = usePortal();
  const dlg = useRef<HTMLDialogElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const opener = useRef<Element | null>(null);
  const [i, setI] = useState(start);
  const [t, setT] = useState({ z: 1, x: 0, y: 0 });
  const drag = useRef<{ sx: number; sy: number } | null>(null);
  const ptrs = useRef(new Map<number, [number, number]>());
  const pinch = useRef(0);
  const n = p.photos.length;
  const id = p.photos[i];

  useEffect(() => {
    opener.current = document.activeElement;
    dlg.current?.showModal();
  }, []);

  useEffect(() => {
    document.querySelector('.thumbs [aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [i]);

  const [dx, setDx] = useState(0);
  const [dir, setDir] = useState<'' | 'l' | 'r'>('');
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const show = (k: number, d: '' | 'l' | 'r' = '') => { setI((k + n) % n); setT({ z: 1, x: 0, y: 0 }); setDx(0); setDir(d); };
  const go = (step: number) => show(i + step, step > 0 ? 'l' : 'r');
  /** Zoom keeping the point under the cursor still. */
  const zoomAt = (nz: number, cx: number, cy: number, factor = false) => {
    const r = img.current?.getBoundingClientRect();
    if (!r) return;
    setT((cur) => {
      const z = Math.min(4, Math.max(1, factor ? cur.z * nz : nz));
      const px = (cx - r.left) / cur.z;
      const py = (cy - r.top) / cur.z;
      const x = cur.x + (cx - r.left) - px * z - ((cx - r.left) - px * cur.z);
      const y = cur.y + (cy - r.top) - py * z - ((cy - r.top) - py * cur.z);
      return z === 1 ? { z, x: 0, y: 0 } : { z, x, y };
    });
  };
  const zoomBtn = (v: string) => {
    const r = view.current?.getBoundingClientRect();
    if (!r) return;
    zoomAt(v === '0' ? 1 : t.z * (v === '+' ? 1.5 : 1 / 1.5), r.left + r.width / 2, r.top + r.height / 2);
  };

  const endPointer = (pid: number) => {
    if (swipe.current && ptrs.current.size === 1) {
      const moved = dx;
      swipe.current = null;
      if (Math.abs(moved) > 50) go(moved < 0 ? 1 : -1);
      else setDx(0);
    }
    swipe.current = null;
    ptrs.current.delete(pid);
    pinch.current = 0;
    drag.current = null;
    const rest = [...ptrs.current.values()][0];
    if (rest && t.z > 1) drag.current = { sx: rest[0] - t.x, sy: rest[1] - t.y };
  };

  const credit = CREDITS[id];
  const own = String(id).startsWith('up-');

  return (
    <dialog
      ref={dlg}
      id="lb"
      className="lb"
      aria-label="Photographs"
      onClose={() => { (opener.current as HTMLElement | null)?.focus?.(); onClose(); }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(1);
        else if (e.key === 'ArrowLeft') go(-1);
        else if (e.key === '+' || e.key === '=') zoomBtn('+');
        else if (e.key === '-') zoomBtn('-');
        else if (e.key === '0') zoomBtn('0');
      }}
    >
      <div className="bar">
        <p aria-live="polite">{i + 1} of {n}</p>
        <button data-z="-" aria-label="Zoom out" onClick={() => zoomBtn('-')}>−</button>
        <button data-z="+" aria-label="Zoom in" onClick={() => zoomBtn('+')}>+</button>
        <button data-z="0" onClick={() => zoomBtn('0')}>Fit</button>
        <button autoFocus onClick={() => dlg.current?.close()}>Close</button>
      </div>
      <div
        ref={view}
        className={`view${t.z > 1 ? ' zoomed' : ''}${drag.current ? ' drag' : ''}`}
        onWheel={(e: WheelEvent) => zoomAt(t.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY)}
      >
        <button className="nav prev" aria-label="Previous photograph" onClick={() => go(-1)}><ChevL /></button>
        <img
          key={id + i}
          ref={img}
          className={`${dir ? `in-${dir}` : ''}${dx ? ' swiping' : ''}`}
          src={photoSrc(id, true)}
          alt={`${p.name}, representative photograph ${i + 1}`}
          draggable={false}
          style={{ transform: `translate(${t.x + dx}px, ${t.y}px) scale(${t.z})` }}
          onDoubleClick={(e) => zoomAt(t.z > 1 ? 1 : 2.5, e.clientX, e.clientY)}
          onPointerDown={(e: RPointerEvent<HTMLImageElement>) => {
            ptrs.current.set(e.pointerId, [e.clientX, e.clientY]);
            e.currentTarget.setPointerCapture(e.pointerId);
            if (ptrs.current.size === 2) {
              const [a, b] = [...ptrs.current.values()];
              pinch.current = Math.hypot(a[0] - b[0], a[1] - b[1]);
              drag.current = null;
              swipe.current = null;
            } else if (t.z > 1) drag.current = { sx: e.clientX - t.x, sy: e.clientY - t.y };
            else if (n > 1) swipe.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerMove={(e) => {
            if (ptrs.current.has(e.pointerId)) ptrs.current.set(e.pointerId, [e.clientX, e.clientY]);
            if (ptrs.current.size === 2) {
              const [a, b] = [...ptrs.current.values()];
              const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
              if (pinch.current > 0 && d > 0) zoomAt(d / pinch.current, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, true);
              pinch.current = d;
            } else if (swipe.current) {
              const mx = e.clientX - swipe.current.x;
              const my = e.clientY - swipe.current.y;
              if (Math.abs(mx) > 6 && Math.abs(mx) > Math.abs(my)) setDx(mx);
            } else if (drag.current) setT((c) => ({ ...c, x: e.clientX - drag.current!.sx, y: e.clientY - drag.current!.sy }));
          }}
          onPointerUp={(e) => endPointer(e.pointerId)}
          onPointerCancel={(e) => endPointer(e.pointerId)}
        />
        <button className="nav next" aria-label="Next photograph" onClick={() => go(1)}><ChevR /></button>
      </div>
      <div className="foot2">
        <div className="thumbs">
          {p.photos.map((pid, k) => (
            <button key={pid + k} aria-label={`Photograph ${k + 1}`} aria-current={k === i} onClick={() => show(k)}>
              <img src={photoSrc(pid)} alt="" loading="lazy" />
            </button>
          ))}
        </div>
        <p>
          {own ? 'Photograph uploaded by Knight Frank (sample).' : (
            <>
              Representative photograph. It does not show the sample property.{' '}
              {credit && <>Photo: <a href={credit[1]} target="_blank" rel="noopener">{credit[0]} on Unsplash</a></>}
            </>
          )}
        </p>
      </div>
    </dialog>
  );
}
