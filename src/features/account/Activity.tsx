'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { useRoomFiles } from '@/features/asset/DataRoom';
import { Photo } from '@/features/shell/Photo';
import { usePortal } from '@/features/shell/portal';
import { useScrollRow } from '@/features/shell/useScrollRow';
import { buildEvents, dayLabel, FILTER_OF, namesOf, type Event, type Filter, type Kind, type Message } from '@/lib/activity';
import { ALL } from '@/lib/domain';
import { kind, place } from '@/lib/format';
import { usePersisted } from '@/lib/store';
import type { Property } from '@/lib/types';
import { useImName } from '@/features/shortlist/Ims';

/** Phosphor Light (MIT). */
const PATH = {
  list: 'M82,64a6,6,0,0,1,6-6H216a6,6,0,0,1,0,12H88A6,6,0,0,1,82,64Zm134,58H88a6,6,0,0,0,0,12H216a6,6,0,0,0,0-12Zm0,64H88a6,6,0,0,0,0,12H216a6,6,0,0,0,0-12ZM44,54A10,10,0,1,0,54,64,10,10,0,0,0,44,54Zm0,128a10,10,0,1,0,10,10A10,10,0,0,0,44,182Zm0-64a10,10,0,1,0,10,10A10,10,0,0,0,44,118Z',
  pdf: 'M222,152a6,6,0,0,1-6,6H190v20h18a6,6,0,0,1,0,12H190v18a6,6,0,0,1-12,0V152a6,6,0,0,1,6-6h32A6,6,0,0,1,222,152ZM90,172a26,26,0,0,1-26,26H54v10a6,6,0,0,1-12,0V152a6,6,0,0,1,6-6H64A26,26,0,0,1,90,172Zm-12,0a14,14,0,0,0-14-14H54v28H64A14,14,0,0,0,78,172Zm84,8a34,34,0,0,1-34,34H112a6,6,0,0,1-6-6V152a6,6,0,0,1,6-6h16A34,34,0,0,1,162,180Zm-12,0a22,22,0,0,0-22-22H118v44h10A22,22,0,0,0,150,180ZM42,112V40A14,14,0,0,1,56,26h96a6,6,0,0,1,4.25,1.76l56,56A6,6,0,0,1,214,88v24a6,6,0,0,1-12,0V94H152a6,6,0,0,1-6-6V38H56a2,2,0,0,0-2,2v72a6,6,0,0,1-12,0ZM158,82h35.52L158,46.48Z',
  mail: 'M224,50H32a6,6,0,0,0-6,6V192a14,14,0,0,0,14,14H216a14,14,0,0,0,14-14V56A6,6,0,0,0,224,50ZM208.58,62,128,135.86,47.42,62ZM216,194H40a2,2,0,0,1-2-2V69.64l86,78.78a6,6,0,0,0,8.1,0L218,69.64V192A2,2,0,0,1,216,194Z',
  signature: 'M232,170H60.6c3.34-6.54,6.73-13.35,10.06-20.29a26.64,26.64,0,0,0,4.3.35c14.23,0,31.09-11.12,50.33-33.22,1,3,2.2,6.25,3.68,9.56,6.89,15.45,15.68,23.39,26.14,23.6h.39c8.81,0,17.71-5.77,27-17.58C188.33,140.68,201.62,150,232,150a6,6,0,0,0,0-12c-39.69,0-41.88-16.61-42-18.06a5.83,5.83,0,0,0-4.15-5.8,6.09,6.09,0,0,0-6.88,2.59C166.81,135.4,158.9,138.06,155.34,138c-10.78-.21-19.11-23.68-21.46-35a6,6,0,0,0-10.57-2.53C104.64,123.86,88,137,76.18,137.92,100,85.84,107.23,52.7,98.23,36.78,95.44,31.86,89.66,26,77.91,26c-15,0-27,14.62-32.82,40.1C38.28,95.94,42.12,132,59.62,145c-4.15,8.64-8.4,17.08-12.52,25H24a6,6,0,0,0,0,12H40.76C28.65,204.58,19,220.66,18.86,220.91a6,6,0,1,0,10.28,6.18c.16-.26,11.56-19.27,25.21-45.09H232a6,6,0,0,0,0-12ZM56.79,68.77C61.05,50.08,69.34,38,77.91,38c6.4,0,8.64,2.51,9.87,4.69,4,7,6,28.15-22.88,91C54.59,123.39,50.73,95.3,56.79,68.77Z',
  eye: 'M245.48,125.57c-.34-.78-8.66-19.23-27.24-37.81C201,70.54,171.38,50,128,50S55,70.54,37.76,87.76c-18.58,18.58-26.9,37-27.24,37.81a6,6,0,0,0,0,4.88c.34.77,8.66,19.22,27.24,37.8C55,185.47,84.62,206,128,206s73-20.53,90.24-37.75c18.58-18.58,26.9-37,27.24-37.8A6,6,0,0,0,245.48,125.57ZM128,194c-31.38,0-58.78-11.42-81.45-33.93A134.77,134.77,0,0,1,22.69,128,134.56,134.56,0,0,1,46.55,95.94C69.22,73.42,96.62,62,128,62s58.78,11.42,81.45,33.94A134.56,134.56,0,0,1,233.31,128C226.94,140.21,195,194,128,194Zm0-112a46,46,0,1,0,46,46A46.06,46.06,0,0,0,128,82Zm0,80a34,34,0,1,1,34-34A34,34,0,0,1,128,162Z',
  bookmark: 'M184,34H72A14,14,0,0,0,58,48V224a6,6,0,0,0,9.18,5.09l60.81-38,60.83,38A6,6,0,0,0,198,224V48A14,14,0,0,0,184,34Zm2,179.17-54.83-34.26a6,6,0,0,0-6.36,0L70,213.17V48a2,2,0,0,1,2-2H184a2,2,0,0,1,2,2Z',
  compare: 'M104,34H64A14,14,0,0,0,50,48V208a14,14,0,0,0,14,14h40a14,14,0,0,0,14-14V48A14,14,0,0,0,104,34Zm2,174a2,2,0,0,1-2,2H64a2,2,0,0,1-2-2V48a2,2,0,0,1,2-2h40a2,2,0,0,1,2,2ZM192,34H152a14,14,0,0,0-14,14V208a14,14,0,0,0,14,14h40a14,14,0,0,0,14-14V48A14,14,0,0,0,192,34Zm2,174a2,2,0,0,1-2,2H152a2,2,0,0,1-2-2V48a2,2,0,0,1,2-2h40a2,2,0,0,1,2,2Z',
  target: 'M220.06,84a102.06,102.06,0,1,1-24.31-32.27l24-24a6,6,0,0,1,8.48,8.49l-96,96a6,6,0,1,1-8.48-8.49l29.39-29.4a42,42,0,1,0,16.78,31.24,6,6,0,1,1,12-.68A54,54,0,1,1,161.7,85.83l25.54-25.55a89.91,89.91,0,1,0,22,28.93A6,6,0,1,1,220.06,84Z',
  search: 'M228.24,219.76l-51.38-51.38a86.15,86.15,0,1,0-8.48,8.48l51.38,51.38a6,6,0,0,0,8.48-8.48ZM38,112a74,74,0,1,1,74,74A74.09,74.09,0,0,1,38,112Z',
  download: 'M222,144v64a6,6,0,0,1-6,6H40a6,6,0,0,1-6-6V144a6,6,0,0,1,12,0v58H210V144a6,6,0,0,1,12,0Zm-98.24,4.24a6,6,0,0,0,8.48,0l40-40a6,6,0,0,0-8.48-8.48L134,129.51V32a6,6,0,0,0-12,0v97.51L92.24,99.76a6,6,0,0,0-8.48,8.48Z',
  check: 'M228.24,76.24l-128,128a6,6,0,0,1-8.48,0l-56-56a6,6,0,0,1,8.48-8.48L96,191.51,219.76,67.76a6,6,0,0,1,8.48,8.48Z',
  user: 'M128,26A102,102,0,1,0,230,128,102.12,102.12,0,0,0,128,26ZM71.44,198a66,66,0,0,1,113.12,0,89.8,89.8,0,0,1-113.12,0ZM94,120a34,34,0,1,1,34,34A34,34,0,0,1,94,120Zm99.51,69.64a77.53,77.53,0,0,0-40-31.38,46,46,0,1,0-51,0,77.53,77.53,0,0,0-40,31.38,90,90,0,1,1,131,0Z',
};
const Ic = ({ k }: { k: keyof typeof PATH }) => <svg viewBox="0 0 256 256" aria-hidden="true"><path d={PATH[k]} /></svg>;

