'use client';

import { useState, type ReactNode } from 'react';
import { KCI } from './kc-icons';
import { usePortal } from '@/features/shell/portal';
import type { Property } from '@/lib/types';

/** A Phosphor "light" icon from the listing card set. */
export function Kci({ k }: { k: string }) {
  return (
    <svg className="kci" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
      {(KCI[k] ?? []).map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}

export const ChevL = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 2.5 4.5 8l5.5 5.5" /></svg>
);
export const ChevR = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 2.5 11.5 8 6 13.5" /></svg>
);

/** Price or income in a card: a currency code is set small in front of the figure, a missing figure is dimmed. */
export function Money({ value }: { value: string }) {
  if (value === 'On application' || value === 'Not disclosed') return <span className="na">{value}</span>;
  const m = value.match(/^([A-Z]{3}) (.+)$/);
  return m ? <><small>{m[1]}</small>{m[2]}</> : <>{value}</>;
}

export function useAccess(p: Property): { key: 'is-open' | 'is-nda' | 'is-signed'; label: string; title: string } {
  const { ndas } = usePortal();
  if (ndas[p.slug]) return { key: 'is-signed', label: 'NDA signed', title: 'You have signed the NDA for this investment' };
  if (p.confidential) return { key: 'is-nda', label: 'NDA required', title: 'Sign an NDA to see the name, address and documents' };
  return { key: 'is-open', label: 'No NDA', title: 'No NDA needed. Details and the data room are open.' };
}

/** The button that plays its tick animation once, on the press that turned it on. */
export function PopButton({ on, className, onPress, label, children }: { on: boolean; className: string; onPress: () => void; label?: string; children: ReactNode }) {
  const [pop, setPop] = useState(false);
  return (
    <button
      type="button"
      className={`${className}${on ? ' on' : ''}${pop ? ' pop' : ''}`}
      aria-pressed={on}
      aria-label={label}
      onClick={() => {
        onPress();
        if (!on) {
          setPop(true);
          setTimeout(() => setPop(false), 700);
        }
      }}
    >
      {children}
    </button>
  );
}