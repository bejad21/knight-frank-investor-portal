'use client';

import { useEffect, type RefObject } from 'react';

/** The banner: the red light under the navigation, the lighter height once scrolled, and the reading line. */
export function useBanner(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const top = ref.current;
    if (!top) return;
    const one = (sel: string) => top.querySelector<HTMLElement>(sel);
    let frame = 0;
    const glide = (over?: HTMLElement | null) => {
      const g = one('.bn-glide');
      const a = over ?? one('nav a[aria-current]');
      g?.style.setProperty('--w', a ? a.offsetWidth + 'px' : '0px');
      if (a) g?.style.setProperty('--x', a.offsetLeft + 'px');
    };
    const paint = () => {
      frame = 0;
      // Two thresholds, so the change of height cannot flicker around one scroll position.
      top.classList.toggle('bn-small', top.classList.contains('bn-small') ? scrollY > 20 : scrollY > 80);
      const room = document.documentElement.scrollHeight - innerHeight;
      one('.bn-prog')?.style.setProperty('--p', room > 0 ? Math.min(1, scrollY / room).toFixed(3) : '0');
      document.documentElement.style.setProperty('--bn-bottom', Math.round(top.getBoundingClientRect().bottom) + 'px');
      glide(one('nav a:hover'));
    };
    const later = () => { frame ||= requestAnimationFrame(paint); };
    const over = (e: Event) => glide((e.target as Element).closest<HTMLElement>('nav a'));
    const off = new AbortController();
    const { signal } = off;
    addEventListener('scroll', later, { passive: true, signal });
    addEventListener('resize', later, { signal });
    top.addEventListener('pointerover', over, { signal });
    top.addEventListener('pointerleave', () => glide(), { signal });
    top.addEventListener('transitionend', later, { signal });
    // The page's height and the current link change as React draws.
    const seen = new MutationObserver(later);
    seen.observe(document.body, { childList: true, subtree: true, attributeFilter: ['aria-current'] });
    void document.fonts.ready.then(later);
    later();
    return () => {
      off.abort();
      seen.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [ref]);
}
