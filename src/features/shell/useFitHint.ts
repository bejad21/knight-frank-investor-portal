'use client';

import { useCallback, useRef, useState, type RefObject } from 'react';

/**
 * Picks the longest placeholder that fits its input without being cut, measured in the input's own font, and picks
 * again when the input changes width. Hints run longest first; the server renders the first. Returns the hint and a
 * ref for the input; `shared` also receives the element, for a component that needs it for something else.
 */
export function useFitHint(hints: readonly string[], shared?: RefObject<HTMLInputElement | null>) {
  const [at, setAt] = useState(0);
  const latest = useRef(hints);
  latest.current = hints;
  const key = hints.join('\n');
  const ref = useCallback((input: HTMLInputElement | null) => {
    if (shared) shared.current = input;
    if (!input) return;
    const pen = document.createElement('canvas').getContext('2d');
    const pick = () => {
      if (!pen) return;
      const s = getComputedStyle(input);
      pen.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      const room = input.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - 2;
      const fits = latest.current.findIndex((h) => pen.measureText(h).width <= room);
      setAt(fits === -1 ? latest.current.length - 1 : fits);
    };
    pick();
    const sized = new ResizeObserver(pick);
    sized.observe(input);
    void document.fonts?.ready.then(pick);
    return () => {
      sized.disconnect();
      if (shared) shared.current = null;
    };
  }, [shared, key]);
  return [hints[Math.min(at, hints.length - 1)], ref] as const;
}
