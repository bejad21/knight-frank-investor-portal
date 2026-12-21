'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { LayerControl, styleFor, type Layer } from '@/features/map/layers';
import { photoSrc } from '@/features/shell/Photo';
import { usePortal } from '@/features/shell/portal';
import { kind, place } from '@/lib/format';
import { opportunities } from '@/lib/mandate';
import { convert, money, priceYield, yieldOf } from '@/lib/money';
import { usePersisted } from '@/lib/store';
import { closeCredit } from '@/lib/mapCredit';
import type { Property } from '@/lib/types';
import type { Map as MapLibreMap, Marker } from 'maplibre-gl';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
const DIAMOND = '<svg class="dia" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 0l6 6-6 6-6-6z"/></svg>';
/** Where an investment sits on the map, as longitude then latitude. Every sample record has coordinates. */
const pos = (p: Property): [number, number] => [p.longitude as number, p.latitude as number];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Highlights one pin and its card together, and optionally scrolls the card into view. */
export function markPin(slug?: string, scroll = false) {
  document.querySelectorAll<HTMLElement>('.ppin').forEach((a) => a.classList.toggle('on', a.dataset.s === slug));
  document.querySelectorAll<HTMLElement>('.cpin').forEach((a) => a.classList.toggle('on', !!slug && !!a.dataset.s?.split(' ').includes(slug)));
  document.querySelectorAll<HTMLElement>('.split .card').forEach((c) => c.classList.toggle('on', c.dataset.s === slug));
  if (scroll && slug) document.querySelector(`.split .card[data-s="${slug}"]`)?.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
}

export interface AreaState {
  /** What the list should show: everything, or only what is inside the map frame. */
  show: Property[];
  /** True when the frame, not the filters, is narrowing the list. */
  narrowed: boolean;
}

interface Props {
  list: Property[];
  /** When the list sits beside the map it follows the map; on the map view alone a pill reports the count. */
  withList: boolean;
  onArea: (a: AreaState) => void;
  /** The investment opened in the panel over the map, if any. */
  picked?: string | null;
  /** When given, choosing a price label opens it in the panel instead of going to the investment's page. */
  onPick?: (slug: string) => void;
}

/**
 * The map beside or instead of the list: a price label for each investment, labels that would overlap folded into
 * one count, and a list that can follow the frame. MapLibre is loaded on demand so pages without a map stay light.
 */
