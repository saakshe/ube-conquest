// The map is the home page. A conquered pin opens a pop-up with the film and the details (#stop=<id>).
import { makeMap } from './map.js';
import { PLACES } from './places.js';
import * as store from './store.js';
const $ = id => document.getElementById(id), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), vis = (t, a, b, f = .2) => cl((t - a) / f) * cl((b - t) / f);
const capture = location.hash === '#capture'; // used only when exporting an MP4

const TRAVEL = { car: 'Car', scooter: 'Scooter or bike', walk: 'Walked', auto: 'Auto or cab', bus: 'Bus' };
const SETTING = { city: 'City street', highway: 'Highway', beach: 'By the sea', hills: 'Hills' };
const EXAMPLE = { id: 'example', example: true, place: 'Hubballi', lat: 15.36, lng: 75.12, trip: 'Goa road trip', date: '', travel: 'car', driver: 'one', setting: 'highway', why: 'On the way to Goa, we stopped here for a break and got ube. Your own reason goes here.', photos: [] };
let cafes = [];
let stops = [], names = { one: '', two: '' }, current = EXAMPLE, loaded = false, canEdit = false; const local = {}; // photos saved in this visit
const nm = k => names[k]?.trim() || { one: 'Me', two: 'My boyfriend' }[k];
const drives = c => c.travel === 'car' || c.travel === 'scooter';
const day = d => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; };
const src = p => typeof p === 'string' ? local[p] || p : p.url; // saved path, or a photo not saved yet

