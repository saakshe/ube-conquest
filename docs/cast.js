// The ube, the vehicles and a cow. The people are in people.js.
// Everything here is built facing +z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/addons/geometries/RoundedBoxGeometry.js';
import { Batch, matte, canvasTex } from './world.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .75, ...o });
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; };
const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
export function makeUbe() {
  const g = new THREE.Group();
  const v = a => a.map(p => new THREE.Vector2(...p));
  const drink = canvasTex(8, 128, (c, w, h) => { const l = c.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#f6ecff'); l.addColorStop(.28, '#d3b2ff'); l.addColorStop(.62, '#9a57ee'); l.addColorStop(1, '#6a23c4'); c.fillStyle = l; c.fillRect(0, 0, w, h); });
  g.add(mesh(new THREE.LatheGeometry(v([[0, 0], [.034, 0], [.046, .135], [0, .135]]), 22), new THREE.MeshStandardMaterial({ map: drink, emissiveMap: drink, emissive: '#fff', emissiveIntensity: .3, roughness: .3 })));
  g.add(mesh(new THREE.LatheGeometry(v([[.036, -.003], [.05, .15], [.053, .152], [.053, .16], [.046, .175], [.03, .2], [.012, .206]]), 22), new THREE.MeshStandardMaterial({ color: '#fff', transparent: true, opacity: .3, roughness: .05, side: THREE.DoubleSide, depthWrite: false })));
  const foam = mesh(new THREE.SphereGeometry(.043, 16, 10), std('#e2c8ff'), 0, .142, 0); foam.scale.y = .72; g.add(foam);
  const straw = mesh(new THREE.CylinderGeometry(.0065, .0065, .2, 8), std('#5a1fa8'), .012, .19, 0); straw.rotation.z = -.16; g.add(straw);
  g.scale.setScalar(1.45);
  return g;
}

// ---- the car: an open-top cruiser ----
export function makeCar() {
  const root = new THREE.Group(), paint = new THREE.MeshPhysicalMaterial({ color: '#12a5a0', roughness: .32, metalness: .25, clearcoat: 1, clearcoatRoughness: .12 });
  const cream = std('#f7ead3', { roughness: .4 }), chrome = std('#f1eef2', { metalness: .85, roughness: .22 }), black = std('#1b191f', { roughness: .6 }), leather = std('#c56a3d', { roughness: .55 });
  const profile = cabin => {
    const s = new THREE.Shape(); s.moveTo(-2.12, .38); s.lineTo(-1.76, .34); s.absarc(-1.32, .36, .42, Math.PI, 0, true); s.lineTo(.9, .3); s.absarc(1.34, .36, .42, Math.PI, 0, true); s.lineTo(2.08, .34);
    s.quadraticCurveTo(2.2, .5, 2.12, .7); s.quadraticCurveTo(1.95, .86, 1.3, .9); s.lineTo(.62, .95);
    if (cabin) { s.lineTo(.6, .46); s.lineTo(-1.05, .46); s.lineTo(-1.1, .97); } else s.quadraticCurveTo(-.3, .87, -1.1, .97);
    s.quadraticCurveTo(-1.8, .98, -2.16, .82); s.quadraticCurveTo(-2.24, .55, -2.12, .38); return s;
  };
  const slab = (w, cabin, x, mat, bevel = .06) => { const g = new THREE.ExtrudeGeometry(profile(cabin), { depth: w - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 18 }); g.rotateY(-Math.PI / 2); g.translate(x + w / 2 - bevel, 0, 0); return mesh(g, mat); };
  root.add(slab(.2, false, .78, paint), slab(.2, false, -.78, paint), slab(1.5, true, 0, paint, .02));
  root.add(mesh(new THREE.BoxGeometry(1.36, .06, 1.6), black, 0, .5, -.22));
  for (const s of [-1, 1]) {
    root.add(mesh(new THREE.BoxGeometry(.02, .05, 3.7), cream, s * .945, .62, 0));
    root.add(mesh(new RoundedBoxGeometry(.03, .035, .16, 2, .012), chrome, s * .95, .76, -.45));
    const seat = mesh(new RoundedBoxGeometry(.52, .16, .52, 4, .06), leather, s * .36, .6, -.35), back = mesh(new RoundedBoxGeometry(.52, .66, .15, 4, .06), leather, s * .36, .92, -.7); back.rotation.x = -.16; root.add(seat, back);
    const lamp = mesh(new THREE.SphereGeometry(.115, 18, 14), new THREE.MeshBasicMaterial({ color: '#fff0c8' }), s * .64, .67, 2.1); lamp.scale.z = .45; root.add(lamp);
    const ring = mesh(new THREE.TorusGeometry(.125, .02, 10, 24), chrome, s * .64, .67, 2.12); root.add(ring);
    root.add(mesh(new RoundedBoxGeometry(.34, .1, .06, 2, .02), new THREE.MeshBasicMaterial({ color: '#ff3b30' }), s * .62, .74, -2.2));
    const mirror = mesh(new RoundedBoxGeometry(.18, .11, .07, 2, .03), paint, s * 1.03, 1.0, .58); root.add(mirror);
    const post = mesh(new THREE.CylinderGeometry(.022, .022, .56, 8), chrome, s * .72, 1.17, .5); post.rotation.x = -.5; root.add(post);
  }
  for (const z of [2.2, -2.26]) root.add(mesh(new RoundedBoxGeometry(1.76, .12, .12, 3, .05), chrome, 0, .43, z));
  root.add(mesh(new RoundedBoxGeometry(.86, .16, .05, 2, .02), black, 0, .62, 2.14));
  for (let i = 0; i < 9; i++) root.add(mesh(new THREE.BoxGeometry(.02, .15, .02), chrome, -.36 + i * .09, .62, 2.17));
  const glass = mesh(new THREE.PlaneGeometry(1.42, .5), new THREE.MeshStandardMaterial({ color: '#cfeaf2', transparent: true, opacity: .16, roughness: .05, metalness: .5, side: THREE.DoubleSide, depthWrite: false }), 0, 1.17, .5); glass.rotation.x = -.5; glass.castShadow = false; root.add(glass);
  root.add(mesh(new RoundedBoxGeometry(1.5, .045, .045, 2, .02), chrome, 0, 1.41, .37));
  const wheel = mesh(new THREE.TorusGeometry(.17, .02, 8, 24), black, -.36, 1.02, .2); wheel.rotation.x = -.45; root.add(wheel);
  const plate = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.font = '600 46px "Baloo Tamma 2"'; c.textAlign = 'center'; c.fillText('KA 03 UBE 1', w / 2, 49); });
  for (const s of [-1, 1]) { const p = mesh(new THREE.PlaneGeometry(.56, .14), new THREE.MeshBasicMaterial({ map: plate, color: '#a9a3a8' }), 0, s > 0 ? .43 : .6, s * 2.29); if (s < 0) p.rotation.y = Math.PI; root.add(p); }
  const wheels = [];
  for (const x of [-.8, .8]) for (const z of [-1.32, 1.34]) {
    const g = joint(root, x, .35, z), t = mesh(new THREE.TorusGeometry(.25, .1, 12, 28), black); t.rotation.y = Math.PI / 2; t.scale.z = 1.05; g.add(t);
    const hub = mesh(new THREE.CylinderGeometry(.2, .2, .13, 20), cream); hub.rotation.z = Math.PI / 2; g.add(hub);
    const cap = mesh(new THREE.CylinderGeometry(.09, .09, .17, 14), chrome); cap.rotation.z = Math.PI / 2; g.add(cap);
    for (let i = 0; i < 5; i++) { const b = mesh(new THREE.BoxGeometry(.145, .035, .035), black); b.position.set(0, Math.cos(i * 1.257) * .145, Math.sin(i * 1.257) * .145); g.add(b); }
    wheels.push(g);
  }
  return { root, wheels, steer: wheel };
}

