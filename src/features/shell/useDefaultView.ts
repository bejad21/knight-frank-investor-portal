'use client';

import { useEffect, useState } from 'react';

export type ResultView = 'split' | 'cards' | 'table' | 'map';

/**
 * The results view a link should open with: cards up to 1200 px wide (phones, tablets, small laptops), split list and map above that.
 * The first render assumes a wide screen so the server and browser agree; the real width is read after mount.
 */
export function useDefaultView(): 'split' | 'cards' {
  const [view, setView] = useState<'split' | 'cards'>('split');
  useEffect(() => {
    const q = matchMedia('(max-width: 75rem)');
    const set = () => setView(q.matches ? 'cards' : 'split');
    set();
    q.addEventListener('change', set);
    return () => q.removeEventListener('change', set);
  }, []);
  return view;
}
