export const Spark = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path d="M8 2l1.6 4.4L14 8l-4.4 1.6L8 14l-1.6-4.4L2 8l4.4-1.6Z" />
    <path d="M15 12l.8 2.2L18 15l-2.2.8L15 18l-.8-2.2L12 15l2.2-.8Z" />
  </svg>
);

export const Chev = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 12 8" aria-hidden="true">
    <path d="m1 1.5 5 5 5-5" />
  </svg>
);

export const Tick = () => (
  <svg viewBox="0 0 16 16" className="tick" aria-hidden="true">
    <path d="m3 8.5 3.2 3.2L13 5" />
  </svg>
);

export const SearchGlass = () => (
  <svg className="kf-i" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </svg>
);

export const Send = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path d="M3 10h13M11 5l5 5-5 5" />
  </svg>
);

/** Small line icons used inside menus; each is a path set on a 20 by 20 grid. */
export const PI = {
  phone: 'M5.2 3h2.6l1.3 3.4-1.7 1.2a9 9 0 0 0 4.7 4.7l1.2-1.7 3.4 1.3v2.6a1.6 1.6 0 0 1-1.7 1.6A12.5 12.5 0 0 1 3.6 4.7 1.6 1.6 0 0 1 5.2 3Z',
  mail: 'M3 5h14v10H3Z M3 6l7 5 7-5',
  camera: 'M3 7h2.5l1-2h7l1 2H17v9H3Z M10 8.7a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Z',
  user: 'M10 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z M4 17c.6-3 3-4.5 6-4.5s5.4 1.5 6 4.5',
  clock: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z M10 6v4l2.5 1.5',
  arrow: 'M4 10h11M11 6l4 4-4 4',
  whatsapp:
    'M10 2.5a7.5 7.5 0 0 0-6.4 11.4L2.5 17.5l3.7-1A7.5 7.5 0 1 0 10 2.5Z M7.7 6.7c.3-.4.7-.3.9.1l.5 1.1c.1.3 0 .5-.2.7l-.4.5a4.6 4.6 0 0 0 2.1 2.1l.5-.4c.2-.2.4-.3.7-.2l1.1.5c.4.2.5.6.1.9-.6.7-1.6 1-2.6.6a6.2 6.2 0 0 1-3.2-3.2c-.4-1 0-2 .5-2.7Z',
} as const;

export const Pico = ({ k }: { k: keyof typeof PI }) => (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    {PI[k].split(' M').map((d, i) => (
      <path key={i} d={i ? 'M' + d : d} />
    ))}
  </svg>
);
