'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import icons from '@/data/icons.json';
import { usePortal } from '@/features/shell/portal';
import { useFitHint } from '@/features/shell/useFitHint';
import { entries, findEntries, norm, type Entry } from '@/lib/palette';

// The icon markup is a fixed file in the repository, never user input.
const Icon = ({ name }: { name: string }) => <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: (icons as Record<string, string>)[name] }} />;

/** Marks where the first typed word sits in a title. */
function Marked({ text, q }: { text: string; q: string }) {
  const w = norm(q).split(/\s+/).filter(Boolean)[0];
  const i = w ? norm(text).indexOf(w) : -1;
  return i < 0 ? <>{text}</> : <>{text.slice(0, i)}<mark>{text.slice(i, i + w.length)}</mark>{text.slice(i + w.length)}</>;
}

const PALETTE_HINTS = ['Search investments, places or pages', 'Search the portal'];

/** Search the whole portal from the keyboard: Ctrl K or ⌘K, or the header button. */
export function CommandPalette() {
  const { design, settings, staff } = usePortal();
  const router = useRouter();
  const path = usePathname();
  const query = useSearchParams().toString();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const [hint, inputRef] = useFitHint(PALETTE_HINTS, input);
  const opener = useRef<HTMLElement | null>(null);

  // Phones have no room for the split map, so browsing opens as cards there.
  const view = typeof matchMedia === 'function' && matchMedia('(max-width: 75rem)').matches ? 'cards' : 'split';
  const all = useMemo(() => (open ? entries(view, settings, staff) : []), [open, view, settings, staff]);
  const found = useMemo(() => findEntries(all, q), [all, q]);

  const show = useCallback(() => {
    opener.current = document.activeElement as HTMLElement | null;
    setQ('');
    setAt(0);
    setOpen(true);
  }, []);
  const close = useCallback((back: boolean) => {
    setOpen(false);
    if (back) opener.current?.focus();
  }, []);

  useEffect(() => {
    const keys = (e: globalThis.KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'k') return;
      e.preventDefault();
      if (open) close(true);
      else show();
    };
    window.addEventListener('keydown', keys);
    window.addEventListener('kf:palette', show);
    return () => { window.removeEventListener('keydown', keys); window.removeEventListener('kf:palette', show); };
  }, [open, show, close]);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    document.documentElement.classList.add('kf-lock');
    return () => document.documentElement.classList.remove('kf-lock');
  }, [open]);

  // Going somewhere by any route, including the Back button, puts the palette away.
  useEffect(() => setOpen(false), [path, query]);

  const go = (e: Entry | undefined) => {
    if (!e) return;
    close(false);
    if (e.action === 'settings') document.querySelector<HTMLElement>('.mbtn.set')?.click();
    else if (e.action === 'advisor') window.dispatchEvent(new CustomEvent('kf:dialog', { detail: { name: 'enquire' } }));
    else if (e.action === 'ai') window.dispatchEvent(new CustomEvent('kf:ai'));
    else router.push(design.root + e.path);
  };

  const move = (to: number) => {
    if (!found.length) return;
    const next = (to + found.length) % found.length;
    setAt(next);
    document.getElementById(`kf-o${next}`)?.scrollIntoView({ block: 'nearest' });
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(at + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(at - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); go(found[at]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
    else if (e.key === 'Tab') { e.preventDefault(); input.current?.focus(); }
  };

  if (!open) return null;
  return (
    <div className="kf-pal" role="dialog" aria-modal="true" aria-label="Search the portal" onKeyDown={onKey}>
      <div className="kf-bd" onClick={() => close(true)} />
      <div className="kf-box">
        <div className="kf-in">
          <Icon name="Search" />
          <input ref={inputRef} type="text" role="combobox" aria-expanded="true" aria-controls="kf-pl" aria-autocomplete="list" aria-activedescendant={found.length ? `kf-o${at}` : undefined}
            placeholder={hint} autoComplete="off" spellCheck={false} aria-label="Search the portal" value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} />
          <button type="button" className="kf-esc" aria-label="Close search" onClick={() => close(true)}>Esc</button>
        </div>
        <ul id="kf-pl" role="listbox" aria-label="Results">
          {found.map((e, i) => (
            <Fragment key={`${e.group}-${e.title}`}>
              {e.group !== found[i - 1]?.group && <li role="presentation" className="grp">{e.group}</li>}
              <li role="option" id={`kf-o${i}`} aria-selected={i === at} onClick={() => go(e)} onMouseMove={() => setAt(i)}>
                <Icon name={e.icon} />
                <span className="tt"><b><Marked text={e.title} q={q} /></b>{e.sub && <small>{e.sub}</small>}</span>
                <span className="mm">{e.meta || e.hint || ''}</span>
              </li>
            </Fragment>
          ))}
          {!found.length && <li role="presentation" className="none">Nothing matches “{q}”. Try a place, an asset class, an investment, or a page such as holdings, activity or NDA.</li>}
        </ul>
        <p className="kf-ft"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>Esc</kbd> close</span></p>
      </div>
    </div>
  );
}
