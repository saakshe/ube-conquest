// The map: every outlet is a pin, conquered ones and the land nearest to them are purple.
// Up close it shows real streets (OpenStreetMap); zoomed out it draws India itself, so it works without them.
import * as L from './vendor/leaflet/leaflet-src.esm.js';
import { STATES } from './states.js';
const toLL = (x, y) => [(Math.atan(Math.exp((y - 838.0592) / -20.987296 * Math.PI / 180)) - Math.PI / 4) * 360 / Math.PI, (x + 1426.1546) / 20.918235];
const RINGS = STATES.flatMap(s => s.d.split('Z').filter(Boolean).map(r => r.slice(1).split('L').map(p => toLL(...p.split(' ').map(Number)))));
const INDIA = [[7.6, 68], [36.6, 97.3]], STREETS = 8, REACH = 35; // REACH: how far (km) one conquest can spread

// the land that is closer to this outlet than to any other, at most REACH km away
function territory(a, all) {
  const kx = 111.3 * Math.cos(a.lat * Math.PI / 180), ky = 110.6; let poly = Array.from({ length: 60 }, (_, i) => [Math.cos(i / 30 * Math.PI) * REACH, Math.sin(i / 30 * Math.PI) * REACH]);
  for (const b of all) { const x = (b.lng - a.lng) * kx, y = (b.lat - a.lat) * ky, d = x * x + y * y; if (d < .0025 || d > 4 * REACH * REACH) continue;
    const side = p => p[0] * x + p[1] * y - d / 2, out = []; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], s = side(p), t = side(q); if (s <= 0) out.push(p); if (s * t < 0) { const k = s / (s - t); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); } }); poly = out; }
  return poly.map(([x, y]) => [a.lat + y / ky, a.lng + x / kx]);
}

