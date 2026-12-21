'use client';

/**
 * Finds the pin for a new listing: an address search (OpenStreetMap Nominatim) or a pasted Google Maps link, then a
 * map on which the pin can be dragged. Only what staff type is sent; nothing about an investor.
 */
import type { Map as MapLibreMap, Marker } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { STYLE_FLAT } from '@/features/map/layers';
import { SEED, type Draft } from '@/lib/admin';
import { REGIONS, labelOf } from '@/lib/domain';
import { closeCredit } from '@/lib/mapCredit';
import { AdmIcon } from './AdmIcon';

const CC_BY_COUNTRY: Record<string, string> = { Singapore: 'SG', Japan: 'JP', 'Hong Kong SAR': 'HK', India: 'IN', Australia: 'AU', Netherlands: 'NL', Germany: 'DE', Spain: 'ES', France: 'FR', Italy: 'IT', 'United Kingdom': 'GB', 'United States': 'US', 'South Africa': 'ZA', Kenya: 'KE', Egypt: 'EG', 'United Arab Emirates': 'AE', 'Saudi Arabia': 'SA', Qatar: 'QA', Canada: 'CA', Brazil: 'BR', Mexico: 'MX' };
const REGION_BY_CC: Record<string, string> = {};
([['asia', 'CN SG JP HK IN KR TH MY ID VN PH TW LK BD PK'], ['australia', 'AU NZ'], ['uk', 'GB'], ['usa', 'US'], ['middle_east', 'AE SA QA KW BH OM JO IL LB TR IQ'],
  ['europe', 'DE FR ES IT NL BE IE PT CH AT SE NO DK FI PL CZ GR LU HU RO HR SK SI EE LV LT BG IS MT CY'], ['africa', 'ZA KE EG NG MA GH TZ UG ET RW SN CI DZ TN']] as const)
  .forEach(([r, l]) => l.split(' ').forEach((c) => { REGION_BY_CC[c] = r; }));
/** The region of a country code. Countries the listings already use take the region those listings give them. */
const regionOf = (cc: string): string | undefined => SEED.find((p) => CC_BY_COUNTRY[p.country] === cc)?.region ?? REGION_BY_CC[cc];
const COUNTRY_FIX: Record<string, string> = { 'United States of America': 'United States', 'Hong Kong': 'Hong Kong SAR', Türkiye: 'Turkey' };

interface Place { name?: string; display_name: string; lat: string; lon: string; address?: Record<string, string> }
type Link = { lat: number; lon: number } | { name: string } | { err: string } | null;

