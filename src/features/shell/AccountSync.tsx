'use client';

/** Fetches the investor's saved records when a page opens, then sends each change a moment after it happens. */
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { usePortal } from '@/features/shell/portal';
import { SIGNED_IN, SYNCED, markUnsent, pull, push } from '@/lib/sync';

export function AccountSync() {
  const path = usePathname();
  const { logAct } = usePortal();
  const signedInPage = path.split('/').length > 2;
  // Nothing is sent until the account's copy has arrived, or this browser's older one would replace it.
  const pulled = useRef<Promise<void> | null>(null);

  useEffect(() => {
    if (!signedInPage) { pulled.current = null; return; }
    pulled.current ??= pull().finally(() => {
      if (!window.sessionStorage.getItem(SIGNED_IN)) return;
      window.sessionStorage.removeItem(SIGNED_IN);
      logAct('Signed in', true);
    });
    let timer: ReturnType<typeof setTimeout>;
    let waiting = false;
    const send = () => { waiting = false; void pulled.current?.then(() => push()); };
    const changed = (e: Event) => {
      if (!SYNCED.includes((e as CustomEvent<string>).detail)) return;
      waiting = true;
      markUnsent();
      clearTimeout(timer);
      timer = setTimeout(send, 800);
    };
    const hidden = () => { if (waiting && document.visibilityState === 'hidden') { clearTimeout(timer); send(); } };
    window.addEventListener('kfm:changed', changed);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('kfm:changed', changed);
      document.removeEventListener('visibilitychange', hidden);
      clearTimeout(timer);
      if (waiting) send();
    };
  }, [signedInPage, logAct]);

  return null;
}