export function makeMap(box, { onPin, onPick } = {}) {
  const map = L.map(box, { zoomSnap: .25, zoomDelta: 1, wheelPxPerZoomLevel: 90, minZoom: 3.5, maxZoom: 19, maxBounds: [[-2, 55], [43, 110]], maxBoundsViscosity: .8, zoomControl: false, attributionControl: false });
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  L.control.attribution({ prefix: false, position: 'bottomleft' }).addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>, outlets from <a href="https://overturemaps.org" target="_blank" rel="noopener">Overture Maps</a>, outline from <a href="https://github.com/VictorCazanave/svg-maps" target="_blank" rel="noopener">svg-maps</a> (CC BY 4.0)').addTo(map);
  for (const [n, z] of [['turf', 310], ['sea', 320], ['trips', 330]]) { map.createPane(n).style.zIndex = z; map.getPane(n).style.pointerEvents = 'none'; }
  const svg = pane => L.svg({ pane, padding: .4 }), still = { interactive: false };
  L.polygon([[[-30, 30], [60, 30], [60, 135], [-30, 135]], ...RINGS], { ...still, pane: 'sea', renderer: svg('sea'), stroke: false, fillColor: '#cfe3ee', fillOpacity: 1, fillRule: 'evenodd' }).addTo(map);
  for (const [color, weight] of [['#f7f3ea', 5], ['#b9b3a4', 1]]) L.polyline(RINGS.map(r => [...r, r[0]]), { ...still, pane: 'sea', renderer: svg('sea'), color, weight }).addTo(map); // the wide pass closes hairline gaps between states
  const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { minZoom: STREETS, maxZoom: 19 }).addTo(map); let got = false;
  const look = () => { const z = map.getZoom(); box.classList.toggle('far', z < 11); box.classList.toggle('streets', got && z >= STREETS); box.style.setProperty('--pin', `${Math.min(34, Math.max(13, 13 + (z - 4.5) * 3.2))}px`); };
  tiles.on('tileload', () => { got = true; look(); }); map.on('zoomend', look);
  const turf = L.layerGroup().addTo(map), trips = L.layerGroup().addTo(map), marks = L.layerGroup().addTo(map), turfSvg = svg('turf'), tripSvg = svg('trips'); let pins = [];
  let whole = true; const home = () => { whole = true; map.invalidateSize({ animate: false }); map.fitBounds(INDIA, { animate: false, padding: [6, 6] }); }; home(); look(); // whole: keep showing all of India until someone moves the map
  for (const n of ['pointerdown', 'wheel', 'keydown']) box.addEventListener(n, () => { whole = false; }, { passive: true, capture: true });

  const near = e => { const size = parseFloat(box.style.getPropertyValue('--pin')), reach = Math.max(15, size * .7), hits = []; for (const p of pins) { const q = map.latLngToContainerPoint([p.lat, p.lng]), d = Math.hypot(q.x - e.containerPoint.x, q.y - size * .6 - e.containerPoint.y); if (d < reach) hits.push([d - (p.on ? 6 : 0), p]); } return hits.sort((a, b) => a[0] - b[0]).map(h => h[1]); };
  map.on('mousemove', e => { box.classList.toggle('hot', near(e).length > 0); });
  map.on('click', e => {
    const h = near(e); if (h.length > 3 && !h[0].on && map.getZoom() < 12) return map.flyTo([h[0].lat, h[0].lng], Math.min(13, map.getZoom() + 3), { duration: .6 }); // a crowd: zoom in first
    if (h.length && onPin) onPin(h[0]); else if (onPick) onPick(e.latlng.lat, e.latlng.lng);
  });
  new ResizeObserver(() => { if (!box.clientWidth || !box.clientHeight) return; if (whole) home(); else map.invalidateSize(); }).observe(box);
  return {
    // pins: [{lat, lng, on, trip, order}]
    set(list) {
      pins = list; turf.clearLayers(); trips.clearLayers(); marks.clearLayers(); const T = {};
      for (const p of list) {
        if (p.on && !onPick) { L.polygon(territory(p, list), { ...still, pane: 'turf', renderer: turfSvg, color: '#6d28d9', weight: 1.5, fillColor: '#8b3ff0', fillOpacity: .42 }).addTo(turf); L.circleMarker([p.lat, p.lng], { ...still, pane: 'turf', renderer: turfSvg, radius: 27, stroke: false, fillColor: '#8b3ff0', fillOpacity: .5, className: 'patch' }).addTo(turf); // patch: seen from far away, where the real area is tiny
          for (const v of p.visits || []) if (v.trip) (T[v.trip.trim().toLowerCase()] ??= []).push([v.date || '', p]); }
        L.marker([p.lat, p.lng], { interactive: false, keyboard: false, zIndexOffset: p.on ? 5000 : 0, icon: L.divIcon({ className: 'pin' + (p.on ? ' on' : ''), iconSize: null, html: '<i></i>' }) }).addTo(marks);
      }
      for (const t of Object.values(T)) if (t.length > 1) L.polyline(t.sort((a, b) => a[0].localeCompare(b[0])).map(([, p]) => [p.lat, p.lng]), { ...still, pane: 'trips', renderer: tripSvg, color: '#6d28d9', weight: 3, dashArray: '1 8', lineCap: 'round' }).addTo(trips);
    },
    go(lat, lng, z) { whole = false; map.flyTo([lat, lng], Math.max(z, map.getZoom()), { duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : .8 }); },
    jump(lat, lng, z) { whole = false; map.setView([lat, lng], z, { animate: false }); }, home, size() { if (box.clientWidth) map.invalidateSize(); },
    popup(p, node) { L.popup({ offset: [0, -parseFloat(box.style.getPropertyValue('--pin')) * .9], minWidth: 230, maxWidth: 290, autoPanPadding: [16, 90] }).setLatLng([p.lat, p.lng]).setContent(node).openOn(map); }, closePopup() { map.closePopup(); },
  };
}