// ---- the scooter ----
export function makeScooter() {
  const b = new Batch(), c = '#a35be0', cr = '#f7ead3', k = '#1b191f';
  b.add(new RoundedBoxGeometry(.42, .42, .95, 5, .16), c, 0, .56, -.42).add(new RoundedBoxGeometry(.34, .06, .5, 3, .02), cr, 0, .3, .2).add(new RoundedBoxGeometry(.42, .72, .1, 5, .05), c, 0, .66, .5, { rx: -.2 });
  b.add(new RoundedBoxGeometry(.34, .11, .98, 4, .05), '#c56a3d', 0, .81, -.4).add(new RoundedBoxGeometry(.22, .18, .42, 4, .08), c, 0, .4, .74).add(new THREE.CylinderGeometry(.03, .03, .5, 10), '#d8d3dc', 0, 1.02, .5, { rx: -.2 });
  b.add(new THREE.CylinderGeometry(.018, .018, .66, 8), '#d8d3dc', 0, 1.2, .44, { rz: Math.PI / 2 }).add(new RoundedBoxGeometry(.24, .2, .2, 4, .08), c, 0, 1.2, .5).add(new THREE.SphereGeometry(.075, 14, 10), '#fff1c4', 0, 1.21, .6);
  for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(.026, .026, .12, 10), k, s * .33, 1.2, .44, { rz: Math.PI / 2 }).cyl('#d8d3dc', .008, .008, .2, s * .26, 1.22, .44).add(new THREE.SphereGeometry(.06, 12, 8), k, s * .28, 1.44, .44, { s: [1, .8, .3] });
  for (const z of [-.62, .78]) b.add(new THREE.TorusGeometry(.17, .06, 10, 24), k, 0, .23, z, { ry: Math.PI / 2 }).add(new THREE.CylinderGeometry(.12, .12, .09, 16), cr, 0, .23, z, { rz: Math.PI / 2 });
  b.box('#ff4433', .16, .08, .04, 0, .62, -.92);
  return b.mesh(matte({ roughness: .4 }));
}
export function makeHelmet(color) {
  const g = new THREE.Group(), m = std(color, { roughness: .3, side: THREE.DoubleSide });
  const shell = mesh(new THREE.SphereGeometry(.186, 26, 18, 0, Math.PI * 2, 0, Math.PI * .56), m, 0, .165, -.02); shell.rotation.x = -.3; g.add(shell);
  const peak = mesh(new RoundedBoxGeometry(.2, .018, .1, 2, .008), m, 0, .262, .17); peak.rotation.x = .1; g.add(peak); return g;
}

