// The two avatars (and passers-by), sculpted in code. Built facing +z, units are metres.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from './vendor/addons/utils/BufferGeometryUtils.js';

// CHANGE THE AVATARS HERE: skin, hair, clothes and accessories.
export const LOOKS = {
  one: { skin: '#d29872', lip: '#b8655c', hair: '#1d1517', style: 'back', brow: 1.15, smile: 'closed', lashes: true, top: '#26242b', bottom: '#4d78ab', shoe: '#f7f2ea', slim: true, jaw: .05, glasses: true, earrings: true, necklace: true, wrap: '#86b6dd', tall: 1 },
  two: { skin: '#b57850', lip: '#a35a4c', hair: '#17110f', style: 'curly', brow: 1.05, smile: 'open', beard: true, top: '#c23a35', sleeves: true, bottom: '#3b3f4a', shoe: '#efe9df', jaw: .06, tall: 1.08 },
};

const { sin, cos, PI, max, min, abs, hypot } = Math;
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .72, ...o });
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const step = (a, b, x) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const bump = (d, x, y, z, s) => { const l = hypot(x, y, z); return Math.exp(-((d.x - x / l) ** 2 + (d.y - y / l) ** 2 + (d.z - z / l) ** 2) / (2 * s * s)); };
const grit = (x, y, z) => sin(x * 91 + sin(y * 57) * 2) * sin(y * 83 + sin(z * 61) * 2) * sin(z * 77 + x * 40); // cheap noise

const limb = (r1, r2, len) => { const p = []; for (let i = 0; i <= 6; i++) { const a = i / 6 * PI / 2; p.push(new THREE.Vector2(sin(a) * r2, -len - cos(a) * r2)); } for (let i = 0; i <= 6; i++) { const a = i / 6 * PI / 2; p.push(new THREE.Vector2(cos(a) * r1, sin(a) * r1)); } return new THREE.LatheGeometry(p, 16); };
// a tube along points whose thickness follows r(0..1); flat squashes it front to back
function tube(pts, r, seg = 24, rad = 8, closed = false) {
  const c = new THREE.CatmullRomCurve3(pts, closed), g = new THREE.TubeGeometry(c, seg, 1, rad, closed), p = g.attributes.position, v = V(), o = V();
  for (let i = 0; i <= seg; i++) { c.getPointAt(closed ? (i % seg) / seg : i / seg, o); const k = r(i / seg); for (let j = 0; j <= rad; j++) { const q = i * (rad + 1) + j; v.fromBufferAttribute(p, q).sub(o).multiplyScalar(k).add(o); p.setXYZ(q, v.x, v.y, v.z); } }
  g.computeVertexNormals(); return g;
}
const smooth = g => { g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-5); g.computeVertexNormals(); return g; };

const spiral = (R, w, a) => { const p = []; for (let q = 0; q <= 9; q++) { const t = q / 9, b = a + t * PI * (2.3 + w); p.push(V(cos(b) * R * (1.1 - t * .35), sin(b) * R * (1.1 - t * .35), (t - .45) * R * 1.7)); } return tube(p, t => R * .46 * (.08 + Math.pow(sin(PI * min(1, .04 + t * .96)), .5)), 16, 6); };

function sculpt(k) { // returns the skull's surface as a function of direction
  return d => {
    const low = step(.05, -.95, d.y), p = V(d.x * .126, d.y * .152, d.z * .13);
    p.x *= 1 - k.jaw * low; p.z *= 1 - .06 * low; p.y *= 1 + .02 * low;
    let out = 0; for (const s of [-1, 1]) out += .0075 * bump(d, s * .55, -.4, .75, .28) - .0085 * bump(d, s * .37, .1, .92, .13) + .0085 * bump(d, s * .135, -.235, .97, .068);
    out += .019 * bump(d, 0, -.2, .98, .1) + .008 * bump(d, 0, -.03, 1, .085) + .004 * bump(d, 0, .1, 1, .09) + .007 * bump(d, 0, -.88, .6, .2) + .0045 * bump(d, 0, -.47, .88, .17);
    return p.addScaledVector(d, out);
  };
}

