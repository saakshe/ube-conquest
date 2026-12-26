// The city: sky, road, buildings, trees, landmark, metro and café. Units are metres.
// The road runs along z. The car drives towards -z on the left (x < 0), as in India.
import * as THREE from 'three';
import { mergeGeometries } from './vendor/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from './vendor/addons/geometries/RoundedBoxGeometry.js';

export const CAFE = { name: 'CAFE COFFEE DAY' };
export const METRO_Z = 205;

// Repeatable random numbers, so the city is the same on every visit.
let seed = 7;
export const rnd = (a = 1, b) => {
  seed = (seed * 16807) % 2147483647;
  const r = seed / 2147483647;
  return b === undefined ? r * a : a + r * (b - a);
};
const pick = list => list[Math.floor(rnd(list.length))];

// ---- the purple conquest wave, added to every city material ----
export const wave = { uR: { value: -50 }, uC: { value: new THREE.Vector2(-13, 0) } };
export function conquerable(mat) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, wave);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWav;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWav=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWav;uniform float uR;uniform vec2 uC;')
      .replace('#include <opaque_fragment>', `
        float wd=distance(vWav.xz,uC);
        float wm=smoothstep(uR,uR-7.,wd);
        float wl=dot(outgoingLight,vec3(.3,.55,.15));
        outgoingLight=mix(outgoingLight,vec3(.60,.27,1.05)*(wl*1.25+.035),wm*.7);
        outgoingLight+=vec3(.75,.25,1.5)*exp(-abs(wd-uR)*.38)*step(0.,uR)*.75;
        #include <opaque_fragment>`);
  };
  return mat;
}

