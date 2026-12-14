'use client';

import { useEffect, useRef, useState } from 'react';

export type Layer = 'map' | 'sat' | '3d';

export const MAP_LAYERS: ReadonlyArray<readonly [Layer, string, string]> = [
  ['map', 'Standard', 'Streets and place names'],
  ['sat', 'Satellite', 'Aerial imagery with labels'],
  ['3d', '3D city', 'Tilted, with buildings'],
];

/** Open map styles; the keyless sources need no account. */
export const STYLE_FLAT = 'https://tiles.openfreemap.org/styles/positron';

const SAT_STYLE = {
  version: 8,
  sources: {
    s: {
      type: 'raster',
      tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'],
      tileSize: 256,
      maxzoom: 14,
      attribution: 'Sentinel-2 cloudless 2016 by <a href="https://s2maps.eu" target="_blank" rel="noopener">EOX IT Services GmbH</a> (CC BY 4.0), contains modified Copernicus Sentinel data',
    },
  },
  layers: [{ id: 's', type: 'raster', source: 's' }],
} as const;

export const styleFor = (l: Layer) => (l === 'sat' ? (SAT_STYLE as never) : l === '3d' ? 'https://tiles.openfreemap.org/styles/liberty' : STYLE_FLAT);

/** Little illustrations for the layer choices, drawn here so no third-party imagery is copied. */
const ART: Record<Layer, string> = {
  map: '<rect width="72" height="56" fill="#eceee8"/><rect x="40" y="6" width="26" height="18" fill="#cfe3c3"/><path d="M0 40 C20 30 34 48 72 36 V56 H0Z" fill="#bcd6e8"/><path d="M-4 14 L76 30 M20 -4 L34 60 M50 -4 L40 60" stroke="#fff" stroke-width="5" fill="none"/><path d="M-4 14 L76 30 M20 -4 L34 60 M50 -4 L40 60" stroke="#d9dad5" stroke-width="1" fill="none"/>',
  sat: '<rect width="72" height="56" fill="#4b5a3c"/><rect x="0" y="0" width="30" height="22" fill="#5d6c49"/><rect x="34" y="4" width="34" height="18" fill="#3b4632"/><rect x="4" y="30" width="26" height="22" fill="#6e7357"/><rect x="36" y="30" width="32" height="20" fill="#7b7a6a"/><path d="M-2 26 L74 24 M31 -2 L33 58" stroke="#a9a79b" stroke-width="3" fill="none"/><rect x="40" y="34" width="8" height="6" fill="#b9b6a8"/><rect x="52" y="38" width="10" height="7" fill="#c8c4b4"/>',
  '3d': '<rect width="72" height="56" fill="#e9eaea"/><g stroke="#8d908e" stroke-width=".8"><path d="M10 34 L24 27 L38 34 L24 41Z" fill="#fff"/><path d="M10 34 V24 L24 17 V27Z" fill="#cfd2d0"/><path d="M24 27 V17 L38 24 V34Z" fill="#b8bcba"/><path d="M36 44 L50 37 L64 44 L50 51Z" fill="#fff"/><path d="M36 44 V28 L50 21 V37Z" fill="#cfd2d0"/><path d="M50 37 V21 L64 28 V44Z" fill="#b0b4b2"/></g>',
};

/** The layers button and its picker panel, placed inside the map's column. */
export function LayerControl({ layer, onPick }: { layer: Layer; onPick: (l: Layer) => void }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const was = useRef(false);

  useEffect(() => {
    // Focus moves only when the panel opens or closes, never on the first render or a development re-run of it.
    if (open === was.current) return;
    was.current = open;
    if (open) panel.current?.querySelector<HTMLInputElement>('input:checked')?.focus();
    else btn.current?.focus();
  }, [open]);

  return (
    <>
      <button ref={btn} className="lyr-btn" data-layer={layer} aria-haspopup="dialog" aria-expanded={open} aria-controls="lyr" data-tip="Map layers" onClick={() => setOpen((o) => !o)}>
        <span className="sr">Map layers</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 3 8l9 5 9-5-9-5Z" /><path d="m3 12 9 5 9-5" /><path d="m3 16 9 5 9-5" /></svg>
      </button>
      <div ref={panel} className="lyr" id="lyr" role="dialog" aria-labelledby="lyrh" hidden={!open} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } }}>
        <header>
          <h3 id="lyrh">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m10 2.5-7.5 4 7.5 4 7.5-4-7.5-4Z" /><path d="m2.5 10 7.5 4 7.5-4M2.5 13.5l7.5 4 7.5-4" /></svg>
            Map layers
          </h3>
          <button type="button" className="lyrx" aria-label="Close map layers" onClick={() => setOpen(false)}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15" /></svg>
          </button>
        </header>
        <fieldset>
          <legend>Map style</legend>
          <div className="lopts">
            {MAP_LAYERS.map(([k, t, d]) => (
              <label key={k} className="lopt">
                <input type="radio" name="lyr" value={k} checked={k === layer} onChange={() => onPick(k)} />
                <span className="art"><svg viewBox="0 0 72 56" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ART[k] }} /></span>
                <b>{t}</b>
                <small>{d}</small>
              </label>
            ))}
          </div>
        </fieldset>
        <footer><button className="btn" onClick={() => setOpen(false)}>Done</button></footer>
      </div>
    </>
  );
}
