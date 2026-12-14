'use client';

/** A text field with suggestions, styled as the site's own list in place of the browser's datalist popup. */
import { useRef, useState, type InputHTMLAttributes, type KeyboardEvent } from 'react';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  value: string;
  options: string[];
  onChange: (v: string) => void;
  listId: string;
};

export function Combo({ value, options, onChange, listId, ...rest }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);

  const q = value.trim().toLowerCase();
  const lo = (v: string) => v.toLowerCase();
  const hits = [...options.filter((v) => lo(v).startsWith(q)), ...(q ? options.filter((v) => !lo(v).startsWith(q) && lo(v).includes(q)) : [])].slice(0, 80);
  // Nothing to offer once the field already holds the only match.
  const shown = open && hits.length > 0 && !(hits.length === 1 && lo(hits[0]) === q);

  const lit = (v: string) => {
    const i = q ? lo(v).indexOf(q) : -1;
    return i < 0 ? v : <>{v.slice(0, i)}<b>{v.slice(i, i + q.length)}</b>{v.slice(i + q.length)}</>;
  };
  const pick = (v: string) => { onChange(v); setOpen(false); setAt(-1); };

  const onKey = (e: KeyboardEvent) => {
    if (!shown) return;
    const n = hits.length;
    if (e.key === 'ArrowDown') { e.preventDefault(); setAt((at + 1) % n); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((at - 1 + n) % n); }
    else if (e.key === 'Enter' && at >= 0) { e.preventDefault(); pick(hits[at]); }
    else if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); }
    else if (e.key === 'Tab') setOpen(false);
  };

  return (
    <>
      <input
        {...rest}
        ref={input}
        value={value}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={shown ? listId : undefined}
        aria-activedescendant={shown && at >= 0 ? `${listId}-${at}` : undefined}
        autoComplete="off"
        onChange={(e) => { onChange(e.target.value); setOpen(true); setAt(-1); }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKey}
      />
      {shown && (
        <ul className="cb-list" role="listbox" id={listId} style={{ top: (input.current?.offsetTop ?? 0) + (input.current?.offsetHeight ?? 0) - 1 }}>
          {hits.map((v, i) => (
            <li key={v} role="option" id={`${listId}-${i}`} aria-selected={i === at} className={i === at ? 'on' : undefined}
              ref={i === at ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
              onMouseDown={(e) => { e.preventDefault(); pick(v); }}>
              {lit(v)}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