// ---- batching: thousands of small parts become a few meshes ----
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color();
export class Batch {
  constructor() { this.parts = []; }
  add(geo, color, x = 0, y = 0, z = 0, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const s = o.s ?? [1, 1, 1];
    g.applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)), new THREE.Vector3(...s)));
    C.set(color);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([C.r, C.g, C.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.parts.push(g);
    return this;
  }
  box(color, w, h, d, x, y, z, o) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, o); }
  cyl(color, r1, r2, h, x, y, z, o, seg = 12) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), color, x, y + h / 2, z, o); }
  mesh(mat) {
    const m = new THREE.Mesh(mergeGeometries(this.parts), mat);
    m.castShadow = m.receiveShadow = true;
    this.parts = [];
    return m;
  }
}
export const matte = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, ...o });

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---- sky ----
export function makeSky() {
  const u = { sun: { value: new THREE.Vector3(.5, .3, -.7) }, uP: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 sun;uniform float uP;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.1;a*=.5;}return s;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);
        vec3 c=mix(vec3(1.,.50,.24),vec3(.98,.36,.36),smoothstep(0.,.16,y));
        c=mix(c,vec3(.42,.27,.56),smoothstep(.12,.42,y));c=mix(c,vec3(.10,.14,.36),smoothstep(.38,.95,y));
        vec3 s=normalize(vec3(sun.x,.13,sun.z));float g=max(dot(v,s),0.);
        c+=vec3(1.,.55,.2)*pow(g,14.)*.55+vec3(1.,.85,.55)*smoothstep(.9975,.9985,g)*2.2;
        vec2 p=v.xz/(v.y+.18)*1.6;float k=smoothstep(.48,.78,fb(p))*smoothstep(.02,.2,y);
        c=mix(c,mix(vec3(1.,.55,.45),vec3(.62,.36,.60),smoothstep(.1,.5,y)),k*.75);
        c=mix(c,c*vec3(.72,.55,1.25),uP*.6);
        gl_FragColor=vec4(c,1.);}`,
  }));
  m.frustumCulled = false; m.renderOrder = -1;
  m.userData.u = u;
  return m;
}

// ---- façades ----
function facade(style) {
  const lit = [];
  const draw = (g, w, h, glow) => {
    const n = 4, c = w / n;
    g.fillStyle = glow ? '#000' : '#fff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const k = i * n + j; if (!glow) lit[k] = rnd() < .36;
      const x = i * c, y = j * c, on = lit[k];
      const wx = style === 1 ? c * .06 : c * .2, ww = c - 2 * wx, wy = c * .2, wh = c * (style === 2 ? .66 : .5);
      if (!glow) {
        g.fillStyle = 'rgba(90,60,70,.16)'; g.fillRect(x, y, c, c * .05);
        g.fillStyle = '#e9dccb'; g.fillRect(x + wx - 5, y + wy - 5, ww + 10, wh + 10);
        g.fillStyle = on ? '#ffcf87' : pick(['#33405c', '#3c4a68', '#2b3650']); g.fillRect(x + wx, y + wy, ww, wh);
        if (!on) { g.fillStyle = 'rgba(255,170,130,.28)'; g.beginPath(); g.moveTo(x + wx, y + wy + wh); g.lineTo(x + wx + ww * .55, y + wy); g.lineTo(x + wx + ww * .85, y + wy); g.lineTo(x + wx + ww * .3, y + wy + wh); g.fill(); }
        g.fillStyle = '#e9dccb'; for (let q = 1; q < (style === 1 ? 4 : 2); q++) g.fillRect(x + wx + ww * q / (style === 1 ? 4 : 2) - 2, y + wy, 4, wh);
        if (style === 2) { g.fillStyle = 'rgba(70,50,60,.85)'; g.fillRect(x + c * .1, y + c * .6, c * .8, 4); for (let q = 0; q < 11; q++) g.fillRect(x + c * .1 + q * c * .078, y + c * .6, 3, c * .28); }
        if (style === 0 && rnd() < .3) { g.fillStyle = '#d8d8d8'; g.fillRect(x + c * .3, y + c * .76, c * .26, c * .14); g.fillStyle = '#777'; g.beginPath(); g.arc(x + c * .4, y + c * .83, c * .05, 0, 7); g.fill(); }
      } else if (on) { g.fillStyle = '#ffb45e'; g.fillRect(x + wx, y + wy, ww, wh); }
    }
  };
  const map = canvasTex(512, 512, (g, w, h) => draw(g, w, h, false), true);
  const emissiveMap = canvasTex(512, 512, (g, w, h) => draw(g, w, h, true), true);
  return conquerable(new THREE.MeshStandardMaterial({ map, emissiveMap, emissive: '#ffffff', emissiveIntensity: .75, vertexColors: true, roughness: .8 }));
}
function walls(w, h, d) {
  const f = [];
  const side = (len, rot, x, z) => {
    const g = new THREE.PlaneGeometry(len, h), u = g.attributes.uv, a = Math.max(1, Math.round(len / 3.2)) / 4, b = Math.max(1, Math.round(h / 3.3)) / 4;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * a, u.getY(i) * b);
    g.rotateY(rot); g.translate(x, 0, z); f.push(g);
  };
  side(w, 0, 0, d / 2); side(w, Math.PI, 0, -d / 2); side(d, Math.PI / 2, w / 2, 0); side(d, -Math.PI / 2, -w / 2, 0);
  return mergeGeometries(f);
}

const SHOPS = [
  ['ಹೋಟೆಲ್', 'SRI DARSHINI', '#1f7a4d', '#fff4cf'], ['ಸಿಲ್ಕ್', 'MAYURA SILKS', '#8c1d4f', '#ffd98a'],
  ['', 'BRIGHT MOBILES', '#1c4fa0', '#ffffff'], ['ಔಷಧಿ', 'CITY MEDICALS', '#ffffff', '#c22026'],
  ['ದೋಸೆ', 'DOSA CAMP', '#e5602b', '#fff2d9'], ['', 'FILMY SALON', '#232323', '#ff9ec4'],
  ['ಪುಸ್ತಕ', 'BLOSSOM READS', '#f2c230', '#3a2413'], ['', 'NAMMA GYM', '#111b2e', '#8be04e'],
  ['ಬೇಕರಿ', 'IYENGAR BAKES', '#c8452e', '#fff'], ['', 'PIXEL OPTICALS', '#0d7f8c', '#fff'],
];

function city(scene, lite) {
  const solid = new Batch(), glow = new Batch(), fac = [0, 1, 2].map(facade), fb = fac.map(() => new Batch()), signs = new Batch();
  const signTex = canvasTex(1024, 1280, (g, w, h) => {
    const rh = h / SHOPS.length;
    SHOPS.forEach(([k, n, bg, fg], i) => {
      g.fillStyle = bg; g.fillRect(0, i * rh, w, rh); g.fillStyle = fg; g.textBaseline = 'middle'; g.textAlign = 'center';
      g.font = `600 ${k ? 62 : 84}px "Baloo Tamma 2"`;
      if (k) g.fillText(k, w * .2, i * rh + rh * .54, w * .3);
      g.fillText(n, k ? w * .66 : w * .5, i * rh + rh * .55, w * .62);
      g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(10, i * rh + 10, w - 20, rh - 20);
    });
  });

  // ground and road
  solid.box('#8d7466', 900, .1, 1100, 0, -.16, 0);
  solid.box('#48444d', 14, .1, 1000, 0, -.09, 0);
  solid.box('#48444d', 500, .1, 14, 0, -.088, METRO_Z);
  for (let z = -300; z < 420; z += 7) if (Math.abs(z - METRO_Z) > 9) {
    solid.box('#f3c94d', .16, .02, 3.4, 0, .006, z);
    for (const x of [-3.5, 3.5]) solid.box('#e9e2dc', .12, .02, 2.2, x, .006, z);
  }
  for (const s of [-1, 1]) for (const [a, b] of [[-320, METRO_Z - 8], [METRO_Z + 8, 440]]) {
    solid.box('#b49c8d', 4.6, .16, b - a, s * 9.3, 0, (a + b) / 2);
    for (let z = a; z < b; z += 2) if (z > -80 && z < 370) solid.box(Math.round(z / 2) % 2 ? '#2b2930' : '#f6efe2', .28, .22, 2, s * 7.05, 0, z + 1);
  }
  for (let i = 0; i < 9; i++) solid.box('#efe8e2', .7, .02, 4, -6 + i * 1.5, .012, METRO_Z - 11);

  // buildings
  const pastel = ['#f4d8b8', '#eab49a', '#f1e6d2', '#d9a8a0', '#b9cbc9', '#f2c78a', '#cfb4c9', '#e6d2c4', '#c98e78'];
  const building = (x, z, w, d, h, shop, s) => {
    const k = Math.floor(rnd(3)), col = pick(pastel), base = shop ? 3.7 : 0;
    fb[k].add(walls(w, h, d), col, x, base + h / 2, z);
    solid.box(col, w + .5, .5, d + .5, x, base + h, z);
    solid.box('#a78f86', w - .6, .06, d - .6, x, base + h + .5, z);
    if (rnd() < .75) solid.cyl('#24222a', .8, .85, 1.5, x + rnd(-2, 2), base + h + .5, z + rnd(-2, 2));
    if (rnd() < .4) solid.box('#cdb7aa', 3, 2.4, 3, x, base + h + .5, z);
    if (shop) {
      const fx = x - s * w / 2; // side that faces the road
      solid.box('#5d4a4e', w, base, d, x, 0, z);
      const n = Math.max(1, Math.round(d / 6)), bw = d / n;
      for (let i = 0; i < n; i++) {
        const zz = z - d / 2 + bw * (i + .5), id = Math.floor(rnd(SHOPS.length));
        glow.box(pick(['#ffca7d', '#ffd9a0', '#ff9f6b']), .1, 2.2, bw - 1.2, fx - s * .02, .3, zz);
        solid.box('#3b2e35', .16, 2.3, .12, fx - s * .06, .3, zz);
        const g = new THREE.PlaneGeometry(bw - .5, 1), u = g.attributes.uv;
        for (let q = 0; q < u.count; q++) u.setY(q, 1 - (id + 1 - u.getY(q)) / SHOPS.length);
        signs.add(g, '#ffffff', fx - s * .32, 3.15, zz, { ry: -s * Math.PI / 2 });
        solid.box('#40333a', .26, 1.1, bw - .4, fx - s * .15, 2.6, zz);
        if (rnd() < .5) solid.box(pick(['#c8452e', '#2f7f73', '#e0a030', '#7b4fa0']), 1.6, .08, bw - .8, fx - s * .9, 2.42, zz, { rz: s * .24 });
      }
    }
  };
  for (const s of [-1, 1]) {
    for (let z = -290; z < 400;) {
      const d = rnd(11, 18), c = z + d / 2;
      const blocked = Math.abs(c - METRO_Z) < d / 2 + 8 || (s < 0 && Math.abs(c) < 9.5 + d / 2);
      if (blocked) { z += 1.5; continue; }
      const near = c > -45 && c < 60, w = rnd(11, 15), h = near ? rnd(5, 9) : rnd(6, 20);
      building(s * (11.7 + w / 2), c, w, d - .6, h, true, s);
      z += d;
    }
    for (let z = -330; z < 420; z += rnd(17, 26)) {
      if (Math.abs(z - METRO_Z) < 16) continue;
      const near = z > -60 && z < 70;
      building(s * rnd(38, 46), z, 14, rnd(12, 17), near ? rnd(9, 15) : rnd(14, 32), false, s);
      building(s * rnd(68, 84), z + rnd(9), 17, rnd(14, 20), near ? rnd(10, 20) : rnd(18, 44), false, s);
      if (rnd() < .8) building(s * rnd(110, 160), z, 20, 20, rnd(18, 58), false, s);
      if (rnd() < .6) building(s * rnd(190, 260), z, 24, 24, rnd(25, 75), false, s);
    }
  }

  // pink tabebuia, jacaranda and rain trees
  const leaves = new Batch(), tree = planter(solid, leaves, lite);
  for (const s of [-1, 1]) for (let z = -170; z < 375; z += rnd(11, 16)) {
    if (Math.abs(z - METRO_Z) < 14 || (s < 0 && z > -13 && z < 17)) continue;
    tree(s * 8.3, z, rnd() < .5 ? 0 : rnd() < .55 ? 1 : 2, s > 0 && z > -30 && z < 45 ? .8 : 1);
  }
  tree(-8.4, 13.4, 0, 1.05); tree(-8.4, -12.5, 0, 1.15);

  // street lights
  for (let z = -160; z < 370; z += 26) for (const s of [-1, 1]) {
    if (Math.abs(z - METRO_Z) < 9 || (s < 0 && Math.abs(z) < 14)) continue;
    solid.cyl('#3a3740', .07, .1, 6.6, s * 7.5, 0, z, {}, 8).box('#3a3740', 2, .09, .09, s * 6.6, 6.55, z);
    glow.box('#ffe2a8', .7, .08, .24, s * 5.8, 6.48, z);
  }

  metro(solid);
  scene.add(solid.mesh(conquerable(matte())), leaves.mesh(conquerable(matte({ roughness: .95 }))));
  const gm = glow.mesh(conquerable(new THREE.MeshBasicMaterial({ vertexColors: true }))); gm.castShadow = false; scene.add(gm);
  fb.forEach((b, i) => scene.add(b.mesh(fac[i])));
  const sm = signs.mesh(conquerable(new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: '#fff', emissiveIntensity: .35, vertexColors: true }))); sm.castShadow = false; scene.add(sm);
}

function planter(solid, leaves, lite) {
  const blob = new THREE.IcosahedronGeometry(1, lite ? 1 : 2);
  { const p = blob.attributes.position, v = new THREE.Vector3(); // lumpy, still smooth
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + .09 * Math.sin(v.x * 7) * Math.sin(v.y * 6 + 1) * Math.sin(v.z * 8)); p.setXYZ(i, v.x, v.y, v.z); } }
  return (x, z, kind, k = 1) => {
    const pal = kind === 0 ? ['#f58fb8', '#ffb0cd', '#ec77a6', '#ffc6da'] : kind === 1 ? ['#5e8a45', '#7aa050', '#47733f', '#93ab55'] : ['#a77fd6', '#8e68c4', '#bd9be6', '#9a74cf'];
    solid.cyl('#5b4038', .16 * k, .28 * k, 3.4 * k, x, 0, z, {}, 8);
    for (const a of [0, 2.1, 4.2]) solid.cyl('#5b4038', .07 * k, .13 * k, 2 * k, x + Math.cos(a) * .55 * k, 2.8 * k, z + Math.sin(a) * .55 * k, { rz: -Math.cos(a) * .55, rx: Math.sin(a) * .55 }, 6);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + rnd(.6), r = i < 6 ? rnd(1, 1.75) : rnd(.6), q = rnd(.85, 1.35) * k;
      leaves.add(blob, pick(pal), x + Math.cos(a) * r * k, (4.5 + (i > 5 ? 1.05 : rnd(-.3, .6))) * k, z + Math.sin(a) * r * k, { s: [q, q * .74, q], ry: a });
    }
    if (kind !== 1) for (let i = 0; i < 12; i++) solid.cyl(pick(pal), .1, .1, .015, x + rnd(-2.4, 1.6), .165, z + rnd(-2.4, 2.4), {}, 5);
  };
}

function metro(b) {
  b.box('#cfc3bd', 520, 1.1, 9.6, 0, 9, METRO_Z);
  for (const s of [-1, 1]) b.box('#e2d8d1', 520, 1.1, .3, 0, 10.1, METRO_Z + s * 4.7).box('#7a3fb0', 520, .3, .06, 0, 10.35, METRO_Z + s * 4.88);
  for (let i = -8; i <= 8; i++) { const x = i * 28 + 14; b.cyl('#bfb2ac', 1, 1.1, 8, x, 0, METRO_Z, {}, 16).box('#bfb2ac', 2.2, 1.4, 8, x, 7.7, METRO_Z); }
}
export function makeTrain() {
  const b = new Batch(), g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const x = i * 21.6;
    b.add(new RoundedBoxGeometry(21, 3.3, 2.9, 3, .4), '#eceaf0', x, 12.2, 0).box('#7a3fb0', 21.02, .5, 2.94, x, 10.9, 0).box('#2a2c40', 19, 1.1, 2.95, x, 12.1, 0);
    for (let d = -2; d <= 2; d++) b.box('#dcd9e4', 1.4, 2.1, 2.98, x + d * 4, 11.3, 0);
  }
  g.add(b.mesh(matte({ roughness: .35, metalness: .2 }))); return g;
}

// ---- other settings: highway, beach and hills ----
const LAND = {
  highway: { ground: '#b8a05a', verge: '#a98a5a', far: ['#c0905f', '#a87a5c', '#b98a68'] },
  beach: { ground: '#ecd3a0', verge: '#e0c08c', far: ['#7ba05a', '#6b9354'] },
  hills: { ground: '#6f9a48', verge: '#8a7a4c', far: ['#5c8f4a', '#74a552', '#4b7f4a', '#86ad58'] },
};
function country(scene, lite, kind) {
  const solid = new Batch(), glow = new Batch(), leaves = new Batch(), tree = planter(solid, leaves, lite), L = LAND[kind], beach = kind === 'beach';
  if (beach) { solid.box(L.ground, 480, .1, 1100, -214, -.16, 0).box('#2f8fa8', 700, .1, 1100, 376, -.2, 0).box('#fff3df', 1.6, .1, 1100, 26.6, -.15, 0).box('#8fd0d2', 5, .1, 1100, 30, -.17, 0); }
  else solid.box(L.ground, 1000, .1, 1100, 0, -.16, 0);
  solid.box('#4b464f', 14, .1, 1000, 0, -.09, 0);
  for (const s of [-1, 1]) solid.box(L.verge, 5, .1, 1000, s * 9.5, -.02, 0).box('#efe6da', .16, .02, 1000, s * 6.7, .006, 0);
  solid.box('#c3a68f', 5, .16, 26, -9.4, 0, 0);
  for (let z = -300; z < 420; z += 7) solid.box('#f3c94d', .16, .02, 3.4, 0, .006, z);
  const ball = new THREE.SphereGeometry(1, 28, 16);
  for (let i = 0; i < 46; i++) { // far hills
    const s = i % 2 ? 1 : -1; if (beach && s > 0) continue; const big = kind === 'hills', x = s * rnd(big ? 75 : 130, 300), z = rnd(-420, 380), w = rnd(35, 75);
    leaves.add(ball, pick(L.far), x, -3, z, { s: [Math.min(w, Math.abs(x) - 26), rnd(.2, .45) * w * (big ? 1.25 : .7), w] });
  }
  const palm = (x, z, k = 1) => {
    const lean = rnd(-.16, .16); for (let i = 0; i < 5; i++) solid.cyl('#8a6a52', (.15 - i * .012) * k, (.18 - i * .012) * k, 1.55 * k, x + lean * i * i * .4, i * 1.45 * k, z, { rz: -lean * i * .55 }, 7);
    const tx = x + lean * 9.5, ty = 7.2 * k; for (let i = 0; i < 9; i++) { const a = i * .698 + rnd(.3), r = 1.35 * k; leaves.add(ball, pick(['#4f9447', '#6aa84a', '#3f7f45', '#86b84f']), tx + Math.cos(a) * r, ty - .28 * k, z + Math.sin(a) * r, { s: [1.65 * k, .07, .36 * k], ry: -a, rz: -.34 }); }
    for (let i = 0; i < 3; i++) solid.add(ball, '#6b4a32', tx + Math.cos(i * 2.1) * .25, ty - .35, z + Math.sin(i * 2.1) * .25, { s: [.17, .17, .17] });
  };
  const oak = (x, z, k = 1) => { solid.cyl('#6a5448', .12 * k, .2 * k, 5 * k, x, 0, z, {}, 7); for (let i = 0; i < 4; i++) leaves.add(new THREE.ConeGeometry((1.9 - i * .36) * k, 2.7 * k, 14), pick(['#3f7448', '#4f8a4c', '#356642']), x, (3.6 + i * 1.5) * k, z); };
  for (const s of [-1, 1]) for (let z = -190; z < 300; z += beach ? rnd(6, 10) : rnd(8, 14)) {
    if (s < 0 && z > -13 && z < 17) continue; const near = s > 0 && z > -35 && z < 55, x = s * (near ? rnd(13, 15) : rnd(11, 18));
    if (beach) palm(x, z, near ? .75 : rnd(.8, 1.1)); else if (kind === 'hills') oak(x, z, near ? .5 : rnd(.7, 1.15)); else tree(x, z, rnd() < .75 ? 1 : 0, near ? .8 : rnd(.9, 1.4));
  }
  const house = (x, z, c) => { const w = rnd(6, 9), d = rnd(6, 10); solid.box(c, w, 3.4, d, x, 0, z).add(new THREE.ConeGeometry(1, 1, 4), '#b5533a', x, 4.4, z, { ry: Math.PI / 4, s: [w * .82, 2, d * .82] }); const f = x - Math.sign(x) * (w / 2 + .03); solid.box('#5a3a30', .1, 2.1, 1, f, 0, z); for (const q of [-1, 1]) glow.box('#ffcf87', .1, 1, 1, f, 1.1, z + q * d * .3); };
  const paint = beach ? ['#f5c84c', '#4fa8a0', '#ef8a62', '#f2efe4', '#d77aa0'] : ['#f0dcc0', '#d9b48f', '#c9d2b8'];
  for (let z = -150; z < 260; z += beach ? 21 : 38) for (const s of beach ? [-1] : [-1, 1]) if (Math.abs(z) > 24) house(s * rnd(24, 32), z + rnd(6), pick(paint));
  if (kind === 'highway') {
    for (let i = 0; i < 13; i++) { const s = i % 2 ? 1 : -1, x = s * rnd(55, 120), z = -190 + i * 36, h = 30, a = rnd(2); solid.cyl('#f2eee9', .45, .9, h, x, 0, z, {}, 12).box('#f2eee9', 1.2, 1.2, 3, x, h - .6, z); for (let q = 0; q < 3; q++) { const t = a + q * 2.094; solid.box('#fbf8f4', .8, 13, .16, x - Math.sin(t) * 6.6, h + Math.cos(t) * 6.6 - 6.5, z + 1.7, { rz: t }); } }
    for (let i = 0; i < 40; i++) { const s = i % 2 ? 1 : -1; solid.box(pick(['#8ea44c', '#d3b457', '#a9b257', '#c7a04e']), rnd(18, 34), .06, rnd(20, 40), s * rnd(36, 90), -.07 + i * .0006, rnd(-200, 260)); }
    for (let z = -180; z < 300; z += 40) solid.cyl('#5b5560', .1, .14, 9, 20, 0, z, {}, 7).box('#5b5560', 2.6, .14, .14, 20, 8.2, z);
    for (const x of [18.9, 21.1]) solid.box('#3a3640', .05, .05, 480, x, 8.35, 60);
  }
  if (beach) for (let i = 0; i < 9; i++) { const x = rnd(22, 25), z = -120 + i * 34 + rnd(9), c = pick(['#e2574c', '#2f7fb5', '#f0b93a']); solid.add(ball, c, x, .5, z, { s: [.9, .6, 3.4], ry: rnd(-.6, .6) }); solid.add(ball, '#5a3f34', x, .86, z, { s: [.68, .28, 2.8] }); }
  if (kind === 'hills') for (const s of [-1, 1]) for (let r = 0; r < 11; r++) for (let z = -120; z < 230; z += 5.4) { if (s < 0 && z > -14 && z < 16 && r < 5) continue; leaves.add(ball, r % 2 ? '#4f8f46' : '#5fa04b', s * (21 + r * 3), .15, z, { s: [1.05, .85, 2.9] }); }
  scene.add(solid.mesh(conquerable(matte())), leaves.mesh(conquerable(matte({ roughness: .95 }))));
  const gm = glow.mesh(conquerable(new THREE.MeshBasicMaterial({ vertexColors: true }))); gm.castShadow = false; scene.add(gm);
}
export function buildWorld(kind, lite) { const g = new THREE.Group(); seed = 7; LAND[kind] ? country(g, lite, kind) : city(g, lite); return g; }

// ---- the café ----
export function makeCafe() {
  const root = new THREE.Group(), b = new Batch(), g = new Batch(), x0 = -11.5;
  const red = '#b3202a', dark = '#3a2226';
  b.box('#b98a68', 11, .12, 17, -17, .1, 0).box('#e9cdb0', .3, 5, 17, -22.4, 0, 0);                 // floor, back wall
  b.box(dark, 11, 5, .4, -17, 0, 8.4).box(dark, 11, 5, .4, -17, 0, -8.4).box('#6b4a40', 11, .3, 17.2, -17, 4.6, 0);
  b.box(red, .7, 1.9, 17.4, x0, 3.3, 0).box('#f6e8d2', .74, .1, 17.4, x0, 3.24, 0).box('#f6e8d2', .74, .1, 17.4, x0, 5.18, 0); // fascia
  for (const z of [-8.3, -4.9, -2.15, .15, 3, 5.6, 8.3]) b.box(dark, .22, 3.3, .2, x0, 0, z);
  for (const z of [-5.3, 4.2]) b.box(red, .24, .55, z < 0 ? 6 : 8, x0, .1, z);
  // upper floor in brick with arched windows
  b.box('#b5604a', 10.4, 4.6, 17, -17, 5.2, 0).box('#f1ddc2', 10.9, .5, 17.5, -17, 9.8, 0);
  for (let i = 0; i < 5; i++) { const z = -6.6 + i * 3.3; b.box('#f1ddc2', .3, 2.7, 1.9, -11.75, 6, z); g.box('#ffc983', .3, 2.2, 1.4, -11.68, 6.2, z); b.box(dark, .32, 2.2, .08, -11.65, 6.2, z).box(dark, .32, .08, 1.4, -11.65, 7.3, z).box('#f1ddc2', .6, .14, 2.2, -11.5, 5.9, z); }
  // counter, shelves, menu, furniture
  b.box('#7b4a35', 1.2, 1.1, 8, -20, .2, 2).box('#f0dfc8', 1.4, .08, 8.2, -20, 1.3, 2);
  g.box('#ffdca4', .1, 1.2, 7, -22.1, 2.7, 2);
  for (let i = 0; i < 3; i++) g.box(['#8c56d8', '#ff9d57', '#c94f7c'][i], .12, .9, 1.7, -22, 2.85, -.2 + i * 2.2);
  for (let i = 0; i < 4; i++) { b.cyl('#24202a', .02, .02, 1.2, -16, 3.4, -5.5 + i * 3.7, {}, 5); g.add(new THREE.SphereGeometry(.26, 14, 10), '#ffd791', -16, 3.3, -5.5 + i * 3.7); }
  const table = (x, z) => {
    b.cyl('#33272b', .05, .05, .72, x, .16, z, {}, 8).cyl('#33272b', .26, .28, .04, x, .16, z, {}, 14).cyl('#d9a77c', .46, .46, .05, x, .88, z, {}, 22);
    for (const s of [-1, 1]) b.add(new RoundedBoxGeometry(.44, .07, .44, 2, .03), red, x, .62, z + s * .78).add(new RoundedBoxGeometry(.42, .5, .06, 2, .03), red, x, .92, z + s * 1).box('#33272b', .05, .45, .05, x - .17, .16, z + s * .95).box('#33272b', .05, .45, .05, x + .17, .16, z + s * .95).box('#33272b', .05, .45, .05, x - .17, .16, z + s * .62).box('#33272b', .05, .45, .05, x + .17, .16, z + s * .62);
  };
  table(-15, 3.6); table(-15, -5.4); table(-18, -5.6);
  for (const z of [-5.6, 5.1]) {
    table(-9.3, z); b.cyl('#eee', .035, .035, 2.3, -9.3, .16, z, {}, 8);
    for (let i = 0; i < 8; i++) b.add(new THREE.ConeGeometry(1.5, .6, 1, 1, true, i * Math.PI / 4, Math.PI / 4), i % 2 ? '#f6ead6' : '#8c56d8', -9.3, 2.65, z);
  }
  for (const z of [-3.1, 1]) { b.cyl('#d5764b', .3, .22, .5, -10.9, .16, z, {}, 14); for (let i = 0; i < 6; i++) b.add(new THREE.SphereGeometry(.24, 18, 14), '#5d8f4a', -10.9 + Math.cos(i) * .15, .86 + (i % 3) * .16, z + Math.sin(i) * .15); }
  // billboard frame
  for (const z of [-4.4, 4.4]) b.box('#37313b', .25, 3, .25, -13.5, 10.2, z);
  b.box('#37313b', .35, 6.9, 9.7, -13.4, 11.4, 0);
  root.add(b.mesh(conquerable(matte()))); const gm = g.mesh(conquerable(new THREE.MeshBasicMaterial({ vertexColors: true }))); gm.castShadow = false; root.add(gm);

  const glass = new THREE.MeshStandardMaterial({ color: '#ffe0c0', transparent: true, opacity: .13, roughness: .05, metalness: .4 });
  const pane = (w, z, h = 2.6, y = 1.95) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.04, h, w), glass); m.position.set(x0, y, z); root.add(m); return m; };
  pane(6, -5.2); pane(7.9, 4.2);
  const doors = [pane(1.06, -1.55, 3, 1.65), pane(1.06, -.45, 3, 1.65)];

  const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 1.8), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(1536, 256, (c, w, h) => {
    c.fillStyle = '#fff3dd'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.font = '148px "Bowlby One"'; c.fillText(CAFE.name, w / 2, h * .54, w * .96);
  }) })); sign.position.set(-11.12, 4.25, 0); sign.rotation.y = Math.PI / 2; root.add(sign);

  const board = new THREE.Mesh(new THREE.PlaneGeometry(9, 6.2), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  board.position.set(-13.2, 14.85, 0); board.rotation.y = Math.PI / 2; root.add(board);
  const waiting = canvasTex(900, 620, (c, w, h) => { c.fillStyle = '#2a1c33'; c.fillRect(0, 0, w, h); c.fillStyle = '#e7434b'; c.textAlign = 'center'; c.font = '86px "Bowlby One"'; c.fillText('NOT YET', w / 2, 290); c.fillText('CONQUERED', w / 2, 400); });
  board.material.map = waiting;
  const light = new THREE.PointLight('#ffb870', 60, 16, 1.8); light.position.set(-15, 3.2, -1); root.add(light);
  return { root, doors, board, waiting };
}