// ---------- film ----------
let film, frame, DURATION = 14, CUE, makeScore, dpr = 1, t = 0, playing = false, started = false, muted = false, ctx, gain, buf, node, t0 = 0, w0 = 0, stand, shown = 0, loadNo = 0; const scores = {};
const prints = ['p0', 'p1', 'p2'].map($);
const fit = () => { const r = $('stage').getBoundingClientRect(); if (film && r.width && r.height) { film.size(r.width, r.height, dpr); draw(); } };
function overlay(t) {
  const o = (id, v) => { $(id).style.opacity = v; };
  const bars = cl(t / .3) * (started || capture ? 1 : 0); for (const [id, s] of [['b1', -1], ['b2', 1]]) { o(id, 1); $(id).style.transform = `translateY(${s * (1 - bars) * 101}%)`; }
  o('where', started || capture ? vis(t, .1, 2.15) : 0); $('where').style.transform = `translateX(${(1 - cl((t - .1) / .35)) ** 3 * -30}%)`;
  const f = CUE.photo; o('flash', t >= f && t < f + .5 ? 1 - (t - f) / .5 : 0); o('dim', .6 * vis(t, f, 10.75, .25));
  const out = cl((t - 10.45) / .35) ** 2; prints.forEach((p, i) => { const s = f + .08 + i * .16, k = cl((t - s) / .28), a = [-3, 7, -11][i], dx = [0, 13, -13][i]; p.style.opacity = i < Math.max(1, shown) && t > s && t < 10.82 ? 1 : 0; p.style.transform = `translate(calc(-50% + var(--u)*${dx}),${-50 - out * 140}%) rotate(${a - (1 - k) * 10 + out * 12}deg) scale(${(i ? .88 : 1) * (1 + (1 - k) ** 3)})`; });
  const k = cl((t - CUE.title) / .18); o('done', t > CUE.title ? k : 0); $('done').style.transform = `translateY(-50%) scale(${1 + 1.6 * (1 - k) ** 2 + (t - CUE.title) * .012}) rotate(-3deg)`;
}
function draw() { if (!film) return; const poster = !started && !capture; film.render(poster ? 3.2 : t); overlay(poster ? 0 : t); $('seek').value = t; }
const loadImg = (s, alt) => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => { if (alt) { i.src = alt; alt = ''; } else no(); }; i.src = s; });
const spare = p => typeof p === 'string' && store.REPO ? store.fallback(p) : '';
async function loadFilm(c, run) { // hand the answers to the film
  if (!film) return; const no = ++loadNo; pause(); t = 0; started = false; $('start').hidden = capture; film.setup(c);
  $('where').firstElementChild.textContent = c.place || 'Cafe Coffee Day'; $('where').lastElementChild.textContent = [c.trip, day(c.date)].filter(Boolean).join(', ');
  shown = 0; stand ??= film.portrait(); film.setPhoto(stand); prints[0].firstElementChild.getContext('2d').drawImage(stand, 0, 0); fit(); mix(c).then(() => { if (no === loadNo && playing) { sound(false); sound(true); } }); if (run) { $('go').textContent = 'Play'; if (!matchMedia('(prefers-reduced-motion:reduce)').matches) play(0); }
  const got = (await Promise.all((c.photos || []).slice(0, 3).map(p => loadImg(src(p), spare(p)).then(frame).catch(() => null)))).filter(Boolean); if (no !== loadNo || !got.length) return;
  got.forEach((g, i) => prints[i].firstElementChild.getContext('2d').drawImage(g, 0, 0)); film.setPhoto(got[0]); shown = got.length; draw();
}
async function mix(c) { const key = c.travel === 'walk' ? 'walk' : 'ride'; try { const b = await (scores[key] ??= makeScore(DURATION, CUE, key === 'ride')); buf = b; } catch { buf = null; } }
function sound(on) { if (node) { try { node.stop(); } catch {} node = null; } if (on && ctx && buf && t < DURATION) { node = ctx.createBufferSource(); node.buffer = buf; node.connect(gain); node.start(0, t); } }
const icon = () => { $('play').querySelector('path').setAttribute('d', playing ? 'M5 3h5v18H5zM14 3h5v18h-5z' : 'M6 3l15 9-15 9z'); $('play').lastElementChild.textContent = playing ? 'Stop' : 'Play'; };
function pause() { playing = false; sound(false); icon(); }
function play(from) {
  if (!film) return; if (from !== undefined) { t = from; stalls = 4; } if (t >= DURATION - .1) t = 0; started = true; $('start').hidden = true;
  if (!ctx) { try { ctx = new AudioContext(); gain = ctx.createGain(); gain.gain.value = muted ? 0 : .85; gain.connect(ctx.destination); } catch {} } try { ctx?.resume(); } catch {}
  playing = true; icon(); t0 = t; w0 = performance.now(); prev = 0; sound(true); requestAnimationFrame(tick);
}
let slow = 0, prev = 0, stalls = 0;
function tick(now) {
  if (!playing) return; const gap = now - (prev || w0); if (gap > 200 && stalls-- > 0) { w0 = now - (t - t0) * 1000; sound(false); sound(true); } // the first frames can stall: wait instead of skipping ahead
  t = Math.min(DURATION, t0 + Math.max(0, now - w0) / 1000);
  if (prev && now - prev > 40) slow++; else slow = Math.max(0, slow - .5); prev = now; // lower the resolution on slower machines
  if (slow > 10 && dpr > .6) { dpr = Math.max(.6, dpr * .78); slow = 0; fit(); } else draw();
  if (t >= DURATION) return pause(); requestAnimationFrame(tick);
}

