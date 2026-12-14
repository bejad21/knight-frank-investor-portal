'use client';

import { useEffect, useState } from 'react';

export type ResultView = 'split' | 'cards' | 'table' | 'map';

/**
 * The results view a link should open with: cards on a narrow screen, split list and map otherwise.
 * The first render assumes a wide screen so the server and browser agree; the real width is read after mount.
 */
export function useDefaultView(): 'split' | 'cards' {
  const [view, setView] = useState<'split' | 'cards'>('split');
  useEffect(() => {
    const q = matchMedia('(max-width: 64rem)');
    const set = () => setView(q.matches ? 'cards' : 'split');
    set();
    q.addEventListener('change', set);
    return () => q.removeEventListener('change', set);
  }, []);
  return view;
}
