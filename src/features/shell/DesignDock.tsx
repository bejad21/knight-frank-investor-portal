'use client';

import { usePathname } from 'next/navigation';
import { DESIGNS, type DesignKey } from './designs';
import { usePortal } from './portal';

const LABELS: ReadonlyArray<readonly [DesignKey, string, string]> = [
  ['a', 'Design A', 'A'],
  ['b', 'Design B', 'B'],
  ['c', 'Design C', 'C'],
];

/**
 * The review switch at bottom left between the three designs. It keeps the page you are on, so the same
 * screen can be compared across designs. Each design is its own root layout, so it is a normal link.
 */
export function DesignDock() {
  const { design } = usePortal();
  const pathname = usePathname();
  const tail = pathname.slice(design.root.length);

  return (
    <div className="kf-dock" role="group" aria-label="Switch between the designs">
      <span className="kf-sw">
        {LABELS.map(([key, label, short]) => {
          const here = key === design.key;
          return (
            <a
              key={key}
              className="kf-seg"
              aria-label={label}
              href={here ? '#' : DESIGNS[key].root + tail}
              aria-current={here ? 'true' : undefined}
              onClick={(e) => {
                e.preventDefault();
                if (here) return;
                // Built at click time so the link carries the filters and hash of the page you are on now.
                location.href = DESIGNS[key].root + tail + location.search + location.hash;
              }}
            >
              <span className="lg">{label}</span>
              <span className="sh" aria-hidden="true">{short}</span>
            </a>
          );
        })}
      </span>
    </div>
  );
}