// ---------- the map ----------
const list = () => stops.length || !loaded ? stops : [EXAMPLE], km = (a, b) => Math.hypot((a.lat - b.lat) * 110.6, (a.lng - b.lng) * 111.3 * Math.cos(a.lat * Math.PI / 180));
const cafeOf = c => cafes.find(o => o.id === c.cafe) || cafes.map(o => [km(o, c), o]).filter(x => x[0] < .15).sort((a, b) => a[0] - b[0])[0]?.[1];
const map = capture ? null : makeMap($('map'), { onPin: p => p.on ? go(p.visits.at(-1)) : card(p) }); let pins = [];
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const spot = p => p.city || p.visits?.at(-1)?.place || 'Cafe Coffee Day', address = p => [p.address, p.city].filter(Boolean).join(', ');
const again = p => form({ ...blank(), place: p.city, lat: p.lat, lng: p.lng, cafe: p.cafe });
function card(p) { // the small box that opens on a pin
  const d = el('div', '', 'pop'); d.append(el('h2', 'Cafe Coffee Day'), el('p', address(p) || spot(p), 'soft'), el('p', 'Not conquered yet', 'state'));
  if (canEdit && p.cafe) { const b = el('button', 'We conquered this one', 'main'); b.onclick = () => again(p); d.append(b); }
  map.popup(p, d);
}
function refresh() {
  if (!map) return; const at = new Map(cafes.map(o => [o.id, { ...o, cafe: o.id, visits: [], on: false }])), own = [];
  for (const c of list()) { const o = cafeOf(c); if (o) { const p = at.get(o.id); p.visits.push(c); p.on = true; } else own.push({ lat: +c.lat, lng: +c.lng, city: c.place, visits: [c], on: true }); }
  pins = [...at.values(), ...own]; map.set(pins); pick.set(pins);
  const n = stops.length ? pins.filter(p => p.on).length : 0; if (cafes.length) $('count').innerHTML = `<b>${n} conquered</b>, ${pins.length - n} to go`;
  $('trips').replaceChildren(...[...new Set(stops.map(c => c.trip).filter(Boolean))].map(v => new Option('', v))); $('add').hidden = !canEdit;
}
function search() { // empty box: the conquered ones. Otherwise outlets by area, city or trip
  const v = $('find').value.trim().toLowerCase(), hay = p => [address(p), ...p.visits.flatMap(c => [c.place, c.trip])].join(' ').toLowerCase(), found = pins.filter(p => v ? v.split(/\s+/).every(w => hay(p).includes(w)) : p.on).sort((a, b) => b.on - a.on);
  $('hits').replaceChildren(...found.slice(0, 40).map(p => { const li = el('li'), b = el('button', spot(p), p.on ? 'on' : ''); b.append(el('small', (p.on ? 'Conquered. ' : '') + (p.address || ''))); b.onclick = () => { $('hits').hidden = true; map.jump(p.lat, p.lng, 14); p.on ? go(p.visits.at(-1)) : card(p); }; li.append(b); return li; }));
  if (!found.length) { const li = el('li'); li.append(el('p', v ? 'No outlet found there.' : 'Nothing conquered yet.')); $('hits').append(li); } $('hits').hidden = false;
}
$('find').oninput = $('find').onfocus = search; document.addEventListener('pointerdown', e => { if (!e.target.closest('.find')) $('hits').hidden = true; }); $('find').parentElement.onkeydown = e => { if (e.key === 'Escape') $('hits').hidden = true; };