const ICON: Record<Kind, keyof typeof PATH> = { view: 'eye', save: 'bookmark', cmp: 'compare', mand: 'target', doc: 'pdf', im: 'pdf', msg: 'mail', nda: 'signature', other: 'user' };
const FILTERS: [Filter, string, keyof typeof PATH, string][] = [['all', 'All activity', 'list', 'avall'], ['doc', 'Documents', 'pdf', 'ims'], ['msg', 'Messages', 'mail', 'msgs'], ['nda', 'Signed NDAs', 'signature', 'nda'], ['view', 'Viewing and saving', 'eye', 'avview']];

function Again({ p }: { p: Property }) {
  const { get } = useRoomFiles(p);
  return <button type="button" className="av-again" data-im={p.slug} onClick={() => get('5.1')}><Ic k="download" /><span>Download again</span></button>;
}

function Card({ e, root }: { e: Event; root: string }) {
  const nameOf = useImName();
  const p = e.p;
  const href = p ? `${root}/asset/${p.slug}` : '';
  const link = p && <Link href={href}>{nameOf(p)}</Link>;
  const time = e.time ? <time>{e.time}</time> : null;
  if (e.t === 'im' && p) {
    return (
      <>
        <div className="av-l1"><b>{e.text}</b>{time}</div>
        <div className="av-rich">
          <Link href={href} tabIndex={-1} aria-hidden="true"><Photo id={p.photos[0]} /></Link>
          <div><h4>{link}</h4><small>{`${kind(p)}, ${place(p)}${(e.downloads ?? 0) > 1 ? `. Downloaded ${e.downloads} times` : ''}`}</small></div>
          <Again p={p} />
        </div>
      </>
    );
  }
  if (e.signed) {
    return (
      <>
        <div className="av-l1"><b>{e.text}</b><span>{link}</span>{time}</div>
        <div className="av-stamp">
          <span className="av-seal" aria-hidden="true"><Ic k="signature" /></span>
          <div>
            <p>{`Signed by ${[e.signed.name, e.signed.role].filter(Boolean).join(', ')}${e.time ? '' : ` on ${e.signed.at}`}. The data room is open to you.`}</p>
            <Link href={`${href}?tab=room`}>Open the data room</Link>
          </div>
        </div>
      </>
    );
  }
  if (e.message) {
    const f = e.message.from;
    return (
      <>
        <div className="av-l1"><b>{e.text}</b>{link && <span>about {link}</span>}{time}</div>
        <p className="av-say">{e.message.text}</p>
        <p className="av-meta"><em><Ic k="check" />Sent</em><span>{f ? `From ${f.name}, ${f.org}${f.phone ? ', ' + f.phone : ''}. ` : ''}Your advisor replies by email.</span></p>
      </>
    );
  }
  const found = p && namesOf(p).find((n) => e.text.includes(n));
  const [before, ...after] = found ? e.text.split(found) : [e.text];
  return (
    <div className="av-l1">
      <span>{before}{found && <><Link href={href}>{found}</Link>{after.join(found)}</>}</span>
      {time}
    </div>
  );
}

