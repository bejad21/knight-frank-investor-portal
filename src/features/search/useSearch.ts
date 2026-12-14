'use client';

import { useMemo } from 'react';
import { usePortal } from '@/features/shell/portal';
import { search } from '@/lib/search';
import type { SearchContext } from '@/lib/search';
import type { Filters } from '@/lib/types';

/** Settings, mandate and signed NDAs bundled the way the search functions take them. */
export function useSearchContext(): SearchContext {
  const { settings, mandate, ndas } = usePortal();
  return useMemo(() => ({ settings, mandate, ndas }), [settings, mandate, ndas]);
}

export function useSearchResults(f: Filters) {
  const ctx = useSearchContext();
  // The filters object is rebuilt on every render from the address, so its serialised form is the stable key.
  const key = JSON.stringify(f);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => search(f, ctx), [key, ctx]);
}