// ---------- the pop-up of one conquest ----------
function facts(c) {
  const o = cafeOf(c); $('tag').hidden = !c.example; $('s-place').textContent = c.place || 'Cafe Coffee Day'; $('why').textContent = c.why || '';
  const rows = [['Trip', c.trip], ['Date', day(c.date)], ['Got there by', TRAVEL[c.travel]], ['Driving', drives(c) ? c.driver === 'both' ? `${nm('one')} and ${nm('two')}, in turns` : nm(c.driver) : ''], ['Outlet', o ? address(o) : `${(+c.lat).toFixed(3)}, ${(+c.lng).toFixed(3)}`]].filter(r => r[1]);
  $('facts').replaceChildren(...rows.map(([a, b]) => { const r = el('div'); r.append(el('dt', a), el('dd', b)); return r; }));
  $('shots').replaceChildren(...(c.photos || []).map((p, i) => { const m = new Image(); m.onerror = () => { m.onerror = null; if (spare(p)) m.src = spare(p); }; m.src = src(p); m.alt = `Photo ${i + 1} from ${c.place}`; m.loading = 'lazy'; return m; }));
  $('gmap').href = `https://www.google.com/maps/search/?api=1&query=${+c.lat},${+c.lng}`; $('edit').hidden = !canEdit || !!c.example || !!c.draft; $('more').hidden = $('edit').hidden || !o; $('more').onclick = () => again({ ...o, cafe: o.id }); $('turn').hidden = !!c.draft || list().length < 2;
}
function go(c) { current = c; const h = '#stop=' + encodeURIComponent(c.id); if (location.hash === h) route(); else location.hash = h; }
const leave = () => { if (location.hash.startsWith('#stop=')) location.hash = ''; }, turn = d => { const L = list(); go(L[(L.findIndex(c => c.id === current.id) + d + L.length) % L.length]); };
let back = null;
async function route() {
  if (capture) return; const id = decodeURIComponent(location.hash.match(/^#stop=(.*)/)?.[1] || ''), c = id && (current.draft && current.id === id ? current : list().find(c => c.id === id)), was = !$('page').hidden;
  $('home').inert = !!c; $('page').hidden = !c; document.body.style.overflow = c ? 'hidden' : ''; if (!c) { pause(); loadNo++; if (current.draft) { draft = null; say(); } current = EXAMPLE; if (was) back?.focus?.(); return; }
  if (!was) { back = document.activeElement; map.closePopup(); $('page').firstElementChild.focus({ preventScroll: true }); }
  current = c; facts(c); $('page').scrollTop = $('stop').scrollTop = 0; pause(); if (!film) $('go').textContent = 'Loading the film…'; $('start').hidden = false;
  await startFilm(); if (current !== c || !film) return; await loadFilm(c, true); window.ready = true;
}
$('close').onclick = leave; $('page').onclick = e => { if (e.target === $('page')) leave(); }; $('prev').onclick = () => turn(-1); $('next').onclick = () => turn(1);
document.addEventListener('keydown', e => { if ($('page').hidden || $('dlg').open || document.fullscreenElement) return; if (e.key === 'Escape') leave(); else if (e.key === ' ' && !e.target.closest('button,input,a')) { e.preventDefault(); playing ? pause() : play(); } });
document.addEventListener('pointerdown', () => { if (ctx?.state === 'suspended') ctx.resume().then(() => { if (playing) { sound(false); sound(true); } }); }, true); // opened from a link: the browser allows sound only after a tap
addEventListener('hashchange', route);

// ---------- form ----------
const radios = (box, name, opts, change) => { $(box).replaceChildren(...Object.entries(opts).map(([v, l]) => { const a = document.createElement('label'), i = document.createElement('input'); i.type = 'radio'; i.name = name; i.value = v; i.id = `${name}-${v}`; i.onchange = change; a.append(i, l); return a; })); };
const val = n => document.querySelector(`input[name=${n}]:checked`)?.value, tick1 = (n, v) => { const e = $(`${n}-${v}`); if (e) e.checked = true; };
let editing = null, pin = null, pics = [], busy = false, sure = false;
let cafe = null; const pick = capture ? { set() {} } : makeMap($('pickmap'), { onPin: p => { setPin(p.lat, p.lng, address(p) || 'Pinned', p.cafe); if (!$('f-place').value.trim()) $('f-place').value = p.city || ''; }, onPick: (a, b) => setPin(a, b, 'Pinned where you tapped') });
function setPin(lat, lng, say, id = null) { pin = { lat, lng }; cafe = id; pick.set([...pins.filter(p => !id || p.cafe !== id).map(p => ({ ...p, on: false })), { lat, lng, on: true, cafe: id, visits: [] }]); $('pinned').textContent = `${say}. ${id ? '' : 'Tap the map to adjust.'}`; }
$('towns').replaceChildren(...PLACES.map(p => new Option('', p.name)));
$('f-near').oninput = e => {
  const v = e.target.value.trim(), g = v.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || v.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || v.match(/[?&](?:q|query|ll)=(-?\d+\.?\d*)(?:,|%2C)(-?\d+\.?\d*)/i) || v.match(/^(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)$/);
  if (g) { const a = +g[1], b = +g[2]; if (a > 5 && a < 38 && b > 67 && b < 99) { setPin(a, b, 'Pinned'); pick.go(a, b, 15); } else $('pinned').textContent = 'Those coordinates are outside India.'; return; }
  if (/maps\.app\.goo\.gl|goo\.gl/.test(v)) { $('pinned').textContent = 'Short links hide the location. Open it, then copy the full address from the browser, or tap the map.'; return; }
  const p = PLACES.find(p => p.name.toLowerCase() === v.toLowerCase()); if (p) { pick.go(p.lat, p.lng, 11); $('pinned').textContent = 'Now tap the outlet on the map.'; }
};
const names3 = () => { const v = val('driver') || 'one', n = k => $(k === 'one' ? 'f-one' : 'f-two').value.trim() || nm(k); radios('o-driver', 'driver', { one: n('one'), two: n('two'), both: 'We took turns' }); tick1('driver', v); };
radios('o-travel', 'travel', TRAVEL, () => { $('who').hidden = !drives({ travel: val('travel') }); }); radios('o-setting', 'setting', SETTING); names3(); $('f-one').onchange = $('f-two').onchange = names3;
function showPics() { [...$('pics').querySelectorAll('button')].forEach(b => b.remove()); pics.forEach((p, i) => { const b = document.createElement('button'), m = new Image(), s = document.createElement('b'); b.type = 'button'; m.src = src(p); m.alt = ''; s.textContent = i ? 'Remove' : 'Billboard'; b.setAttribute('aria-label', `Remove photo ${i + 1}`); b.append(m, s); b.onclick = () => { pics.splice(i, 1); showPics(); }; $('pics').insertBefore(b, $('pics').lastElementChild); }); $('pics').lastElementChild.hidden = pics.length >= 6; }
$('f-pics').onchange = async e => {
  const files = [...e.target.files]; e.target.value = ''; $('err').textContent = '';
  for (const f of files.slice(0, 6 - pics.length)) { try { const i = await loadImg(URL.createObjectURL(f)), k = Math.min(1, 1600 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .86)); pics.push({ blob, url: URL.createObjectURL(blob) }); } catch { $('err').textContent = `${f.name} could not be read. Try a JPG or PNG.`; } showPics(); }
};
function fill(c) { $('f-trip').value = c.trip || ''; $('f-date').value = c.date || ''; $('f-why').value = c.why || ''; $('f-place').value = c.place || ''; $('f-near').value = c.near || ''; tick1('travel', c.travel || 'car'); tick1('setting', c.setting || 'highway'); $('f-one').value = c.one ?? names.one; $('f-two').value = c.two ?? names.two; names3(); tick1('driver', c.driver || 'one'); $('who').hidden = !drives({ travel: val('travel') }); pics = [...(c.photos || [])]; showPics(); pin = null; cafe = null; $('pinned').textContent = 'Tap the outlet on the map.'; pick.set(pins.map(p => ({ ...p, on: false }))); if (c.lat != null && c.lat !== '') { const o = cafeOf(c); setPin(+c.lat, +c.lng, o ? address(o) : 'Pinned', c.cafe || null); } }
const blank = () => { const n = new Date(); return { date: `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}` }; };
function form(c) { editing = c?.id && !c.draft ? c.id : null; sure = false; $('f-title').textContent = editing ? 'Edit this conquest' : 'Add a conquest'; $('del').hidden = !editing; $('del').textContent = 'Delete'; $('err').textContent = ''; fill(c || blank()); pause(); $('dlg').showModal(); pick.size(); if (pin) pick.jump(pin.lat, pin.lng, 14); else pick.home(); }
const read = () => ({ trip: $('f-trip').value.trim(), date: $('f-date').value, why: $('f-why').value.trim(), place: $('f-place').value.trim(), travel: val('travel'), driver: val('driver'), setting: val('setting'), lat: pin?.lat ?? null, lng: pin?.lng ?? null, cafe, photos: [...pics] });
let draft = null; const isOpen = () => $('dlg').open;
$('add').onclick = () => { form(draft); }; $('edit').onclick = () => form(current); $('cancel').onclick = () => { $('dlg').close(); draft = null; if (current.draft) leave(); };
$('preview').onclick = () => { const c = read(); if (!pin) { c.lat = 15.36; c.lng = 75.12; } draft = { ...read(), draft: !editing, id: editing || undefined, near: $('f-near').value, one: $('f-one').value, two: $('f-two').value }; $('dlg').close(); current = { ...c, id: editing || 'draft', draft: true }; go(current); say('Preview only, not saved yet.', 'Back to the form', () => { say(); const d = draft, e = d.id; form(d); if (e) { editing = e; $('del').hidden = false; } }); };
$('save').onclick = async () => {
  if (busy) return; const c = read(), err = m => { $('err').textContent = m; }; err('');
  if (!c.place) { $('f-place').focus(); return err('Add the outlet or area name.'); } if (!pin) { $('f-near').focus(); return err('Pin the stop: choose a town, paste a location or tap the map.'); }
  if (!canEdit) return err('Press Add a conquest at the top of the map first, to show it is you.');
  busy = true; $('save').disabled = true;
  try {
    const old = stops.find(s => s.id === editing), id = editing || `${c.date || 'stop'}-${Math.random().toString(36).slice(2, 8)}`, add = [];
    c.photos = pics.map(p => { if (typeof p === 'string') return p; const path = `photos/${id}-${Math.random().toString(36).slice(2, 8)}.jpg`; add.push({ path, blob: p.blob, url: p.url }); return path; });
    const saved = { id, ...c, createdAt: old?.createdAt || Date.now() }, who = { one: $('f-one').value.trim(), two: $('f-two').value.trim() };
    const data = await store.commit(`${old ? 'Update' : 'Conquer'} ${c.place}`, d => { d.names = who; d.stops = [...d.stops.filter(s => s.id !== id), saved]; }, add, (old?.photos || []).filter(p => !c.photos.includes(p)), m => { $('save').textContent = m; });
    for (const p of add) local[p.path] = p.url; pics = [...c.photos]; names = data.names; stops = sort(data.stops); draft = null; $('dlg').close(); refresh(); map.closePopup(); go(stops.find(s => s.id === id)); say('Saved. Visitors will see it in a minute or two, once GitHub updates the site.');
  } catch (e) { err(`Not saved: ${e?.message || 'something went wrong'} Your answers are still here, try again.`); }
  busy = false; $('save').disabled = false; $('save').textContent = 'Save conquest';
};
$('del').onclick = async () => { if (busy) return; if (!sure) { sure = true; $('del').textContent = 'Tap again to delete for good'; return; } busy = true; try { const c = stops.find(s => s.id === editing), id = editing, data = await store.commit(`Remove ${c.place}`, d => { d.stops = d.stops.filter(s => s.id !== id); }, [], c.photos || []); stops = sort(data.stops); draft = null; $('dlg').close(); refresh(); leave(); say('Deleted. The site updates in a minute or two.'); } catch (e) { $('err').textContent = `Not deleted: ${e?.message || 'try again'}`; } busy = false; };
let hush; function say(text, label, fn) { clearTimeout(hush); if (text && !label) hush = setTimeout(() => say(), 7000); $('note').hidden = !text; $('note').replaceChildren(text || ''); if (label) { const b = document.createElement('button'); b.textContent = label; b.style.marginLeft = '12px'; b.onclick = fn; $('note').append(b); } }
const sort = a => a.sort((x, y) => (x.date || '9999').localeCompare(y.date || '9999') || (x.createdAt || 0) - (y.createdAt || 0)); // in travel order

// ---------- stored stops and the owner's sign-in ----------
async function connect() {
  canEdit = store.signedIn();
  const [o, d] = await Promise.allSettled([cafes.length ? cafes : fetch('data/cafes.json').then(r => r.json()).then(a => a.map(([id, lat, lng, city, address]) => ({ id, lat, lng, city, address }))), store.load()]);
  if (o.value) cafes = o.value; if (d.value) { names = d.value.names; stops = sort(d.value.stops.filter(c => Number.isFinite(+c.lat) && Number.isFinite(+c.lng))); }
  if (!stops.length) { const h = cafes.map(o => [km(o, EXAMPLE), o]).sort((a, b) => a[0] - b[0])[0]?.[1]; if (h) Object.assign(EXAMPLE, { lat: h.lat, lng: h.lng, cafe: h.id }); }
  loaded = true; names3(); canEdit = store.signedIn(); refresh(); if (!o.value || !d.value) say('Some of the map could not be loaded. Reload to try again.');
  $('owner').textContent = canEdit ? 'Sign out' : 'Add a conquest'; map.closePopup(); window.mapReady = true;
}
$('owner').onclick = () => { if (canEdit) { store.signOut(); canEdit = false; $('owner').textContent = 'Add a conquest'; map.closePopup(); refresh(); } else { $('tok-err').textContent = ''; $('tok').value = ''; $('sign').showModal(); } };
$('sign-no').onclick = () => $('sign').close();
$('sign-form').onsubmit = async e => { e.preventDefault(); $('sign-go').disabled = true; $('tok-err').textContent = 'Checking…'; try { await store.signIn($('tok').value); $('tok').value = ''; $('sign').close(); await connect(); say('You are in. Now click the outlet you went to.'); } catch (x) { $('tok-err').textContent = x.message; } $('sign-go').disabled = false; };

$('start').onclick = () => play(0); $('play').onclick = () => playing ? pause() : play(); $('again').onclick = () => { pause(); play(0); }; $('gl').onclick = () => playing ? pause() : play();
$('seek').oninput = e => { const was = playing; pause(); t = +e.target.value; started = true; $('start').hidden = true; draw(); if (was) play(); };
$('mute').onclick = () => { muted = !muted; if (gain) gain.gain.value = muted ? 0 : .85; $('snd').style.display = muted ? 'none' : ''; $('mute').setAttribute('aria-pressed', muted); $('mute').setAttribute('aria-label', muted ? 'Turn sound on' : 'Sound'); };
$('full').onclick = () => { try { (document.fullscreenElement ? document.exitFullscreen() : $('film').requestFullscreen())?.catch?.(() => {}); } catch {} };
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) pause(); });
let filming; const startFilm = () => filming ??= (async () => {
  try {
    await Promise.all(['40px "Bowlby One"', '600 40px "Baloo Tamma 2"'].map(f => document.fonts.load(f, 'Aa₹ಕಾ'))); await new Promise(r => setTimeout(r, 30));
    const F = await import('./film.js'); ({ makeScore } = await import('./score.js')); ({ DURATION, CUE, frame } = F);
    const lite = !capture && (matchMedia('(pointer:coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4); dpr = capture ? 1 : Math.min(devicePixelRatio || 1, lite ? 1.25 : 1.75);
    film = F.makeFilm($('gl'), { lite, keep: capture });
    window.film = { seek: s => { t = s; draw(); }, load: c => loadFilm({ ...EXAMPLE, ...c }), makeScore: () => makeScore(DURATION, CUE, current.travel !== 'walk'), DURATION };
    if (!capture) new ResizeObserver(() => fit()).observe($('stage'));
  } catch (e) { console.error(e); $('go').textContent = 'This film needs WebGL. Try a current Chrome, Safari or Firefox.'; }
})();
if (capture) { $('home').hidden = true; $('page').hidden = false; document.body.replaceChildren($('film'), $('dlg')); $('film').style.borderRadius = 0; $('ctl').hidden = true; $('stage').style.cssText = 'height:100vh;max-height:none;aspect-ratio:auto'; $('start').hidden = true; await startFilm(); await loadFilm(current); window.ready = true; }
else { await connect(); route(); setTimeout(() => (window.requestIdleCallback || setTimeout)(startFilm), 1200); } // get the film ready so it starts at once