const isBig = (e: Event) => e.t === 'im' || !!e.message || !!e.signed;

export function Activity() {
  const { acts, ndas, ims, design } = usePortal();
  const [messages] = usePersisted<Message[]>('enquiries', []);
  const nameOf = useImName();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const set = useRef<HTMLDivElement>(null);
  const setRow = useScrollRow(filter, set);
  const feed = useRef<HTMLDivElement>(null);

  const events = buildEvents({ log: acts, ims, ndas, messages }, ALL);
  const count = (k: Filter) => (k === 'all' ? events.length : events.filter((e) => FILTER_OF[e.t] === k).length);
  const q = query.trim().toLowerCase();
  const shown = events.filter((e) => (filter === 'all' || FILTER_OF[e.t] === filter)
    && (!q || [e.text, e.p ? nameOf(e.p) : '', e.message?.text ?? '', isBig(e) ? '' : FILTER_OF[e.t]].join(' ').toLowerCase().includes(q)));
  const days: [string, Event[]][] = [];
  for (const e of shown) {
    const day = dayLabel(e.when);
    if (days.at(-1)?.[0] === day) days.at(-1)![1].push(e);
    else days.push([day, [e]]);
  }
  const oldest = [...events].reverse().find((e) => e.when);
  const many = (n: number, one: string, more: string) => <><strong>{n}</strong> {n === 1 ? one : more}</>;

  // The marker sits beside the chosen filter, and the spine fills as the feed passes the middle of the screen.
  const draw = useCallback(() => {
    const b = set.current?.querySelector<HTMLElement>('.av-f[aria-pressed=true]');
    const mark = set.current?.querySelector<HTMLElement>('.av-mark');
    if (b && mark) {
      mark.style.setProperty('--y', b.offsetTop + 'px');
      mark.style.setProperty('--h', b.offsetHeight + 'px');
    }
    const f = feed.current;
    if (!f || !f.offsetHeight) return;
    const r = f.getBoundingClientRect();
    f.querySelector<HTMLElement>('.av-spine i')?.style.setProperty('--p', (Math.max(0, Math.min(1, (innerHeight * 0.55 - r.top) / r.height)) * 100).toFixed(1) + '%');
  }, []);
  useEffect(() => {
    const sized = new ResizeObserver(draw);
    if (set.current) sized.observe(set.current);
    if (feed.current) sized.observe(feed.current);
    addEventListener('scroll', draw, { passive: true });
    return () => {
      sized.disconnect();
      removeEventListener('scroll', draw);
    };
  }, [draw]);
  useEffect(draw, [draw, filter, query]);

  // A link ending in #msgs, #nda or #ims opens with that filter chosen.
  useEffect(() => {
    const arrive = () => {
      const hit = FILTERS.find(([, , , id]) => location.hash === '#' + id);
      if (hit) setFilter(hit[0]);
    };
    arrive();
    addEventListener('hashchange', arrive);
    addEventListener('kf:activity', arrive);
    return () => {
      removeEventListener('hashchange', arrive);
      removeEventListener('kf:activity', arrive);
    };
  }, []);

  return (
    <section className="acv" aria-labelledby="ah">
      <div className="av-tl">
        <div className="av-fl">
          <h2 className="av-h" id="ah">Your activity</h2>
          <div className="av-find">
            <Ic k="search" />
            <input type="search" placeholder="Search your activity" aria-label="Search your activity" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="av-set" role="group" aria-label="Filter activity" ref={setRow}>
            <i className="av-mark" aria-hidden="true" />
            {FILTERS.map(([k, label, icon, id]) => (
              <button key={k} type="button" className="av-f" id={id} data-avf={k} aria-pressed={k === filter} onClick={() => setFilter(k)}>
                <Ic k={icon} /><span>{label}</span><b>{count(k)}</b>
              </button>
            ))}
          </div>
          <div className="av-facts">
            <p>{many(events.filter((e) => e.t === 'im').length, 'memorandum', 'memoranda')}, {many(count('nda'), 'NDA', 'NDAs')}, {many(count('msg'), 'message', 'messages')}</p>
            <p>Knight Frank records each download and each signature.</p>
          </div>
        </div>
        <div className="av-feed" ref={feed}>
          <div className="av-spine" aria-hidden="true"><i /></div>
          {days.flatMap(([day, list]) => [
            <div className="av-day" key={day} data-day={day}><h3>{day}</h3><span>{list.length} {list.length === 1 ? 'event' : 'events'}</span></div>,
            ...list.map((e) => {
              const i = events.indexOf(e);
              return (
                <div key={`${e.t}-${i}`} className={`av-ev av-${e.t}${isBig(e) ? ' av-big' : ''}`} style={{ '--i': Math.min(i, 8) } as CSSProperties}>
                  <span className="av-node" aria-hidden="true"><Ic k={ICON[e.t]} /></span>
                  <div className="av-card"><Card e={e} root={design.root} /></div>
                </div>
              );
            }),
          ])}
          <p className="av-none" role="status" hidden={shown.length > 0}>Nothing matches that. Try another word or filter.</p>
          <p className="av-end">{oldest ? `That is everything since ${oldest.when!.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}. ` : ''}Sample data.</p>
        </div>
      </div>
    </section>
  );
}
