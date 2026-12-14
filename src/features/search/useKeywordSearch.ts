'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { usePortal } from '@/features/shell/portal';
import { useDefaultView } from '@/features/shell/useDefaultView';
import { filtersToQuery, readFilters } from '@/lib/search';
import { taSmart } from '@/lib/typeahead';
import type { Filters } from '@/lib/types';
import { useSearchContext } from './useSearch';

/**
 * What happens when the search field is submitted: words that read as filters become filters, anything else
 * becomes a text search. On the results page the current view is kept.
 */
export function useKeywordSearch(onResults: boolean): (q: string) => void {
  const router = useRouter();
  const params = useSearchParams();
  const { design } = usePortal();
  const view = useDefaultView();
  const ctx = useSearchContext();
  return (raw) => {
    const q = raw.trim();
    const smart = q ? taSmart(q, ctx) : null;
    const current = onResults ? readFilters(params) : null;
    const f: Filters = smart
      ? { ...smart.f, view: (current?.view as Filters['view']) || view }
      : onResults
        ? { ...current, text: q }
        : { text: q, view };
    router.push(`${design.root}/search${filtersToQuery(f)}`);
  };
}
