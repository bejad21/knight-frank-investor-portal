'use client';

import { useCallback, useEffect, useRef, type RefObject } from 'react';

const ON = '[aria-selected=true],[aria-pressed=true],[aria-current=true]';

function reveal(row: HTMLElement, still: boolean) {
  const on = row.querySelector<HTMLElement>(ON);
  if (!on || row.scrollWidth <= row.clientWidth) return;
  const box = row.getBoundingClientRect();
  const item = on.getBoundingClientRect();
  const room = 40;
  const by = item.left < box.left + room ? item.left - box.left - room : item.right > box.right - room ? item.right - box.right + room : 0;
  if (by) row.scrollBy({ left: by, behavior: still || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}

/**
 * For a row that scrolls sideways on a narrow screen. Returns a ref for the row. Sets `data-edge` to the ends that
 * hide more items, which headers.css fades, and brings the chosen item into view when the row appears and whenever
 * `active` changes. `shared` also receives the element, for a component that needs it for something else.
 */
export function useScrollRow<T extends HTMLElement>(active: unknown, shared?: RefObject<T | null>) {
  const node = useRef<T | null>(null);
  const attach = useCallback((row: T | null) => {
    node.current = row;
    if (shared) shared.current = row;
    if (!row) return;
    const mark = () => {
      const left = row.scrollLeft;
      const ends = [left > 1 && 'start', left < row.scrollWidth - row.clientWidth - 1 && 'end'].filter(Boolean).join(' ');
      if (ends) row.dataset.edge = ends;
      else delete row.dataset.edge;
    };
    reveal(row, true);
    mark();
    row.addEventListener('scroll', mark, { passive: true });
    // The items change width as fonts and counts arrive, which the row's own size does not show.
    const sized = new ResizeObserver(mark);
    [row, ...row.children].forEach((el) => sized.observe(el));
    return () => {
      row.removeEventListener('scroll', mark);
      sized.disconnect();
      node.current = null;
      if (shared) shared.current = null;
    };
  }, [shared]);

  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (node.current) reveal(node.current, false);
  }, [active]);

  return attach;
}