export function ResultsMap({ list, withList, onArea, picked = null, onPick }: Props) {
  const router = useRouter();
  const { design, settings, toast } = usePortal();
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const lib = useRef<typeof import('maplibre-gl') | null>(null);
  const marks = useRef<Marker[]>([]);
  const armed = useRef<string | null>(null);
  const [layer, setLayer] = usePersisted<Layer>('maplayer', 'map');
  const [moveSearch, setMoveSearch] = useState(false);
  const [here, setHere] = useState(false);
  const [pill, setPill] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  // Event handlers read the latest values through refs, so the map is built once and not rebuilt per render.
  const wasPicked = useRef(false);
  const live = useRef({ list, moveSearch, withList, settings, onArea, root: design.root, router, picked, onPick });
  live.current = { list, moveSearch, withList, settings, onArea, root: design.root, router, picked, onPick };

  const pinText = (p: Property) => {
    if (p.asking_price == null) return 'POA';
    const c = live.current.settings.cur === 'local' ? p.currency : live.current.settings.cur;
    return money(convert(p.asking_price, p.currency, c), c);
  };

  const fitAll = (ms = 0) => {
    const m = map.current;
    const ml = lib.current;
    const l = live.current.list;
    if (!m || !ml || !l.length) return;
    if (l.length === 1) { m.jumpTo({ center: pos(l[0]), zoom: 11 }); return; }
    const b = new ml.LngLatBounds();
    l.forEach((p) => b.extend(pos(p)));
    m.fitBounds(b, { padding: { top: 80, bottom: 60, left: 120, right: 120 }, maxZoom: 12, duration: calm() ? 0 : ms });
  };

  /** Labels that would overlap fold into one count; zooming in pulls them apart. */
  const layout = () => {
    const m = map.current;
    const ml = lib.current;
    if (!m || !ml) return;
    const { list: l, root, router: rt } = live.current;
    marks.current.forEach((k) => k.remove());
    marks.current = [];
    const pts = l.map((p) => ({ p, ...m.project(pos(p)) }));
    const groups: { x: number; y: number; items: typeof pts }[] = [];
    pts.forEach((pt) => {
      const g = groups.find((q) => Math.abs(q.x - pt.x) < 92 && Math.abs(q.y - pt.y) < 34);
      if (g) {
        g.items.push(pt);
        g.x = g.items.reduce((s, i) => s + i.x, 0) / g.items.length;
        g.y = g.items.reduce((s, i) => s + i.y, 0) / g.items.length;
      } else groups.push({ x: pt.x, y: pt.y, items: [pt] });
    });
    groups.forEach((g) => {
      const below = g.y < 200;
      const wrap = document.createElement('div');
      wrap.className = 'pinw';
      if (g.items.length === 1) {
        const p = g.items[0].p;
        const a = document.createElement('a');
        a.className = 'ppin';
        a.href = `${root}/asset/${p.slug}`;
        a.dataset.s = p.slug;
        a.innerHTML = `${DIAMOND}${pinText(p)}<span class="peek${below ? ' below' : ''}" role="tooltip"><img src="${esc(photoSrc(p.photos[0]))}" alt="" loading="lazy"><span><b>${esc(p.name)}</b><small>${esc(kind(p))}, ${esc(place(p))}</small><em>${esc(priceYield(p, live.current.settings))}</em><small class="again">Press again to open</small></span></span><span class="sr">, ${esc(p.name)}, ${esc(place(p))}, yield ${esc(yieldOf(p, live.current.settings))}</span>`;
        a.addEventListener('mouseenter', () => markPin(p.slug));
        a.addEventListener('focus', () => markPin(p.slug, true));
        a.addEventListener('mouseleave', () => markPin());
        a.addEventListener('click', (e) => {
          e.preventDefault();
          // On a touch screen the first press shows the preview and the second opens the investment.
          if (matchMedia('(max-width: 64rem), (hover: none)').matches && !a.classList.contains('armed')) {
            armed.current = p.slug;
            document.querySelectorAll('.ppin.armed').forEach((x) => x.classList.remove('armed'));
            a.classList.add('armed');
            markPin(p.slug, true);
            return;
          }
          if (live.current.onPick) live.current.onPick(p.slug);
          else rt.push(`${root}/asset/${p.slug}`);
        });
        if (armed.current === p.slug) a.classList.add('armed');
        if (live.current.picked === p.slug) a.classList.add('picked');
        wrap.append(a);
      } else {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'cpin';
        b.dataset.s = g.items.map((i) => i.p.slug).join(' ');
        b.innerHTML = `<b>${g.items.length}</b><span class="sr"> investments close together. Zoom in.</span><span class="peek${below ? ' below' : ''} many" role="tooltip"><b>${g.items.length} close together</b>${g.items.slice(0, 5).map((i) => `<small>${esc(i.p.name)}, ${esc(pinText(i.p))}</small>`).join('')}<em>Select to zoom in</em></span>`;
        b.addEventListener('click', () => {
          const bb = new ml.LngLatBounds();
          g.items.forEach((i) => bb.extend(pos(i.p)));
          const lp = document.querySelector<HTMLElement>('.lp.on');
          const room = lp && !matchMedia('(max-width: 75rem)').matches ? lp.offsetWidth : 0;
          m.fitBounds(bb, { padding: { top: 90, bottom: 90, left: 80 + room, right: 80 }, maxZoom: 16, duration: calm() ? 0 : 500 });
        });
        wrap.append(b);
      }
      marks.current.push(new ml.Marker({ element: wrap }).setLngLat(m.unproject([g.x, g.y])).addTo(m));
    });
  };

  /** Reports what the list should show and updates the pill; `once` narrows to the frame for one search. */
  const refine = (once = false) => {
    const m = map.current;
    if (!m) return;
    const { list: l, moveSearch: follow, withList: beside, onArea: report } = live.current;
    const inView = l.filter((p) => m.getBounds().contains(pos(p)));
    const narrow = follow || once;
    const show = narrow ? inView : l;
    report({ show, narrowed: narrow && show.length !== l.length });
    const text = opportunities(show.length) + (show.length !== l.length ? ' in this map area' : '');
    const hidden = beside || (!(narrow && show.length !== l.length) && show.length > 0);
    setPill(hidden ? null : show.length ? text : 'No investments in this map area. Move or zoom the map.');
    markPin();
  };

  useEffect(() => {
    let dead = false;
    let ro: ResizeObserver | undefined;
    (async () => {
      try {
        const ml = await import('maplibre-gl');
        await import('maplibre-gl/dist/maplibre-gl.css');
        if (dead || !el.current) return;
        lib.current = ml;
        const m = new ml.Map({
          container: el.current,
          style: styleFor(layer),
          center: [20, 25],
          zoom: 1.2,
          pitch: layer === '3d' ? 58 : 0,
          cooperativeGestures: true,
          attributionControl: { compact: true },
        });
        map.current = m;
        closeCredit(m);
        ro = new ResizeObserver(() => m.resize());
        ro.observe(el.current);
        m.addControl(new ml.NavigationControl({ showCompass: layer === '3d', visualizePitch: true }), 'top-right');
        m.on('load', () => { fitAll(0); layout(); });
        m.on('moveend', (e) => {
          layout();
          refine();
          if ((e as { originalEvent?: unknown }).originalEvent && !live.current.moveSearch) setHere(true);
        });
        m.on('styledata', () => { if (m.isStyleLoaded()) layout(); });
        m.on('click', (e) => {
          if ((e.originalEvent?.target as Element | null)?.closest?.('.ppin, .cpin')) return;
          armed.current = null;
          document.querySelectorAll('.ppin.armed').forEach((x) => x.classList.remove('armed'));
        });
      } catch {
        if (!dead) setFailed(true);
      }
    })();
    const onFit = () => { fitAll(500); setHere(false); if (!live.current.moveSearch) refine(false); };
    window.addEventListener('kf:mapfit', onFit);
    return () => {
      dead = true;
      ro?.disconnect();
      window.removeEventListener('kf:mapfit', onFit);
      marks.current.forEach((k) => k.remove());
      marks.current = [];
      map.current?.remove();
      map.current = null;
    };
    // The map is built once; later changes arrive through refs and the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A new set of results: frame them and redraw the labels.
  const key = list.map((p) => p.slug).join();
  useEffect(() => {
    if (!map.current?.loaded()) return;
    fitAll(0);
    layout();
    refine();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, settings.cur]);

  // Choosing an investment: the map flies to it beside the panel; closing the panel gives the full frame back.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    document.querySelectorAll<HTMLElement>('.ppin').forEach((a) => a.classList.toggle('picked', !!picked && a.dataset.s === picked));
    const p = picked ? live.current.list.find((x) => x.slug === picked) : undefined;
    if (!p) {
      if (wasPicked.current) m.easeTo({ padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: calm() ? 0 : 700 });
      wasPicked.current = false;
      return;
    }
    wasPicked.current = true;
    const side = matchMedia('(max-width: 75rem)').matches ? 0 : document.querySelector<HTMLElement>('.lp')?.offsetWidth ?? 0;
    m.flyTo({ center: pos(p), zoom: Math.max(m.getZoom(), 11), padding: { top: 40, bottom: 40, right: 40, left: side + 40 }, speed: 1.2, curve: 1.4, essential: true, ...(calm() ? { duration: 0 } : {}) });
  }, [picked]);

  const pick = (l: Layer) => {
    setLayer(l);
    const m = map.current;
    if (!m) return;
    m.setStyle(styleFor(l));
    m.easeTo({ pitch: l === '3d' ? 58 : 0, bearing: l === '3d' ? -15 : 0, duration: calm() ? 0 : 700 });
  };

  useEffect(() => {
    el.current?.parentElement?.classList.toggle('sat', layer === 'sat');
  }, [layer]);

  return (
    <>
      <div id="cmap" ref={el} role="region" aria-label={`Map of ${opportunities(list.length)}. Each price label links to its investment.`}>
        {failed && <p className="note">The map needs an internet connection.</p>}
      </div>
      <div className="mapbtns">
        <button className="btn here" hidden={!here} onClick={() => { refine(true); setHere(false); }}>Search this area</button>
        <button className="btn ghost fit" onClick={() => window.dispatchEvent(new CustomEvent('kf:mapfit'))} aria-label={`Show all ${list.length} on the map`}>Show all</button>
      </div>
      <LayerControl layer={layer} onPick={pick} />
      <label className="sam">
        <input
          type="checkbox"
          checked={moveSearch}
          onChange={(e) => {
            const on = e.target.checked;
            setMoveSearch(on);
            live.current.moveSearch = on;
            refine();
            setHere(false);
            toast(on ? 'The list now follows the map' : 'The list no longer follows the map');
          }}
        />{' '}
        Search as I move
      </label>
      <p className="sr" aria-live="polite">{pill}</p>
    </>
  );
}
