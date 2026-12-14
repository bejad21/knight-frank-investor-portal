'use client';

import { useEffect, useRef, useState, type PointerEvent as RPointerEvent, type WheelEvent } from 'react';
import place from '@/data/place.json';
import { photoSrc } from '@/features/shell/Photo';
import { usePortal } from '@/features/shell/portal';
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
  const n = p.photos.length;
  const id = p.photos[i];

  useEffect(() => {
    opener.current = document.activeElement;
    dlg.current?.showModal();
  }, []);

  useEffect(() => {
    document.querySelector('.thumbs [aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [i]);

  const show = (k: number) => { setI((k + n) % n); setT({ z: 1, x: 0, y: 0 }); };
  /** Zoom keeping the point under the cursor still. */
  const zoomAt = (nz: number, cx: number, cy: number) => {
    const r = img.current?.getBoundingClientRect();
    if (!r) return;
    const z = Math.min(4, Math.max(1, nz));
    setT((cur) => {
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
        if (e.key === 'ArrowRight') show(i + 1);
        else if (e.key === 'ArrowLeft') show(i - 1);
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
        <button className="nav prev" aria-label="Previous photograph" onClick={() => show(i - 1)}>‹</button>
        <img
          ref={img}
          src={photoSrc(id, true)}
          alt={`${p.name}, representative photograph ${i + 1}`}
          draggable={false}
          style={{ transform: `translate(${t.x}px, ${t.y}px) scale(${t.z})` }}
          onDoubleClick={(e) => zoomAt(t.z > 1 ? 1 : 2.5, e.clientX, e.clientY)}
          onPointerDown={(e: RPointerEvent<HTMLImageElement>) => {
            if (t.z === 1) return;
            drag.current = { sx: e.clientX - t.x, sy: e.clientY - t.y };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => { if (drag.current) setT((c) => ({ ...c, x: e.clientX - drag.current!.sx, y: e.clientY - drag.current!.sy })); }}
          onPointerUp={() => { drag.current = null; }}
        />
        <button className="nav next" aria-label="Next photograph" onClick={() => show(i + 1)}>›</button>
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
