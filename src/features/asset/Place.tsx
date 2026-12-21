'use client';

import { useEffect, useRef, useState } from 'react';
import place from '@/data/place.json';
import { LayerControl, type Layer } from '@/features/map/layers';
import { Photo } from '@/features/shell/Photo';
import { usePortal } from '@/features/shell/portal';
import { closeCredit } from '@/lib/mapCredit';
import type { Property } from '@/lib/types';
import type { Map as MapLibreMap } from 'maplibre-gl';

type View = 'photos' | 'map' | 'street';
const PANO = place.pano as unknown as Record<string, [number, number, number] | null>;

const VIEWS: ReadonlyArray<readonly [View, string, string]> = [
  ['photos', 'Photos', '<rect x="2.5" y="4" width="15" height="12"/><circle cx="7" cy="8.5" r="1.4"/><path d="m3 15 4.5-4.2 3 2.7 2.5-2.3L17 14"/>'],
  ['map', 'Map', '<path d="M2.5 5.5 7.5 4l5 1.5 5-1.5v10.5l-5 1.5-5-1.5-5 1.5Z"/><path d="M7.5 4v10.5M12.5 5.5V16"/>'],
  ['street', 'Street view', '<circle cx="10" cy="4.6" r="1.9"/><path d="M6.3 17v-5.2L5 9.3c-.4-.8.1-1.8 1-1.8h8c.9 0 1.4 1 1 1.8l-1.3 2.5V17M10 7.7V17"/>'],
];

const PIN_SVG = '<svg viewBox="0 0 32 42" aria-hidden="true"><path d="M16 1C8 1 2 7 2 15c0 10 14 26 14 26s14-16 14-26C30 7 24 1 16 1Z" fill="#d0103a" stroke="#fff" stroke-width="2"/><circle cx="16" cy="15" r="5.2" fill="#fff"/></svg>';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

/** Where the pin goes: exact for open investments, rounded to about a kilometre for confidential ones until the NDA is signed. */
function pinAt(p: Property, exact: boolean): [number, number] {
  const lat = p.latitude as number;
  const lng = p.longitude as number;
  return exact ? [lat, lng] : [Math.round(lat * 100) / 100, Math.round(lng * 100) / 100];
}

const bearing = (a: [number, number], b: [number, number]): number => {
  const r = Math.PI / 180;
  const y = Math.sin((b[1] - a[1]) * r) * Math.cos(b[0] * r);
  const x = Math.cos(a[0] * r) * Math.sin(b[0] * r) - Math.sin(a[0] * r) * Math.cos(b[0] * r) * Math.cos((b[1] - a[1]) * r);
  return Math.round(((Math.atan2(y, x) / r) + 360) % 360);
};

const gmaps = (kind: 'map' | 'street', at: [number, number]) =>
  `https://www.google.com/maps/${kind === 'street' ? `@?api=1&map_action=pano&viewpoint=${at[0]},${at[1]}` : `search/?api=1&query=${at[0]},${at[1]}`}`;

const Sample = ({ what }: { what: string }) => <><b>{what}</b> The property and its figures are fictional; no building shown is for sale.</>;

/** Photographs, map and street view of an investment in one frame, switched by tabs. */
export function Place({ p, onOpenPhoto }: { p: Property; onOpenPhoto: (i: number) => void }) {
  const { ndas, toast } = usePortal();
  const exact = !p.confidential || !!ndas[p.slug];
  const [view, setView] = useState<View>('photos');
  const [layer, setLayer] = useState<Layer>('map');
  const locked = (k: View) => p.confidential && !exact && k === 'street';

  // The address carries the view and layer so a link opens the same frame.
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const v = q.get('view');
    const l = q.get('layer');
    if (v === 'satellite') { setView('map'); setLayer('sat'); return; }
    if (v === 'map' || (v === 'street' && !locked('street'))) setView(v);
    if (l === 'map' || l === 'sat' || l === '3d') setLayer(l);
    // Read once on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const remember = (k: string, v: string) => {
    const q = new URLSearchParams(location.search);
    q.set(k, v);
    history.replaceState(null, '', `${location.pathname}?${q}`);
  };
  const pick = (k: View) => {
    if (locked(k)) { toast('Street view opens once you have signed the NDA, because it would show the address'); return; }
    setView(k);
    remember('view', k);
  };

  const N = p.photos.length;
  const shown = N >= 5 ? 5 : N === 4 ? 4 : 3;
  const more = N - shown;

  return (
    <section className="place" aria-label="Photographs and location" data-slug={p.slug}>
      <div className="views" role="tablist" aria-label="Show">
        {VIEWS.map(([k, t, ic]) => (
          <button
            key={k}
            role="tab"
            id={`t-${k}`}
            aria-controls="v-pane"
            aria-selected={view === k}
            tabIndex={view === k ? 0 : -1}
            data-pv={k}
            aria-disabled={locked(k) || undefined}
            onClick={() => pick(k)}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ic }} />
            <span>{t}</span>
            {k === 'photos' && <> <span className="sr">({N})</span></>}
          </button>
        ))}
      </div>
      <div className="pane" id="v-pane" role="tabpanel" aria-labelledby={`t-${view}`}>
        {view === 'photos' && (
          <>
            <div className={`mosaic m${shown}`}>
              {p.photos.slice(0, shown).map((id, i) => (
                <button key={id + i} data-lb={i} aria-label={`Open photograph ${i + 1} of ${N} full screen`} onClick={() => onOpenPhoto(i)}>
                  <Photo id={id} big />
                  {more > 0 && i === shown - 1 && <span className="xmore" aria-hidden="true"><b>+{more}</b><span className="mt">more photographs</span></span>}
                </button>
              ))}
            </div>
          </>
        )}
        {view === 'map' && <DetailMap p={p} exact={exact} layer={layer} onLayer={(l) => { setLayer(l); remember('layer', l); }} />}
        {view === 'street' && <Street p={p} exact={exact} />}
      </div>
    </section>
  );
}

