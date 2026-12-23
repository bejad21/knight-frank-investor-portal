'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
import { usePortal } from '@/features/shell/portal';
import { mandateParts } from '@/lib/mandateFit';
import type { Property } from '@/lib/types';
import { Sic } from './Sic';

const TICK = <svg className="mf-st" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" /><path d="M7.6 12.4l3 3 5.8-6.2" /></svg>;
const CROSS = <svg className="mf-st" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" /><path d="M8.8 8.8l6.4 6.4M15.2 8.8l-6.4 6.4" /></svg>;
const CARET = <svg className="mfit-caret" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 8 5 5 5-5" /></svg>;

export function MandateFit({ p }: { p: Property }) {
  const { mandate, design, settings } = usePortal();
  const [open, setOpen] = useState(false);
  const id = useId();
  const parts = mandateParts(p, mandate, settings.cur);
  const met = parts.filter((x) => x.ok).length;
  const missed = parts.filter((x) => !x.ok).map((x) => x.label.toLowerCase());
  const missText = missed.length > 1 ? missed.slice(0, -1).join(', ') + ' and ' + missed.at(-1) : missed.join('');
  return (
    <div className="mfit">
      <button type="button" className="mfit-b" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="mfit-pips" aria-hidden="true">{parts.map((x) => <i key={x.key} className={x.ok ? undefined : 'miss'} />)}</span>
        <span className="mfit-t">
          Meets {met} of 5 parts of your mandate
          {missed.length > 0 && <small>Not met: {missText}</small>}
        </span>
        {CARET}
      </button>
      <div className={open ? 'mfit-f open' : 'mfit-f'} id={id} inert={!open}>
        <div>
          <ol aria-label="Your mandate, part by part">
            {parts.map((x, i) => (
              <li key={x.key} className={x.ok ? 'ok' : 'no'} style={{ '--i': i } as React.CSSProperties}>
                <Sic k={x.icon} />
                <div>
                  <b>{x.label}: {x.has}</b>
                  <small>You asked for {x.want}</small>
                  {!x.ok && <small className="gap">{x.gap}</small>}
                </div>
                <span className="mfit-s">{x.ok ? TICK : CROSS}{x.ok ? 'Met' : 'Not met'}</span>
              </li>
            ))}
          </ol>
          <Link className="link mfit-edit" href={`${design.root}/account?tab=mand`}>Edit your mandate</Link>
        </div>
      </div>
    </div>
  );
}
