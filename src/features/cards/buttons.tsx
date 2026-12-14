'use client';

import { usePortal } from '@/features/shell/portal';
import type { Property } from '@/lib/types';

/** The bookmark button used in lists, tables and the lead card. `text` adds the words and the wide shape. */
export function SaveButton({ p, text = false }: { p: Property; text?: boolean }) {
  const { saved, toggleSaved } = usePortal();
  const on = saved.includes(p.slug);
  return (
    <button
      className={`save${on ? ' on' : ''}${text ? ' wide' : ''}`}
      aria-pressed={on}
      {...(text ? {} : { 'aria-label': `Shortlist ${p.name}`, 'data-tip': on ? 'On your shortlist' : 'Add to shortlist' })}
      onClick={() => toggleSaved(p.slug)}
    >
      <svg viewBox="0 0 16 18" aria-hidden="true"><path d="M2 1.5h12v14.6L8 12l-6 4.1z" /></svg>
      {text ? (on ? 'Shortlisted' : 'Add to shortlist') : null}
    </button>
  );
}

export function CompareButton({ p, text = false }: { p: Property; text?: boolean }) {
  const { cmp, toggleCmp } = usePortal();
  const on = cmp.includes(p.slug);
  return (
    <button
      className={`cmpi${text ? ' wide' : ''}`}
      aria-pressed={on}
      {...(text
        ? { title: on ? 'Remove from your comparison' : 'Compare up to four investments' }
        : { 'aria-label': `Compare ${p.name}`, 'data-tip': on ? 'In your comparison' : 'Add to comparison' })}
      onClick={() => toggleCmp(p.slug)}
    >
      {text && on ? (
        <svg viewBox="0 0 18 16" aria-hidden="true"><path d="M2.5 8.5 7 13l8.5-10" /></svg>
      ) : (
        <svg viewBox="0 0 18 16" aria-hidden="true"><rect x="1.5" y="1.5" width="6" height="13" /><rect x="10.5" y="1.5" width="6" height="13" /></svg>
      )}
      {text ? (on ? 'Comparing' : 'Add to compare') : null}
    </button>
  );
}
