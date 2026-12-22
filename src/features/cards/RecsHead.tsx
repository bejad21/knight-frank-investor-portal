'use client';

import Link from 'next/link';
import { usePortal } from '@/features/shell/portal';

export function RecsHead({ id, className = '' }: { id?: string; className?: string }) {
  const { design } = usePortal();
  return (
    <div className={`rhead ${className}`.trim()}>
      <h2 id={id}>Recommended for you</h2>
      <p>
        <span>Based on your mandate</span>
        <Link className="rchg" href={`${design.root}/account?tab=mand`}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4.5h6M11.5 4.5H14M2 11.5h2.5M7.5 11.5H14" /><circle cx="9.75" cy="4.5" r="1.75" /><circle cx="5.75" cy="11.5" r="1.75" /></svg>
          Change your mandate
        </Link>
      </p>
    </div>
  );
}
