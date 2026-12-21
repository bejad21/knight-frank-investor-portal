'use client';

import Link from 'next/link';
import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { photoSrc } from '@/features/shell/Photo';
import { usePortal } from '@/features/shell/portal';
import type { Property } from '@/lib/types';
import { ChevL, ChevR } from './parts';
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Photo area with a scroll-snap carousel. The first photograph is always there; the others are added on the
 * first pointer, focus or touch so a page of cards does not load every photograph up front.
 */
export function Carousel({ p, className, head, tail, media }: { p: Property; className: string; head?: ReactNode; tail?: ReactNode | ((index: number) => ReactNode); media?: boolean }) {
  const { design } = usePortal();
  const track = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [index, setIndex] = useState(0);
  const n = p.photos.length;
  const name = p.confidential ? p.ref : p.name;
  const href = `${design.root}/asset/${p.slug}`;
  const slide = (id: string, i: number) => (
    <Link key={id + i} className="csl" style={{ '--bg': `url('${photoSrc(id)}')` } as CSSProperties} href={href} data-hero tabIndex={-1} aria-label={i === 0 ? name : undefined} aria-hidden={i === 0 ? undefined : true}>
      <img
        src={photoSrc(id)}
        srcSet={`${photoSrc(id)} 900w, ${photoSrc(id, true)} 2000w`}
        sizes="(min-width: 64rem) 28rem, 90vw"
        alt={i === 0 && !p.confidential ? p.name : ''}
        loading="lazy"
        decoding="async"
      />
    </Link>
  );

  const go = (dir: number) => {
    setReady(true);
    const trk = track.current;
    if (!trk) return;
    const w = trk.clientWidth;
    const to = Math.max(0, Math.min(n - 1, Math.round(trk.scrollLeft / w) + dir)) * w;
    const from = trk.scrollLeft;
    if (reducedMotion()) { trk.scrollLeft = to; return; }
    // Eased by hand rather than with scroll-behavior so the same curve is used in every browser.
    const t0 = performance.now();
    const dur = 560;
    trk.style.scrollSnapType = 'none';
    trk.classList.add('go');
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      trk.scrollLeft = from + (to - from) * (1 - Math.pow(1 - k, 5));
      if (k < 1) requestAnimationFrame(step);
      else { trk.style.scrollSnapType = ''; trk.classList.remove('go'); }
    };
    requestAnimationFrame(step);
  };

  const frame = (
    <div
      className={className}
      onPointerOver={() => setReady(true)}
      onFocus={() => setReady(true)}
      onTouchStart={() => setReady(true)}
    >
      <div
        className="trk"
        ref={track}
        onScroll={(e) => {
          const t = e.currentTarget;
          setIndex(Math.round(t.scrollLeft / t.clientWidth));
        }}
      >
        {slide(p.photos[0], 0)}
        {ready && p.photos.slice(1).map((id, i) => slide(id, i + 1))}
      </div>
      {head}
      {n > 1 && (
        <>
          <button type="button" className="cv prev" aria-label={`Previous photograph of ${name}`} disabled={index <= 0} onClick={() => go(-1)}><ChevL /></button>
          <button type="button" className="cv next" aria-label={`Next photograph of ${name}`} disabled={index >= n - 1} onClick={() => go(1)}><ChevR /></button>
        </>
      )}
      {typeof tail === "function" ? tail(index) : tail}
    </div>
  );
  if (!media) return frame;
  return (
    <div className="kc-media" onPointerOver={() => setReady(true)} onFocus={() => setReady(true)}>
      {frame}
    </div>
  );
}