/** The pin is in a Google Maps address as @lat,lng, !3dlat!4dlng or q=lat,lng. Short links hide it from a browser. */
export function parseMapLink(t: string): Link {
  if (!/^https?:\/\//i.test(t)) return null;
  let u: URL;
  try { u = new URL(t); } catch { return { err: 'That does not look like a web link.' }; }
  if (/(^|\.)(goo\.gl|app\.goo\.gl|maps\.app\.goo\.gl)$/.test(u.hostname)) return { err: 'That is a short link. A browser cannot read where it points. Open it, then copy the full link from the address bar, or search the address instead.' };
  if (!/google\./.test(u.hostname) || !/maps/.test(u.href)) return { err: 'That is not a Google Maps link.' };
  let dec: string;
  try { dec = decodeURIComponent(u.href); } catch { return { err: 'That link has broken characters in it.' }; }
  const n = '(-?\\d{1,3}\\.\\d+)';
  const m = dec.match(new RegExp('!3d' + n + '!4d' + n)) || dec.match(new RegExp('@' + n + ',' + n)) || dec.match(new RegExp('[?&](?:q|query|ll|center|destination)=' + n + ',\\s*' + n));
  if (m) return { lat: +m[1], lon: +m[2] };
  const place = dec.match(/\/maps\/place\/([^/@?]+)/);
  if (place) return { name: place[1].replace(/\+/g, ' ') };
  return { err: 'No pin found in that link. Search the address instead.' };
}

async function nominatim<T>(path: string, params: Record<string, string>): Promise<T> {
  const query = new URLSearchParams({ format: 'jsonv2', addressdetails: '1', 'accept-language': 'en', ...params });
  const r = await fetch(`https://nominatim.openstreetmap.org/${path}?${query}`, { signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error('search ' + r.status);
  return r.json() as Promise<T>;
}

export function Geo({ f, set }: { f: Draft; set: (patch: Partial<Draft>) => void }) {
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState<[text: string, bad?: boolean]>([f.latitude != null ? 'Pin set. Check it is on the right building, and drag it if not.' : '']);
  const [rows, setRows] = useState<Place[] | null>(null);
  // The map opens for a saved pin, a search result or typed coordinates, not for a pin filled in from elsewhere.
  const [mapOn, setMapOn] = useState(f.latitude != null);
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const setter = useRef(set);
  setter.current = set;
  const at = mapOn && f.latitude != null && f.longitude != null ? [f.longitude, f.latitude] as [number, number] : null;
  const key = at ? at.join(',') : '';

  const pin = (lat: number, lon: number, extra: Partial<Draft> = {}) =>
    setter.current({ latitude: +lat.toFixed(5), longitude: +lon.toFixed(5), pinned: true, ...extra });

  useEffect(() => {
    if (!at || !box.current) return;
    let gone = false;
    const id = setTimeout(async () => {
      try {
        const ml = await import('maplibre-gl');
        await import('maplibre-gl/dist/maplibre-gl.css');
        if (gone || !box.current) return;
        if (!map.current) {
          map.current = new ml.Map({ container: box.current, style: STYLE_FLAT, center: at, zoom: 15, attributionControl: { compact: true } });
          closeCredit(map.current);
          map.current.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
          marker.current = new ml.Marker({ draggable: true, color: '#d0103a' }).setLngLat(at).addTo(map.current);
          marker.current.on('dragend', () => {
            const { lng, lat } = marker.current!.getLngLat();
            pin(lat, lng);
            setMsg(['Pin moved. The area figures will be worked out again when you save.']);
          });
        } else {
          marker.current!.setLngLat(at);
          map.current.jumpTo({ center: at, zoom: 15 });
        }
        map.current.resize();
      } catch {
        setMsg(['The map could not load. The pin is still saved.', true]);
      }
    }, 300);
    return () => { gone = true; clearTimeout(id); };
    // The pin's position is what matters, not the array that carries it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => () => { map.current?.remove(); map.current = null; }, []);

  const fill = (a: Record<string, string>, lat: number, lon: number) => {
    const cc = (a.country_code || '').toUpperCase();
    const country = COUNTRY_FIX[a.country] || a.country || '';
    const city = a.city || a.town || a.village || a.municipality || a.city_district || a.suburb || a.county || a.state || '';
    const region = regionOf(cc) || 'rest_of_world';
    setMapOn(true);
    pin(lat, lon, { country, city, region, cc: cc || f.cc, ...(region !== f.region ? { advisor_id: '' } : {}) });
    setMsg([`${[city, country].filter(Boolean).join(', ') || 'Place'} found. Region set to ${labelOf(REGIONS, region)}. Check the pin, and drag it if it is not on the building.`]);
  };

  const find = async () => {
    const text = q.trim();
    if (text.length < 3) return setMsg(['Type at least three characters.', true]);
    setRows(null);
    const link = parseMapLink(text);
    if (link && 'err' in link) return setMsg([link.err, true]);
    setMsg(['Looking…']);
    try {
      if (link && 'lat' in link) {
        const r = await nominatim<Place>('reverse', { lat: String(link.lat), lon: String(link.lon), zoom: '16' });
        return fill(r.address || {}, link.lat, link.lon);
      }
      const found = await nominatim<Place[]>('search', { q: link ? link.name : text, limit: '6' });
      if (!found.length) return setMsg(['No place found for that. Try the street and city, or paste a Google Maps link.', true]);
      setRows(found);
      setMsg([`${found.length} place${found.length === 1 ? '' : 's'} found. Choose the right one.`]);
    } catch {
      setMsg(['The address search is not reachable right now. Paste a Google Maps link, or enter the coordinates below.', true]);
    }
  };

  const choose = (r: Place) => { setRows(null); fill(r.address || {}, +r.lat, +r.lon); };
  const coord = (k: 'latitude' | 'longitude', label: string) => (
    <input type="number" step="0.00001" value={f[k] ?? ''} placeholder={label} aria-label={label}
      onChange={(e) => { setMapOn(true); set({ [k]: e.target.value === '' ? null : Number(e.target.value), pinned: true }); }} />
  );

  return (
    <div className="geo">
      <div className="field">
        <label htmlFor="geoq"><span>Find the address</span></label>
        <div className="geoq">
          <input id="geoq" type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void find(); } }}
            placeholder="Type an address, or paste a Google Maps link" autoComplete="off" aria-describedby="geohint" />
          <button type="button" className="btn" onClick={() => void find()}><AdmIcon k="search" /><span>Find</span></button>
        </div>
        <small className="hint" id="geohint">For example &quot;Sheikh Zayed Road, Dubai&quot;. A full link from Google Maps also works. Short links (maps.app.goo.gl) do not: open them and copy the full link from the address bar.</small>
      </div>
      <ul className="geores" role="listbox" aria-label="Matching places" hidden={!rows}>
        {rows?.map((r) => (
          <li key={r.display_name} role="option" aria-selected={false} tabIndex={0} onClick={() => choose(r)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(r); } }}>
            <b>{r.name || r.display_name.split(',')[0]}</b><small>{r.display_name}</small>
          </li>
        ))}
      </ul>
      <p className={`geomsg${msg[1] ? ' bad' : ''}`} role="status" aria-live="polite">{msg[0]}</p>
      <div className="geomapw" hidden={!at}>
        <div className="geomap" ref={box} aria-label="Map showing the pin. Drag the pin to move it." />
        {at && (
          <p className="geolinks">
            <a className="link" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${at[1]},${at[0]}`}>Open in Google Maps</a>
            <a className="link" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${at[1]},${at[0]}`}>Check street view in Google</a>
          </p>
        )}
      </div>
      <details className="geomanual"><summary>Enter coordinates yourself</summary><div className="pair">{coord('latitude', 'Latitude')}{coord('longitude', 'Longitude')}</div></details>
    </div>
  );
}