function DetailMap({ p, exact, layer, onLayer }: { p: Property; exact: boolean; layer: Layer; onLayer: (l: Layer) => void }) {
  const at = pinAt(p, exact);
  const z = exact ? 16 : 13;
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (layer !== '3d') return;
    let map: MapLibreMap | null = null;
    let dead = false;
    let ro: ResizeObserver | undefined;
    setFailed(false);
    (async () => {
      try {
        const ml = await import('maplibre-gl');
        await import('maplibre-gl/dist/maplibre-gl.css');
        if (dead || !host.current) return;
        map = new ml.Map({ container: host.current, style: 'https://tiles.openfreemap.org/styles/liberty', center: [at[1], at[0]], zoom: exact ? 16.2 : 13.6, pitch: 62, bearing: -20, cooperativeGestures: true, attributionControl: { compact: true } });
        closeCredit(map);
        map.addControl(new ml.NavigationControl({ visualizePitch: true }), 'top-right');
        const pin = document.createElement('div');
        pin.className = 'pin3d';
        pin.innerHTML = `${PIN_SVG}<span>${exact ? esc(p.name) : 'Approximate position'}</span>`;
        new ml.Marker({ element: pin, anchor: 'bottom' }).setLngLat([at[1], at[0]]).addTo(map);
        const m3 = map;
        ro = new ResizeObserver(() => m3?.resize());
        ro.observe(host.current);
      } catch {
        if (!dead) setFailed(true);
      }
    })();
    return () => { dead = true; ro?.disconnect(); map?.remove(); };
    // The pin position is fixed for an investment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layer, p.slug, exact]);

  const what = layer === '3d' ? 'A 3D map of the area around a sample location.' : layer === 'sat' ? 'Real aerial imagery of the area around a sample location.' : 'A real map of the area around a sample location.';
  const src = `https://maps.google.com/maps?q=${at[0]},${at[1]}&z=${z}&t=${layer === 'sat' ? 'h' : 'm'}&output=embed&hl=en`;
  return (
    <>
      <div className="lyrbody">
        {layer === '3d' ? (
          <div ref={host} className="m3d" id="m3d" role="region" aria-label="3D map. Drag to pan, right-drag or use two fingers to tilt and rotate.">
            {failed && <p className="note" style={{ padding: '2rem' }}>The 3D map needs an internet connection.</p>}
          </div>
        ) : (
          <GFrame title={`${layer === 'sat' ? 'Satellite map' : 'Map'} of the area around ${p.name}`} src={src} />
        )}
      </div>
      <LayerControl layer={layer} onPick={onLayer} />
      <p className="honest">{exact ? <Sample what={what} /> : <><b>Approximate position.</b> The exact location of a confidential investment is released when you sign the NDA.</>}</p>
      <a className="alt" target="_blank" rel="noopener" href={gmaps('map', at)}>Open in Google Maps</a>
    </>
  );
}

/**
 * A Google embed that fills its box. The embed draws itself once at the size it first sees and never follows the box
 * after that, so on a phone or tablet (tab switch, turning the screen, the address bar moving) it ended up filling only a
 * corner. This waits for the box to hold still, then loads the embed again at the new size.
 */
function GFrame({ title, src }: { title: string; src: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState('');
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const read = () => { if (el.clientWidth > 8 && el.clientHeight > 8) setSize(`${Math.round(el.clientWidth / 8)}x${Math.round(el.clientHeight / 8)}`); };
    const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(read, 300); });
    ro.observe(el);
    read();
    return () => { clearTimeout(t); ro.disconnect(); };
  }, []);
  return <div className="gframe" ref={box}>{size && <iframe key={size} title={title} src={src} referrerPolicy="no-referrer-when-downgrade" allowFullScreen />}</div>;
}

function Street({ p, exact }: { p: Property; exact: boolean }) {
  const at = pinAt(p, exact);
  const pano = PANO[p.slug];
  const link = gmaps('street', pano ? [pano[0], pano[1]] : at);
  if (pano === null) {
    return (
      <div className="none">
        <h2>No street-level imagery here</h2>
        <p>Google has no street view within a short walk of this sample location. Use the map and satellite layers to see the area.</p>
        <a className="btn ghost" target="_blank" rel="noopener" href={link}>Search Google Maps</a>
      </div>
    );
  }
  const head = pano ? bearing([pano[0], pano[1]], at) : 0;
  const o = pano ? [pano[0], pano[1]] : at;
  const src = `https://maps.google.com/maps?q=&layer=c&cbll=${o[0]},${o[1]}&cbp=12,${head},0,0,0&output=svembed&hl=en`;
  const walk = !pano || pano[2] === 1;
  return (
    <>
      <GFrame title={`Street view near ${p.name}. Drag to look around; select the road or an arrow to move.`} src={src} />
      <p className="honest">
        {walk ? <><Sample what="Google street view, close to a sample location." /> Drag to look around, select the road or an arrow to move along the street.</>
          : <><b>Look around only.</b> Google has a single 360° photo near this sample location rather than a drivable street, so you can look around but not move. This comes from Google; the map layers show the area.</>}
      </p>
    </>
  );
}
