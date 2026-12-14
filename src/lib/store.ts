'use client';

import { useCallback, useEffect, useState } from 'react';

// Same key prefix as the static designs, so a browser that used one keeps its settings in the other.
const PREFIX = 'kfm:';
const CHANGED = 'kfm:changed';

export function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw == null ? fallback : ((JSON.parse(raw) as T | null) ?? fallback);
  } catch {
    return fallback;
  }
}

function writeStored<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Private browsing refuses writes; the value then lives only until the page closes.
  }
  window.dispatchEvent(new CustomEvent(CHANGED, { detail: key }));
}

/** For code that keeps the same keys but stringifies for itself (the assistant engine), so the pages still hear of the change. */
export const storageBridge = {
  getItem: (fullKey: string): string | null => window.localStorage.getItem(fullKey),
  setItem(fullKey: string, raw: string): void {
    window.localStorage.setItem(fullKey, raw);
    window.dispatchEvent(new CustomEvent(CHANGED, { detail: fullKey.slice(PREFIX.length) }));
  },
};

/**
 * State kept in localStorage. The first render always returns the fallback so the server and the browser
 * agree, and the stored value is read right after mount. `ready` turns true once that read has happened.
 */
export function usePersisted<T>(key: string, fallback: T): [T, (next: T | ((prev: T) => T)) => void, boolean] {
  const [value, setValue] = useState<T>(fallback);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setValue(readStored(key, fallback));
    setReady(true);
    // Another component or another tab changed the same key.
    const sync = (e: Event) => {
      const changed = e instanceof StorageEvent ? e.key?.slice(PREFIX.length) : (e as CustomEvent<string>).detail;
      if (changed === key) setValue(readStored(key, fallback));
    };
    window.addEventListener('storage', sync);
    window.addEventListener(CHANGED, sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(CHANGED, sync);
    };
    // The fallback is a literal at the call site; only the key decides what is read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      const resolved = typeof next === 'function' ? (next as (prev: T) => T)(readStored(key, fallback)) : next;
      writeStored(key, resolved);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  return [value, set, ready];
}
