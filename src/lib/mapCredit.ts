import type { Map as MapLibreMap } from 'maplibre-gl';

/** MapLibre opens its credit line when a map is built; this keeps it as the closed ⓘ button until someone presses it. */
export function closeCredit(map: MapLibreMap): void {
  const shut = () => {
    const box = map.getContainer().querySelector('.maplibregl-ctrl-attrib');
    box?.removeAttribute('open');
    box?.classList.remove('maplibregl-compact-show');
  };
  shut();
  map.once('load', shut);
  map.once('idle', shut);
}
