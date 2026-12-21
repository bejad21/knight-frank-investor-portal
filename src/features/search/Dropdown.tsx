'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Chev } from '@/features/shell/icons';

export type Choice = readonly [value: string, label: string];

interface Props {
  /** Spoken name of the control, also used as the list's label. */
  name: string;
  value: string;
  choices: ReadonlyArray<Choice>;
  onChange: (value: string) => void;
  /** How many results picking a choice would give; choices that give none are dimmed. */
  count?: (value: string) => number;
  /** Set as part of a heading, taking the heading's type, with a rule under it instead of a box. */
  big?: boolean;
}

/**
 * The site's own dropdown: a button that opens a listbox beside it. The list is portalled to the page body so no
 * scrolling parent can clip it, and it opens upward when there is more room above. A hidden native select mirrors
 * the value for the same DOM shape as the static designs.
 */
export function Dropdown({ name, value, choices, onChange, count, big }: Props) {
  const id = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const [pos, setPos] = useState<{ left: number; minWidth: number; top?: number; bottom?: number }>({ left: 0, minWidth: 0 });
  const typed = useRef({ text: '', timer: undefined as ReturnType<typeof setTimeout> | undefined });

  const selected = Math.max(0, choices.findIndex(([v]) => v === value));
  const place = () => {
    const el = btn.current;
    const ul = list.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) { setOpen(false); return; }
    const h = Math.min(ul?.scrollHeight ?? 0, 18 * 16);
    const up = innerHeight - r.bottom < h + 12 && r.top > h;
    setPos({
      left: Math.max(8, Math.min(r.left, innerWidth - Math.max(ul?.offsetWidth ?? 0, r.width, 200) - 8)),
      minWidth: Math.max(r.width, 176),
      ...(up ? { bottom: innerHeight - r.top + 4 } : { top: r.bottom + 4 }),
    });
  };

  const show = () => {
    setAt(selected);
    place();
    setOpen(true);
  };
  const close = (focus: boolean) => {
    setOpen(false);
    if (focus) btn.current?.focus();
  };
  const pick = (i: number) => {
    const v = choices[i][0];
    close(true);
    if (v !== value) onChange(v);
  };

  useEffect(() => {
    if (!open) return;
    list.current?.focus({ preventScroll: true });
    place();
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!list.current?.contains(t) && !btn.current?.contains(t)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    addEventListener('scroll', place, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', away);
      removeEventListener('scroll', place);
    };
    // place only reads refs and window size.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(`${id}o${at}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, at, id]);

  const onKey = (e: KeyboardEvent) => {
    const n = choices.length;
    if (e.key === 'ArrowDown') { e.preventDefault(); setAt((at + 1) % n); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((at - 1 + n) % n); }
    else if (e.key === 'Home') { e.preventDefault(); setAt(0); }
    else if (e.key === 'End') { e.preventDefault(); setAt(n - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(at); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
    else if (e.key === 'Tab') close(false);
    else if (e.key.length === 1) {
      // Typing a few letters jumps to the first choice that starts with them.
      const t = typed.current;
      t.text += e.key.toLowerCase();
      clearTimeout(t.timer);
      t.timer = setTimeout(() => { t.text = ''; }, 600);
      const i = choices.findIndex(([, l]) => l.toLowerCase().startsWith(t.text));
      if (i >= 0) setAt(i);
    }
  };

  return (
    <div className={big ? 'dd big' : 'dd'}>
      <button
        ref={btn}
        type="button"
        className="dd-b"
        data-name={name}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}l` : undefined}
        aria-label={`${name}: ${choices[selected]?.[1]}`}
        onClick={() => (open ? close(true) : show())}
        onKeyDown={(e) => {
          if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show(); }
        }}
      >
        <span>{choices[selected]?.[1]}</span>
        <Chev />
      </button>
      <select className="dd-native" tabIndex={-1} aria-hidden="true" value={value} onChange={(e) => onChange(e.target.value)}>
        {choices.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      {open &&
        createPortal(
          <ul
            ref={list}
            id={`${id}l`}
            className="dd-list"
            role="listbox"
            tabIndex={-1}
            aria-label={name}
            aria-activedescendant={`${id}o${at}`}
            style={{ ...pos, maxHeight: '18rem' }}
            onKeyDown={onKey}
            onPointerDown={(e) => {
              const li = (e.target as Element).closest('li');
              if (li) { e.preventDefault(); pick(Number(li.dataset.i)); }
            }}
            onMouseMove={(e) => {
              const li = (e.target as Element).closest('li');
              if (li) setAt(Number(li.dataset.i));
            }}
          >
            {choices.map(([v, l], i) => {
              const n = count?.(v);
              return (
                <li
                  key={v}
                  id={`${id}o${i}`}
                  role="option"
                  data-i={i}
                  data-v={v}
                  aria-selected={v === value || undefined}
                  className={[i === at ? 'act' : '', n === 0 ? 'zero' : ''].filter(Boolean).join(' ') || undefined}
                >
                  {l}
                  {n != null && <small className="kf-n">{n}</small>}
                </li>
              );
            })}
          </ul>,
          document.body,
        )}
    </div>
  );
}