function buildHead(k, H, fine) {
  const surf = sculpt(k), dir = (x, y) => V(x, y, Math.sqrt(max(0, 1 - x * x - y * y))), at = (x, y, off = 0) => { const d = dir(x, y); return surf(d).addScaledVector(d, off); };
  const skin = new THREE.Color(k.skin), blush = new THREE.Color(k.skin).lerp(new THREE.Color('#c9483c'), .3), hairC = new THREE.Color(k.hair), stub = skin.clone().lerp(hairC, .9), c = new THREE.Color(), d = V();
  let g = new THREE.SphereGeometry(1, fine ? 168 : 40, fine ? 126 : 30); const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).normalize(); const q = surf(d); c.copy(skin); const front = step(.1, .5, d.z);
    for (const s of [-1, 1]) c.lerp(blush, .75 * bump(d, s * .52, -.24, .82, .16)); c.lerp(blush, .45 * bump(d, 0, -.2, 1, .08));
    if (k.beard) { // short full beard: cheek line, sideburns, moustache, clear lips
      const ax = abs(d.x), line = -.43 + step(.5, .92, ax) * .5, n = grit(d.x, d.y, d.z) * .035; let b = step(line + .055, line - .05, d.y + n) * step(-.42, -.1, d.z) * .88;
      const mo = step(.085, .035, abs(d.y + .335 + ax * ax * .8 + n * .4)) * step(.4, .3, ax) * step(.0, .02, d.z); b = max(b, mo * .95);
      const lips = hypot(d.x / .285, (d.y + .445) / .1); if (d.z > 0) b *= max(step(.85, 1.15, lips), mo); b *= 1 - .35 * step(.05, .12, abs(d.y + .55)) * step(.09, .03, ax) * step(-.6, -.5, d.y);
      c.lerp(stub, b); if (b > .4) q.addScaledVector(d, .0035 * b + grit(d.x * 2, d.y * 2, d.z * 2) * .0012 * b);
    }
    p.setXYZ(i, q.x, q.y, q.z); col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g = smooth(g); H.add(mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .58 })));

  const skinM = std(k.skin, { roughness: .58 }), hair = std(k.hair, { roughness: .42 }), white = std('#fbf7f2', { roughness: .22 }), dark = std('#1a0e0b', { roughness: .12 }), iris = std('#3a1f14', { roughness: .15 }), glint = new THREE.MeshBasicMaterial({ color: '#fff' });
  for (const s of [-1, 1]) {
    const e = joint(H, s * .0455, .0165, .0985), R = .0285; e.rotation.y = s * .14; const ball = mesh(new THREE.SphereGeometry(R, 24, 18), white); ball.scale.set(1.14, .92, .8); e.add(ball);
    const look = joint(e, 0, 0, 0); look.rotation.y = -s * .12; const ir = mesh(new THREE.SphereGeometry(.0165, 24, 16), iris, 0, .0005, .0122); ir.scale.z = .75; look.add(ir); const pu = mesh(new THREE.SphereGeometry(.0098, 18, 12), dark, 0, .0005, .0182); pu.scale.z = .75; look.add(pu); look.add(mesh(new THREE.SphereGeometry(.0031, 8, 8), glint, .0052, .006, .0252));
    const lid = mesh(new THREE.SphereGeometry(R * 1.09, 26, 14, 0, PI * 2, 0, PI * .5), skinM); lid.scale.set(1.15, .94, .86); lid.rotation.x = k.smile === 'open' ? -.42 : -.4; e.add(lid); // relaxed upper lid
    const under = mesh(new THREE.SphereGeometry(R * 1.07, 26, 12, 0, PI * 2, PI * .5, PI * .5), skinM); under.scale.set(1.15, .94, .84); under.rotation.x = k.smile === 'open' ? .34 : .5; e.add(under);
    const a = lid.rotation.x, L = []; for (let i = 0; i <= 8; i++) { const t = -1.25 + i / 8 * 2.5, x = sin(t) * R * 1.27, z = cos(t) * R * .97; L.push(V(x + (k.lashes && t * s > 1 ? s * .003 : 0), -z * sin(a) + (k.lashes && t * s > 1 ? .004 : 0) + .0004, z * cos(a) + .0004)); }
    e.add(mesh(tube(L, t => (k.lashes ? .0019 : .0012) * (.5 + sin(t * PI) * .6), 18, 6), dark)); // lash line
    const b = []; for (let i = 0; i <= 6; i++) { const t = i / 6; b.push(at(s * (.135 + t * .44), .325 + sin(t * 2.3) * .075 - t * t * .03, .0015)); }
    const br = mesh(tube(b, t => .0078 * k.brow * (.62 + .5 * sin(min(1, t * 1.6 + .25) * PI * .6)) * (1 - .72 * step(.55, 1, t)), 22, 8), hair); H.add(br);
    const ear = mesh(new THREE.SphereGeometry(.031, 18, 14), skinM, s * .1225, .0, -.006); ear.scale.set(.42, 1.12, .74); ear.rotation.set(0, -s * .35, s * .1); H.add(ear); const inner = mesh(new THREE.SphereGeometry(.018, 12, 10), std('#' + blush.getHexString()), s * .131, .002, .003); inner.scale.set(.35, 1.1, .7); H.add(inner);
  }
  // mouth
  const lipM = std(k.lip, { roughness: .45 });
  if (k.smile === 'open') {
    const N = 14, up = [], lo = []; for (let i = 0; i <= N; i++) { const t = i / N * 2 - 1; up.push(at(t * .25, -.42 + t * t * .06, .002)); lo.push(at(t * .25, -.525 + t * t * .18, .002)); }
    const fill = (a, b, off, mat) => { const v = [], ix = []; a.forEach((q, i) => v.push(q.x, q.y, q.z + off, b[i].x, b[i].y, b[i].z + off)); for (let i = 0; i < N; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); f.setIndex(ix); f.computeVertexNormals(); const m = mesh(f, mat); m.castShadow = false; H.add(m); };
    fill(up, lo, .0012, std('#5a1a1c', { side: THREE.DoubleSide })); fill(up, up.map((q, i) => q.clone().lerp(lo[i], .66)), .0024, std('#fdf8f0', { roughness: .25, side: THREE.DoubleSide }));
    H.add(mesh(tube(up, t => .0026 * (.35 + sin(t * PI)), 24, 8), lipM)); H.add(mesh(tube(lo, t => .0044 * (.3 + sin(t * PI) * .8), 24, 8), lipM));
  } else {
    const mid = [], up = [], lo = []; for (let i = 0; i <= 12; i++) { const t = i / 12 * 2 - 1, y = -.455 + abs(t) ** 2.2 * .055; mid.push(at(t * .235, y, .0052 - abs(t) * .003)); up.push(at(t * .185, y + .021 - .008 * Math.exp(-t * t * 30), .0008)); lo.push(at(t * .165, y - .034, .0008)); }
    H.add(mesh(tube(up, t => .0052 * (.3 + sin(t * PI) * .75), 26, 8), lipM)); H.add(mesh(tube(lo, t => .0072 * (.25 + sin(t * PI) * .8), 26, 8), lipM)); H.add(mesh(tube(mid, t => .0014 * (.7 + .3 * sin(t * PI)), 26, 6), std('#6b2f2c')));
  }

  // hair: a second skin that rises out of the scalp behind the hairline
  const crown = joint(H, 0, 0, 0), curly = k.style === 'curly', back = k.style === 'back';
  const line = az => curly ? .6 - .42 * step(.62, 1.15, abs(az)) - .62 * step(1.4, 2.1, abs(az)) : .78 - .34 * step(.4, 1.1, abs(az)) - 1.1 * step(1.12, back ? 1.5 : 1.7, abs(az)); // height of the hairline round the head
  let h = new THREE.SphereGeometry(1, fine ? 150 : 40, fine ? 90 : 28); const hp = h.attributes.position; const lift = d => { const az = Math.atan2(d.x, d.z), e = step(line(az) - .05, line(az) + .13, d.y); const full = curly ? .009 + .012 * max(0, d.y) : back ? .012 + .014 * step(.2, .9, d.y) : .014; return [e, full]; };
  for (let i = 0; i < hp.count; i++) { d.fromBufferAttribute(hp, i).normalize(); const [e, full] = lift(d), q = surf(d), az = Math.atan2(d.x, d.z), groove = back ? sin(az * 34 + d.y * 5) * .0011 + sin(az * 13) * .0011 : curly ? grit(d.x * .22, d.y * .22, d.z * .22) * .006 : 0; q.addScaledVector(d, -.007 + e * (.007 + full + groove)); hp.setXYZ(i, q.x, q.y, q.z); }
  crown.add(mesh(smooth(h), hair));
  if (curly) { // short curls all over, a few on the forehead
    const parts = [], m = new THREE.Matrix4(), qn = new THREE.Quaternion(), n = fine ? 520 : 60, gold = PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      const y = 1 - (i + .5) / n * 1.5, r = Math.sqrt(max(0, 1 - y * y)), a = i * gold; d.set(cos(a) * r, y, sin(a) * r); if (y < line(Math.atan2(d.x, d.z)) + .03) continue;
      const w = .5 + .5 * sin(i * 12.9), top = max(0, y), pos = surf(d).addScaledVector(d, .009 + .005 * w + .013 * top);
      qn.setFromUnitVectors(V(0, 0, 1), d.clone().add(V(sin(i * 3.1) * .55, sin(i * 5.7) * .55 - .2, sin(i * 7.3) * .55)).normalize()); const curl = spiral(.0085 + .004 * w + .002 * top, w, i); curl.applyMatrix4(m.compose(pos, qn, V(1, 1, 1))); parts.push(curl);
    }
    for (const [x, y, r] of [[-.4, .6, .011], [-.27, .585, .012], [-.12, .6, .011], [.05, .575, .013], [.2, .6, .011], [.36, .59, .012]]) { const q = at(x, y, .009), curl = spiral(r, .8, x * 9); curl.rotateX(-.5); curl.translate(q.x, q.y, q.z); parts.push(curl); }
    crown.add(mesh(mergeGeometries(parts), hair));
  }
  if (back) { // long, loosely wavy, falling behind and over the shoulders
    const parts = [], n = fine ? 38 : 14; for (let i = 0; i < n; i++) { const t = i / (n - 1) * 2 - 1, side = abs(t), sg = Math.sign(t) || 1, az = PI + t * 1.8, w = sin(i * 7.7), fwd = step(.72, 1, side), root = V(sin(az) * .62, .74 - side * .1, cos(az) * .62 - .05).normalize(), mid = V(sin(az), .2 + w * .04, cos(az)).normalize(), a = surf(root).addScaledVector(root, .006), b = surf(mid).addScaledVector(mid, .013), x = b.x, len = .235 + w * .012 - fwd * .01, wave = (q, m) => sin(q * 6 + i * .9) * m;
      parts.push(tube([a, b, V(x * 1.07, -.05, b.z * 1.02 - .006), V(x * 1.1 + wave(1, .004), -.11, b.z * .9 - .012 + fwd * .012), V(x * 1.12 + sg * fwd * .006 + wave(2, .009), -.11 - (len - .11) * .5, b.z * .78 - .018 + fwd * .05 + wave(3, .007)), V(x * 1.02 + wave(4, .012), -len, b.z * .7 - .008 + fwd * .066 + wave(5, .008))], q => .0195 * (.35 + .75 * step(0, .3, q)) * (1 - .85 * step(.7, 1, q)), 26, 8)); }
    const m = mesh(mergeGeometries(parts), hair); H.add(m);
  }
  const extras = joint(H, 0, 0, 0);
  if (k.glasses) { // pushed up on the head
    const G = joint(extras, 0, .153, .071), blk = std('#131217', { roughness: .22 }), lens = std('#4b4159', { roughness: .08, metalness: .35, transparent: true, opacity: .82 }); G.rotation.x = -.85; G.scale.setScalar(1.14);
    for (const s of [-1, 1]) { const pts = [[-.03, .013], [0, .019], [.029, .016], [.032, 0], [.021, -.017], [0, -.02], [-.022, -.016], [-.031, -.002]].map(([x, y]) => V(s * .037 + x * s, y, 0)); G.add(mesh(tube(pts, () => .0036, 40, 8, true), blk)); const sh = new THREE.Shape(new THREE.CatmullRomCurve3(pts, true).getPoints(30).map(q => new THREE.Vector2(q.x, q.y))); const l = mesh(new THREE.ShapeGeometry(sh), lens); lens.side = THREE.DoubleSide; l.castShadow = false; G.add(l); }
    G.add(mesh(tube([V(-.009, .006, 0), V(0, .009, .002), V(.009, .006, 0)], () => .0034, 8, 8), blk));
    for (const s of [-1, 1]) extras.add(mesh(tube([V(s * .077, .155, .07), V(s * .108, .128, .05), V(s * .134, .078, .018), V(s * .142, .012, -.015)], () => .0034, 18, 6), blk));
  }
  const silver = std('#dfe1e8', { metalness: .75, roughness: .28 });
  if (k.earrings) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const r = .0115 + i * .0038, f = new THREE.CylinderGeometry(r * .25, r, r * 1.35, 12, 1); f.scale(1, 1, .3); const m = mesh(f, silver, s * .134, -.05 - i * .02, .034); m.rotation.y = s * .45; H.add(m); }
  return { crown, extras, silver };
}

