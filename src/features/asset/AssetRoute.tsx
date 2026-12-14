'use client';

/** Looks an investment up in the catalogue as it stands in this browser, which the staff desk can change. */
import Link from 'next/link';
import { usePortal } from '@/features/shell/portal';
import { bySlug } from '@/lib/domain';
import { AssetPageA } from './AssetPageA';

export function AssetRoute({ slug }: { slug: string }) {
  const { design, ready } = usePortal();
  const p = bySlug(slug);
  if (p) return <AssetPageA p={p} />;
  // Before the browser's records are read, an unfamiliar address is not yet known to be wrong.
  if (!ready) return <main id="main" className="wrap asset" />;
  return (
    <main id="main" className="wrap">
      <div className="empty">
        <h2>That investment is not available</h2>
        <p>It may have been withdrawn.</p>
        <p><Link className="btn" href={`${design.root}/search`}>Browse investments</Link></p>
      </div>
    </main>
  );
}
