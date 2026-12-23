'use client';

import { usePathname } from 'next/navigation';
import { AssetRoute } from '@/features/asset/AssetRoute';
import { NotFound } from '@/features/shell/NotFound';
import { Shell } from '@/features/shell/Shell';

export function Missing({ root }: { root: string }) {
  const slug = usePathname().match(/\/asset\/([^/]+)\/?$/)?.[1];
  if (!slug) return <NotFound root={root} />;
  return <Shell nav="search"><AssetRoute slug={decodeURIComponent(slug)} /></Shell>;
}