export function makeHuman(k, fine = false) {
  const root = new THREE.Group(), body = joint(root, 0, .9, 0); root.scale.setScalar(k.tall ?? 1);
  k = { jaw: .15, brow: 1, smile: 'closed', lip: '#a3584e', style: k.long ? 'back' : 'short', slim: !!k.long, ...k };
  const skin = std(k.skin, { roughness: .6 }), top = std(k.top, { roughness: .88 }), bottom = std(k.bottom, { roughness: .85 }), shoe = std(k.shoe), sole = std('#f4efe8'), wide = k.slim ? .15 : .168;
  const ctrl = (k.slim ? [[0, -.12], [.158, -.11], [.176, -.02], [.156, .15], [.166, .32], [.16, .42], [.095, .5], [.06, .525]] : [[0, -.12], [.166, -.11], [.18, -.02], [.176, .17], [.196, .34], [.186, .43], [.118, .507], [.062, .54]]).map(p => new THREE.Vector2(...p)), tp = [ctrl[0], ...new THREE.SplineCurve(ctrl.slice(1)).getPoints(28)];
  const torso = mesh(new THREE.LatheGeometry(tp, 36), top); torso.scale.z = .78; body.add(torso);
  const collar = mesh(new THREE.TorusGeometry(.07, .0075, 10, 34), top, 0, k.slim ? .507 : .52, .004); collar.rotation.x = PI / 2 - .12; body.add(collar);
  if (k.sleeves) { const hem = mesh(new THREE.TorusGeometry(.17, .017, 10, 36), top, 0, -.085, 0); hem.rotation.x = PI / 2; hem.scale.y = .78; body.add(hem); }
  body.add(mesh(new THREE.CylinderGeometry(.052, .06, .14, 16), skin, 0, .56, 0));
  const head = joint(body, 0, .6, 0), H = joint(head, 0, .135, .004); H.scale.setScalar(1.2); const parts = buildHead(k, H, fine);
  if (k.necklace) { const loop = (w, dy, r) => { const p = []; for (let i = 0; i <= 14; i++) { const t = (i / 14 * 2 - 1) * 2.0, f = cos(t); p.push(V(sin(t) * w, .515 - dy * max(0, f + .15), .025 + f * .072 + dy * max(0, f) * .55)); } body.add(mesh(tube(p, () => r, 40, 6), parts.silver)); return p; }; loop(.07, .035, .0017); const L = loop(.078, .075, .0017); for (const i of [4, 7, 10]) body.add(mesh(new THREE.SphereGeometry(.0062, 12, 10), std('#fbf6ee', { roughness: .2 }), L[i].x, L[i].y - .004, L[i].z + .003)); }
  if (k.wrap) { // sweater worn across one shoulder, knotted at the side
    const w = std(k.wrap, { roughness: .92 }), P = [[-.132, .468, .02], [-.075, .4, .128], [.02, .29, .156], [.115, .17, .14], [.178, .09, .02], [.12, .15, -.125], [.01, .28, -.148], [-.09, .41, -.108]].map(p => V(...p));
    for (const [o, r] of [[0, .031], [.026, .022], [-.026, .023]]) body.add(mesh(tube(P.map(p => V(p.x + o * .75, p.y + o * .75, p.z)), t => r * (1 + .1 * sin(t * 44 + o * 90)), 90, 10, true), w));
    const kn = mesh(new THREE.SphereGeometry(.04, 18, 14), w, .155, .115, .085); kn.scale.set(1, .85, .8); body.add(kn); for (const [x, z] of [[.185, .1], [.14, .125]]) body.add(mesh(tube([V(.155, .115, .09), V(x, .03, z + .015), V(x + .008, -.09, z)], t => .021 + t * .007, 14, 10), w));
  }
  const arm = s => {
    const sh = joint(body, s * (wide + .022), k.slim ? .41 : .41, 0); sh.add(mesh(limb(k.sleeves ? .06 : .056, k.sleeves ? .05 : .042, .24), k.sleeves ? top : skin));
    if (!k.sleeves) { const sl = mesh(limb(.066, .06, .12), top); sh.add(sl); const cuff = mesh(new THREE.CylinderGeometry(.061, .064, .05, 18), top, 0, -.145, 0); sh.add(cuff); }
    const el = joint(sh, 0, -.25, 0); el.add(mesh(limb(k.sleeves ? .05 : .041, k.sleeves ? .04 : .03, k.sleeves ? .19 : .22), k.sleeves ? top : skin)); if (k.sleeves) { const c = mesh(new THREE.TorusGeometry(.034, .011, 8, 20), top, 0, -.212, 0); c.rotation.x = PI / 2; el.add(c); el.add(mesh(new THREE.CylinderGeometry(.028, .027, .05, 14), skin, 0, -.225, 0)); }
    const hand = joint(el, 0, -.25, 0), palm = mesh(new RoundedBoxGeometry(.03, .062, .062, 4, .014), skin, 0, -.022, 0); hand.add(palm);
    for (let i = 0; i < 4; i++) { const f = mesh(new THREE.CapsuleGeometry(.0092, .036 - abs(i - 1.4) * .006, 4, 10), skin, -s * .003, -.066, .0225 - i * .0152); f.rotation.z = -s * .14; hand.add(f); }
    const th = mesh(new THREE.CapsuleGeometry(.0105, .03, 4, 10), skin, -s * .004, -.026, .04); th.rotation.x = -.6; hand.add(th); return { sh, el, hand, s };
  };
  const leg = s => {
    const hip = joint(body, s * .085, -.05, 0); hip.add(mesh(limb(.088, .064, .39), bottom)); const kn = joint(hip, 0, -.4, 0); kn.add(mesh(limb(.063, .052, .32), bottom)); const cuff = mesh(new THREE.CylinderGeometry(.053, .056, .04, 18), bottom, 0, -.345, 0); kn.add(cuff);
    kn.add(mesh(new RoundedBoxGeometry(.098, .082, .235, 4, .038), shoe, 0, -.402, .045)); kn.add(mesh(new RoundedBoxGeometry(.104, .028, .245, 3, .013), sole, 0, -.436, .045)); return { hip, kn };
  };
  const L = arm(1), R = arm(-1), A = leg(1), B = leg(-1), me = { root, body, head, L, R, A, B };
  me.helmet = on => { parts.crown.visible = parts.extras.visible = !on; };
  me.reset = () => { for (const o of [body, head, L.sh, L.el, R.sh, R.el, A.hip, A.kn, B.hip, B.kn]) o.rotation.set(0, 0, 0); body.position.y = .9; L.sh.rotation.z = .1; R.sh.rotation.z = -.1; };
  me.walk = (p, a = 1) => {
    me.reset(); const s = sin(p), c = cos(p); A.hip.rotation.x = -s * .52 * a; B.hip.rotation.x = s * .52 * a; A.kn.rotation.x = max(0, c) * .85 * a; B.kn.rotation.x = max(0, -c) * .85 * a;
    L.sh.rotation.x = s * .45 * a; R.sh.rotation.x = -s * .45 * a; L.el.rotation.x = R.el.rotation.x = -.32 * a; body.position.y = .9 - .022 * a + abs(c) * .03 * a; body.rotation.y = s * .06 * a; body.rotation.z = c * .018 * a;
  };
  me.sit = () => { me.reset(); for (const l of [A, B]) { l.hip.rotation.x = -1.45; l.kn.rotation.x = 1.15; } };
  me.hold = (arm, lift = 0) => { arm.sh.rotation.x = -.5 - lift * .95; arm.sh.rotation.z = arm.s * (.08 + lift * .1); arm.el.rotation.x = -1.45 + lift * .55; arm.hand.rotation.x = -arm.sh.rotation.x - arm.el.rotation.x; }; // cup level, chest height to raised toast
  me.reset(); return me;
}