// ---- traffic ----
const wheelPair = (b, x, z, r = .24) => { b.add(new THREE.CylinderGeometry(r, r, .12, 16), '#1b191f', x, r, z, { rz: Math.PI / 2 }).add(new THREE.CylinderGeometry(r * .5, r * .5, .13, 12), '#cfcad0', x, r, z, { rz: Math.PI / 2 }); };
export function makeAuto() { // auto-rickshaw: green body, yellow hood
  const b = new Batch(), y = '#f7c21c', g = '#1c8a46', k = '#221f26';
  b.add(new RoundedBoxGeometry(1.24, .62, 1.5, 3, .1), g, 0, .66, -.5).add(new RoundedBoxGeometry(1.0, .7, .6, 4, .18), g, 0, .7, .95).add(new RoundedBoxGeometry(1.2, .08, 1.1, 2, .03), k, 0, .4, .4);
  b.add(new RoundedBoxGeometry(1.32, .22, 2.1, 4, .1), y, 0, 1.76, -.2).add(new RoundedBoxGeometry(1.28, .95, .14, 3, .05), y, 0, 1.3, -1.2);
  b.box('#2b3550', .7, .32, .04, 0, 1.25, -1.28);
  for (const s of [-1, 1]) { b.box(k, .05, .95, .05, s * .52, .85, .98, { rx: -.2 }).box(y, .06, .9, .5, s * .62, .9, -.98); wheelPair(b, s * .52, -.85); b.box('#ff4433', .14, .1, .04, s * .48, .62, -1.27); }
  b.box('#8b4a2f', 1, .14, .45, 0, .92, -.6).box('#8b4a2f', 1, .5, .1, 0, 1, -.9); wheelPair(b, 0, 1.15);
  b.add(new THREE.CapsuleGeometry(.2, .35, 4, 10), '#a98a5b', 0, 1.15, .15).add(new THREE.SphereGeometry(.14, 14, 10), '#8a5a3c', 0, 1.55, .15).add(new THREE.SphereGeometry(.1, 12, 10), '#fff1c4', 0, .82, 1.24);
  return b.mesh(matte({ roughness: .5 }));
}
export function makeBus() {
  const b = new Batch(), c = '#2f6fbd';
  b.add(new RoundedBoxGeometry(2.5, 2.7, 10, 3, .22), c, 0, 1.85, 0).box('#f4f1ea', 2.53, .5, 9.6, 0, 1.15, 0).box('#27324c', 2.54, .95, 8.8, 0, 1.95, -.3).box('#27324c', 2.2, 1.2, .1, 0, 1.75, 4.98).box('#ffb648', 1.7, .32, .1, 0, 2.95, 4.99);
  for (let i = -4; i <= 4; i++) b.box(c, 2.56, .95, .12, 0, 1.95, i * 1.02);
  for (const s of [-1, 1]) { for (const z of [-3, 3.2]) wheelPair(b, s * 1.18, z, .5); b.box('#fff1c4', .3, .2, .1, s * .9, .85, 5); }
  return b.mesh(matte({ roughness: .45 }));
}
export function makeHatch(color) {
  const b = new Batch();
  b.add(new RoundedBoxGeometry(1.6, .62, 3.5, 4, .18), color, 0, .68, 0).add(new RoundedBoxGeometry(1.42, .62, 1.9, 4, .22), color, 0, 1.18, -.25).add(new RoundedBoxGeometry(1.45, .36, 1.5, 3, .1), '#28314a', 0, 1.2, -.25).add(new RoundedBoxGeometry(1.2, .36, 1.94, 3, .1), '#28314a', 0, 1.2, -.25);
  for (const s of [-1, 1]) { for (const z of [-1.1, 1.1]) wheelPair(b, s * .74, z, .29); b.box('#fff1c4', .32, .14, .05, s * .55, .7, 1.74).box('#e23329', .3, .16, .05, s * .58, .75, -1.75); }
  return b.mesh(matte({ roughness: .35 }));
}
export function makeCow() {
  const b = new Batch(), w = '#efe4d6', d = '#7a5a48';
  b.add(new THREE.CapsuleGeometry(.36, .85, 6, 16), w, 0, 1.02, 0, { rx: Math.PI / 2 }).add(new THREE.SphereGeometry(.24, 14, 10), w, 0, 1.42, .38).add(new THREE.CapsuleGeometry(.17, .3, 5, 12), w, 0, 1.3, .85, { rx: .9 });
  b.add(new THREE.SphereGeometry(.26, 14, 10), d, .17, 1.12, -.25, { s: [.9, .8, 1.2] }).add(new RoundedBoxGeometry(.24, .26, .46, 4, .1), w, 0, 1.45, 1.2, { rx: .35 }).add(new RoundedBoxGeometry(.2, .16, .14, 3, .06), '#c99a8c', 0, 1.36, 1.42, { rx: .35 });
  for (const s of [-1, 1]) { b.cyl('#3f3230', .012, .035, .3, s * .12, 1.56, 1.06, { rz: -s * .4 }).add(new THREE.SphereGeometry(.09, 8, 6), d, s * .2, 1.52, 1.04, { s: [1.3, .5, .7] }).add(new THREE.SphereGeometry(.022, 8, 6), '#171113', s * .115, 1.52, 1.25); for (const z of [-.42, .42]) b.cyl(w, .075, .055, .7, s * .2, .06, z).cyl('#3f3230', .06, .065, .08, s * .2, 0, z); }
  b.cyl(d, .018, .022, .7, 0, .5, -.8, { rx: .1 });
  return b.mesh(matte());
}
