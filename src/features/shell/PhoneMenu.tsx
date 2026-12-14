'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { ALL, REGIONS, SECTORS } from '@/lib/domain';
import { SECTOR_SHORT } from '@/lib/mandate';
import { Chev } from './icons';
import { usePortal } from './portal';

const Ico = ({ d }: { d: string }) => (
  <svg viewBox="0 0 20 20" aria-hidden="true">{d.split(' M').map((p, i) => <path key={i} d={i ? 'M' + p : p} />)}</svg>
);
const IC = {
  reg: 'M10 2.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15Z M2.5 10h15M10 2.5c2.3 2.2 3.3 4.7 3.3 7.5s-1 5.3-3.3 7.5c-2.3-2.2-3.3-4.7-3.3-7.5s1-5.3 3.3-7.5Z',
  opp: 'M3 17V7l5-3v13M8 17V9l9 2v6M2 17h16M5.5 9.5h.01M5.5 12.5h.01M12 13h2',
  pf: 'M3 16.5h14M5 16.5V10M9 16.5V5M13 16.5V8M17 16.5V12',
  sl: 'M5.5 3h9v14L10 13.5 5.5 17Z',
  ai: 'M10 2.5 11.7 8l5.8 1.7-5.8 1.7L10 17l-1.7-5.6L2.5 9.7 8.3 8Z',
  find: 'M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z M13.2 13.2l4 4',
};

/**
 * The menu behind the hamburger button on phones and small tablets. It is always in the page; the stylesheet
 * hides it on wide screens.
 */
export function PhoneMenu({ open, onClose, openTeam }: { open: boolean; onClose: () => void; openTeam: (btn: HTMLElement) => void }) {
  const { design, saved, profile } = usePortal();
  const pathname = usePathname();
  const root = design.root;
  const section = pathname.slice(root.length).split('/')[1] ?? '';
  const [expanded, setExpanded] = useState<string | null>(null);

  // Opening the menu expands the group the page belongs to.
  useEffect(() => {
    if (!open) return;
    setExpanded(section === 'search' ? 'opp' : section === 'portfolio' ? 'pf' : section === 'shortlist' ? 'sl' : section === 'home' || section === '' ? 'reg' : null);
  }, [open, section]);

  useEffect(() => {
    document.documentElement.classList.toggle('mm-lock', open);
    return () => document.documentElement.classList.remove('mm-lock');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const wide = matchMedia('(max-width: 56rem)');
    const grow = () => !wide.matches && onClose();
    document.addEventListener('keydown', key);
    wide.addEventListener('change', grow);
    return () => {
      document.removeEventListener('keydown', key);
      wide.removeEventListener('change', grow);
    };
  }, [open, onClose]);

  // A new page closes the menu.
  useEffect(onClose, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const counts = REGIONS.map(([k]) => ALL.filter((p) => p.region === k).length);
  const li = (href: string, label: string, n?: number): ReactNode => (
    <li key={href} className={n != null ? 'cn' : undefined}>
      <Link href={`${root}${href}`} onClick={onClose}>
        <span>{label}</span>
        {n != null && <b aria-label={`${n} investments`}>{n}</b>}
      </Link>
    </li>
  );
  const group = (id: string, ico: string, title: string, href: string, sub: ReactNode, badge?: number, kind = '') => (
    <div className={`mm-g${expanded === id ? ' on' : ''}`} data-g={id}>
      <div className="mm-row">
        <Link className="mm-main" href={`${root}${href}`} onClick={onClose}>
          <Ico d={ico} />
          <span>{title}</span>
          {badge != null && <b>{badge}</b>}
        </Link>
        <button
          type="button"
          className="mm-tg"
          aria-expanded={expanded === id}
          aria-controls={`mm-${id}`}
          aria-label={`Show ${title} options`}
          onClick={() => setExpanded(expanded === id ? null : id)}
        >
          <Chev className="mm-ch" />
        </button>
      </div>
      <ul id={`mm-${id}`} className={`mm-sub ${kind}`}>{sub}</ul>
    </div>
  );

  return (
    <>
      <div className="mm" id="mm" role="dialog" aria-label="Menu">
        <div className="mm-in">
          <button type="button" className="mm-team" aria-haspopup="menu" aria-expanded="false" onClick={(e) => openTeam(e.currentTarget)}>
            <span><small>Prepared for {profile.org}</small><b>Your Knight Frank team</b></span>
            <Chev className="mm-ch" />
          </button>
          {group('reg', IC.reg, 'Discover', '/home', REGIONS.map(([k, n], i) => li(`/search?region=${k}&view=cards`, n, counts[i])), undefined, 'two')}
          {group('opp', IC.opp, 'Investments', '/search?view=cards', [
            li('/search?view=cards', 'All investments', ALL.length),
            li('/search?view=map', 'On the map'),
            li('/search?view=table', 'As a table'),
            li('/search?sort=fit&view=cards', 'Closest to my mandate'),
            ...SECTORS.map(([k, n]) => li(`/search?sector=${k}&view=cards`, SECTOR_SHORT[k] || n)),
          ], undefined, 'two')}
          {group('pf', IC.pf, 'Portfolio', '/portfolio', [['perf', 'Performance'], ['lease', 'Income and leases'], ['exp', 'Exposure'], ['mand', 'Your mandate'], ['hold', 'Holdings']].map(([k, n]) => li(`/portfolio?tab=${k}`, n)))}
          {group('sl', IC.sl, 'Shortlist', '/shortlist', [['saved', 'Saved'], ['compare', 'Compare'], ['mand', 'Mandate'], ['act', 'Activity']].map(([k, n]) => li(`/shortlist?tab=${k}`, n)), saved.length)}
          <div className="mm-act">
            <button type="button" className="mm-ask" onClick={() => { onClose(); window.dispatchEvent(new CustomEvent('kf:ai')); }}>
              <Ico d={IC.ai} /><span>Ask AI</span>
            </button>
            <button type="button" className="mm-find" onClick={() => { onClose(); setTimeout(() => window.dispatchEvent(new CustomEvent('kf:palette')), 60); }}>
              <Ico d={IC.find} /><span>Search</span>
            </button>
          </div>
        </div>
      </div>
      <div className="mm-scrim" onClick={onClose} />
    </>
  );
}
