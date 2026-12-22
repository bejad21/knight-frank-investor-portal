'use client';

export function TabStrip<K extends string>({ tabs, on, label }: { tabs: [K, string, number | null][]; on: K; label: string }) {
  return (
    <div className="tablist sltabs" role="tablist" aria-label={label}>
      {tabs.map(([k, t, n]) => (
        <button key={k} role="tab" id={`pt-${k}`} aria-controls={`pp-${k}`} aria-selected={k === on} tabIndex={k === on ? 0 : -1} data-pt={k}
          onClick={() => { history.replaceState(null, '', `${location.pathname}?tab=${k}`); }}>
          {t}{n != null && <> <b>{n}</b></>}
        </button>
      ))}
    </div>
  );
}
