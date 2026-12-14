import type { Property } from '@/lib/types';

/** "Confidential" and "Under offer" labels shown beside a name. */
export function Tags({ p }: { p: Property }) {
  return (
    <>
      {p.confidential && <i className="tag">Confidential</i>}
      {p.status === 'under_offer' && <i className="tag">Under offer</i>}
    </>
  );
}
