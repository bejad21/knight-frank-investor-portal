'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { usePortal } from '@/features/shell/portal';
import { useDefaultView } from '@/features/shell/useDefaultView';
import { filtersToQuery, readFilters } from '@/lib/search';
import { taTarget } from '@/lib/typeahead';
import type { Filters } from '@/lib/types';
import { useSearchContext } from './useSearch';

/**
 * What happens when the search field is submitted: a new search for the words. On the results page the current view
 * is kept, and an empty box only clears the text.
 */
export function useKeywordSearch(onResults: boolean): (q: string) => void {
  const router = useRouter();
  const params = useSearchParams();
  const { design } = usePortal();
  const view = useDefaultView();
  const ctx = useSearchContext();
  return (raw) => {
    const q = raw.trim();
    const current = onResults ? readFilters(params) : null;
    const keep = (current?.view as Filters['view']) || view;
    const f: Filters = !q && current ? { ...current, text: '' } : { ...taTarget(q, ctx), view: keep };
    router.push(`${design.root}/search${filtersToQuery(f)}`);
  };
}
