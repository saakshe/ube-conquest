// A small India map with zoom, drag, pins and tap-to-pin. Coordinates are real (Mercator).
import { STATES } from './states.js';
const NS = 'http://www.w3.org/2000/svg', el = (n, a = {}) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
export const toXY = (lat, lng) => [lng * 20.918235 - 1426.1546, Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 180 / Math.PI * -20.987296 + 838.0592];
export const toLL = (x, y) => [(Math.atan(Math.exp((y - 838.0592) / -20.987296 * Math.PI / 180)) - Math.PI / 4) * 360 / Math.PI, (x + 1426.1546) / 20.918235];
export function makeMap(box, { onPick, onOpen } = {}) {
  const svg = el('svg', { role: onPick ? 'img' : 'group', 'aria-label': 'Map of India' }), land = el('g'), over = el('g'); svg.append(land, over);
  for (const s of STATES) { const p = el('path', { d: s.d }), t = el('title'); t.textContent = s.name; p.append(t); land.append(p); }
  const zoom = document.createElement('div'); zoom.className = 'zoom'; const btn = (t, l, f) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-label', l); b.onclick = f; zoom.append(b); };
  let k = 1, cx = 306, cy = 348, pins = []; const W = 612, H = 600, base = 1.17; // the whole country fits at k = 1
  const view = () => { const w = W * base / k, h = H * base / k; cx = Math.min(640, Math.max(-20, cx)); cy = Math.min(700, Math.max(0, cy)); svg.setAttribute('viewBox', `${cx - w / 2} ${cy - h / 2} ${w} ${h}`); draw(); };
  const zoomBy = f => { k = Math.min(16, Math.max(1, k * f)); if (k === 1) { cx = 306; cy = 348; } view(); };
  btn('+', 'Zoom in', () => zoomBy(1.8)); btn('−', 'Zoom out', () => zoomBy(1 / 1.8));
  const credit = document.createElement('small'); credit.innerHTML = 'Outline: <a href="https://github.com/VictorCazanave/svg-maps" target="_blank" rel="noopener">svg-maps</a>, CC BY 4.0. Positions are approximate.';
  box.append(svg, zoom); if (!onPick) box.append(credit);
  function draw() {
    const had = document.activeElement?.closest?.('g[data-id]')?.dataset.id; over.replaceChildren(); const u = base / k, trips = {};
    for (const p of pins) if (p.trip) (trips[p.trip.trim().toLowerCase()] ??= []).push(p);
    for (const t of Object.values(trips)) if (t.length > 1) over.append(el('path', { class: 'trip', d: 'M' + t.map(p => toXY(p.lat, p.lng).map(v => v.toFixed(1)).join(' ')).join('L'), 'vector-effect': 'non-scaling-stroke' }));
    for (const p of [...pins].sort((a, b) => !!a.on - !!b.on || b.lat - a.lat)) { const [x, y] = toXY(p.lat, p.lng), s = u * (p.on ? 1.35 : 1), g = el('g', { transform: `translate(${x} ${y}) scale(${s})`, 'data-id': p.id });
      if (onOpen) { g.setAttribute('role', 'button'); g.setAttribute('tabindex', 0); g.setAttribute('aria-label', p.label); g.append(el('circle', { r: 20, cy: -14, fill: 'transparent' })); }
      const drop = el('path', { d: 'M0 0C-3-9-12-13-12-23A12 12 0 0 1 12-23C12-13 3-9 0 0Z' }); drop.style.cssText = `fill:${p.on ? '#c79bff' : '#8d45f0'};stroke:#fff;stroke-width:2;vector-effect:none`; g.append(drop, el('circle', { cy: -23, r: 4.5, fill: '#fff' }));
      if (p.on && onOpen) { const t = el('text', { y: 17, 'text-anchor': 'middle', fill: '#fff', 'font-size': 15, 'paint-order': 'stroke', stroke: '#24153a', 'stroke-width': 4 }); t.textContent = p.label.length > 26 ? p.label.slice(0, 25) + '…' : p.label; g.append(t); }
      over.append(g); }
    if (had) over.querySelector(`[data-id="${CSS.escape(had)}"]`)?.focus();
  }
  const at = e => { const r = svg.getBoundingClientRect(), v = svg.viewBox.baseVal, s = Math.max(v.width / r.width, v.height / r.height); return [v.x + v.width / 2 + (e.clientX - r.left - r.width / 2) * s, v.y + v.height / 2 + (e.clientY - r.top - r.height / 2) * s, s]; };
  let down = null;
  svg.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, cx, cy, s: at(e)[2], moved: false }; if (k > 1) svg.style.touchAction = 'none'; });
  svg.addEventListener('pointermove', e => { if (!down || !e.buttons) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.hypot(dx, dy) > 6) down.moved = true; if (down.moved && k > 1) { cx = down.cx - dx * down.s; cy = down.cy - dy * down.s; view(); } });
  addEventListener('pointerup', () => setTimeout(() => { down = null; }));
  svg.addEventListener('click', e => { if (down?.moved) return; const g = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('g[data-id]'); if (g && onOpen) onOpen(g.dataset.id); else if (onPick) { const [x, y] = at(e); onPick(...toLL(x, y)); } });
  svg.addEventListener('keydown', e => { const g = e.target.closest('g[data-id]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpen?.(g.dataset.id); } });
  view();
  return { set(p) { pins = p; draw(); }, go(lat, lng, z) { [cx, cy] = toXY(lat, lng); k = z ?? k; view(); }, reset() { k = 1; cx = 306; cy = 348; view(); } };
}
