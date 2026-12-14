'use client';

/** The staff desk's confirmation bar. It sits outside the page so it survives the move that usually follows a save. */
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AdmIcon } from './AdmIcon';

interface Snack { text: string; link?: [label: string, href: string]; undo?: () => void }

export const snack = (detail: Snack): void => { window.dispatchEvent(new CustomEvent('kf:snack', { detail })); };

export function SnackHost() {
  const [shown, setShown] = useState<Snack | null>(null);
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const show = (e: Event) => {
      const next = (e as CustomEvent<Snack>).detail;
      setShown(next);
      setOn(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setOn(false), next.undo ? 8000 : 6000);
    };
    window.addEventListener('kf:snack', show);
    return () => {
      window.removeEventListener('kf:snack', show);
      clearTimeout(timer.current);
    };
  }, []);

  if (!shown) return null;
  return (
    <div id="admsnack" role="status" className={on ? 'on' : ''}>
      <span>{shown.text}</span>
      {shown.link && <Link href={shown.link[1]}>{shown.link[0]}</Link>}
      {shown.undo && <button type="button" onClick={() => { shown.undo?.(); setOn(false); }}>Undo</button>}
      <button type="button" className="x" aria-label="Dismiss" onClick={() => setOn(false)}><AdmIcon k="x" /></button>
    </div>
  );
}
