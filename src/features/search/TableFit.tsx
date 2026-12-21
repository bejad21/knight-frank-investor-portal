'use client';

import { usePortal } from '@/features/shell/portal';
import { fit } from '@/lib/search';
import type { Property } from '@/lib/types';

export function TableFit({ p }: { p: Property }) {
  const { mandate } = usePortal();
  const f = fit(p, mandate);
  const all = f.miss.length === 0;
  return (
    <span className={all ? 'tf all' : 'tf'} title={all ? 'Meets all five parts of your mandate' : `Not met: ${f.miss.join('; ')}`}>
      <span className="tf-bar" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= f.met ? 'on' : ''} />)}
      </span>
      <b>{f.met} of 5</b>
      <span className="sr"> parts of your mandate met</span>
    </span>
  );
}
