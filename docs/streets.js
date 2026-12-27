// Real streets from OpenFreeMap (free, no key), drawn in the colours of a game map. Loaded only when someone zooms in.
import * as L from './vendor/leaflet/leaflet-src.esm.js';
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
const V = './vendor/maplibre/', is = (...c) => ['match', ['get', 'class'], c, true, false], wide = (...z) => ['interpolate', ['exponential', 1.5], ['zoom'], ...z];
const road = (id, classes, color, width, minzoom = 0) => ({ id, type: 'line', source: 'm', 'source-layer': 'transportation', minzoom, filter: ['all', ['==', ['geometry-type'], 'LineString'], is(...classes)], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': width } });
const area = (id, layer, color, filter) => ({ id, type: 'fill', source: 'm', 'source-layer': layer, ...(filter && { filter }), paint: { 'fill-color': color } });
const label = (id, layer, size, color, filter, extra = {}, minzoom = 0) => ({ id, type: 'symbol', source: 'm', 'source-layer': layer, minzoom, ...(filter && { filter }), layout: { 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']], 'text-font': ['Noto Sans Bold'], 'text-size': size, 'text-max-width': 8, ...extra }, paint: { 'text-color': color, 'text-halo-color': '#17181a', 'text-halo-width': 1.6 } });
const style = { version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sources: { m: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } }, layers: [
  { id: 'land', type: 'background', paint: { 'background-color': '#2b2c2f' } },
  area('green', 'landcover', '#30382f', is('wood', 'grass')), area('park', 'park', '#30382f'), area('water', 'water', '#41647a'),
  { id: 'river', type: 'line', source: 'm', 'source-layer': 'waterway', paint: { 'line-color': '#41647a', 'line-width': wide(8, .8, 16, 4) } },
  { ...area('building', 'building', '#3a3b3f'), minzoom: 14 },
  road('lane', ['minor', 'service', 'track'], '#5b5d62', wide(12, .5, 15, 3, 18, 14), 12), road('street', ['tertiary', 'secondary'], '#85888d', wide(9, .6, 14, 4, 18, 20), 9),
  road('rail', ['rail', 'transit'], '#55575c', wide(10, .5, 16, 2), 11), road('main', ['primary'], '#b9bcc0', wide(7, .8, 14, 5, 18, 24)), road('highway', ['motorway', 'trunk'], '#e4e5e7', wide(6, 1, 14, 7, 18, 28)),
  label('street-name', 'transportation_name', 12, '#d6d7da', null, { 'symbol-placement': 'line' }, 13), label('area-name', 'place', 13, '#c4c5c9', is('suburb', 'neighbourhood', 'quarter', 'village'), {}, 11), label('town-name', 'place', wide(8, 12, 13, 19), '#fff', is('city', 'town')),
] };
export async function streets(map, ready) {
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = V + 'maplibre-gl.css'; document.head.append(css);
  window.L ??= { ...L }; await script(V + 'maplibre-gl.js'); await script(V + 'leaflet-maplibre-gl.js');
  const make = window.L.maplibreGL || window.MaplibreGLLeaflet.maplibreGL, layer = make({ style, interactive: false, attributionControl: false }).addTo(map);
  layer.getMaplibreMap().once('idle', ready); return layer;
}
