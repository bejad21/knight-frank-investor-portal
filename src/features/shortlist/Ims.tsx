'use client';

import { usePortal } from '@/features/shell/portal';
import { bySlug } from '@/lib/domain';
import type { Property } from '@/lib/types';

/** A confidential investment keeps its code name until the NDA is signed. */
export function useImName() {
  const { ndas } = usePortal();
  return (p: Property) => (p.confidential && !ndas[p.slug] ? `Confidential, ${p.ref}` : p.name);
}

/** Investments whose memorandum the viewer has downloaded lift similar ones in the recommendations. */
export function useImBoost() {
  const { ims } = usePortal();
  return (p: Property) => (Object.keys(ims).some((s) => { const q = bySlug(s); return q && q.asset_class === p.asset_class && q.region === p.region; }) ? 1 : 0);
}
