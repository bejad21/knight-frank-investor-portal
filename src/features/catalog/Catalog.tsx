'use client';

/** Fills the shared listings before anything below it draws. */
import { useEffect, type ReactNode } from 'react';
import { loadCatalog } from '@/lib/domain';
import type { SampleData } from '@/lib/types';

export function Catalog({ data, children }: { data: SampleData | null; children: ReactNode }) {
  if (data) loadCatalog(data);
  // Listings that arrive after the page opened, as they do on signing in, still need the staff desk's changes.
  useEffect(() => {
    if (data && window.localStorage.getItem('kfm:adm')) window.dispatchEvent(new CustomEvent('kfm:changed', { detail: 'adm' }));
  }, [data]);
  return <>{children}</>;
}
