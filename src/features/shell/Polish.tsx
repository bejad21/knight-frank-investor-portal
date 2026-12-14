'use client';

/**
 * The two motions c-polish.css expects help with: a thumb that slides to the chosen option of a segmented control, and
 * a short-lived mark after each navigation so only a new page animates in.
 */
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef } from 'react';

function placeThumbs(memory: Map<string, { l: number; r: number }>, watch: ResizeObserver) {
  document.querySelectorAll<HTMLElement>('#app .seg').forEach((seg) => {
    const on = seg.querySelector<HTMLElement>('button[aria-pressed=true]');
    const key = seg.getAttribute('aria-label') || 'seg';
    let thumb = seg.querySelector<HTMLElement>('.seg-thumb');
    // Nothing chosen (the returns scenario once a slider has moved): hide the thumb so no label is left black on black.
    if (!on) {
      if (thumb) thumb.style.clipPath = 'inset(0 100% 0 0)';
      seg.classList.remove('has-thumb');
      memory.delete(key);
      return;
    }
    if (!thumb) {
      thumb = document.createElement('i');
      thumb.className = 'seg-thumb';
      thumb.setAttribute('aria-hidden', 'true');
      seg.prepend(thumb);
    }
    seg.querySelectorAll('button').forEach((b) => watch.observe(b));
    // Shares of the control's own box, which do not change when an ancestor is scaled and stay exact at any zoom.
    const sr = seg.getBoundingClientRect();
    const br = on.getBoundingClientRect();
    // A control inside a hidden tab has no size yet; the plain black button stands in until it does.
    if (!br.width || !sr.width) return void seg.classList.remove('has-thumb');
    seg.classList.add('has-thumb');
    // The thumb covers the control's whole box, border included, so the shares line up.
    thumb.style.inset = `${-seg.clientTop}px ${-seg.clientLeft}px`;
    const l = Math.max(0, ((br.left - sr.left) / sr.width) * 100);
    const r = Math.max(0, ((sr.right - br.right) / sr.width) * 100);
    const clip = (a: number, b: number) => `inset(0 ${b.toFixed(3)}% 0 ${a.toFixed(3)}%)`;
    const was = memory.get(key);
    if (was && (Math.abs(was.l - l) > 0.01 || Math.abs(was.r - r) > 0.01) && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      thumb.style.transition = 'none';
      thumb.style.clipPath = clip(was.l, was.r);
      void thumb.offsetWidth;
      thumb.style.transition = '';
    }
    thumb.style.clipPath = clip(l, r);
    memory.set(key, { l, r });
  });
}

function Thumbs() {
  useEffect(() => {
    const app = document.getElementById('app');
    if (!app) return;
    const memory = new Map<string, { l: number; r: number }>();
    let frame = 0;
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => placeThumbs(memory, watch));
    };
    const watch: ResizeObserver = new ResizeObserver(later);
    const seen = new MutationObserver(later);
    seen.observe(app, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
    addEventListener('resize', later);
    document.fonts?.ready.then(later);
    document.fonts?.addEventListener('loadingdone', later);
    later();
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      watch.disconnect();
      removeEventListener('resize', later);
      document.fonts?.removeEventListener('loadingdone', later);
    };
  }, []);
  return null;
}

function NavMark() {
  const address = `${usePathname()}?${useSearchParams()}`;
  const last = useRef(address);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    // The first page a visitor lands on does not animate; only a move from it does.
    if (last.current === address) return;
    last.current = address;
    document.documentElement.dataset.nav = '';
    clearTimeout(timer.current);
    timer.current = setTimeout(() => delete document.documentElement.dataset.nav, 900);
  }, [address]);
  return null;
}

export function Polish() {
  return (
    <>
      <Thumbs />
      <Suspense>
        <NavMark />
      </Suspense>
    </>
  );
}
