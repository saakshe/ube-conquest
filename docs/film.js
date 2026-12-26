// The film: 14 seconds, built from the answers in the form.
// render(t) draws the exact frame for second t, so it can play, pause, scrub or be exported.
import * as THREE from 'three';
import { EffectComposer } from './vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/addons/postprocessing/OutputPass.js';
import { makeSky, buildWorld, makeTrain, makeCafe, wave, METRO_Z, rnd } from './world.js';
import { makeHuman, LOOKS } from './people.js';
import { makeUbe, makeCar, makeScooter, makeHelmet, makeAuto, makeBus, makeHatch, makeCow } from './cast.js';

export const CUE = { close: 2.2, arrive: 3.9, parked: 5.4, door: 5.7, cheers: 7.1, clink: 8.05, photo: 9.1, wave: 10.9, title: 11.25 };
export const DURATION = 14;

const { sin, cos, PI, min, max, abs, exp } = Math;
const cl = (x, a = 0, b = 1) => min(b, max(a, x));
const mix = (a, b, k) => a + (b - a) * k;
const ease = (t, a, b) => { const k = cl((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Fit any photo into the print's shape. Tall photos are shown whole, over a dimmed copy of themselves.
export function frame(img) {
  const W = 900, H = 620, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), k = max(W / img.width, H / img.height);
  const put = k => g.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k);
  put(k); if (img.width / img.height < 1.15) { g.fillStyle = 'rgba(42,20,66,.78)'; g.fillRect(0, 0, W, H); put(H / img.height); }
  return c;
}

export function makeFilm(canvas, { lite = false, keep = false } = {}) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: keep });
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.08;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#f0977a', 90, 520);
  const cam = new THREE.PerspectiveCamera(45, 16 / 9, .1, 2000), sky = makeSky(); scene.add(sky);
  scene.add(new THREE.HemisphereLight('#c9b4ea', '#d49a86', 2.3));
  const sun = new THREE.DirectionalLight('#ffc48a', 3.6); sun.castShadow = true; sun.shadow.mapSize.setScalar(lite ? 1024 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; scene.add(sun, sun.target);
  const cafe = makeCafe(); scene.add(cafe.root);

  // cast
  const A = makeHuman(LOOKS.one, true), B = makeHuman(LOOKS.two, true), ubeA = makeUbe(), ubeB = makeUbe();
  A.L.hand.add(ubeA); B.R.hand.add(ubeB); for (const u of [ubeA, ubeB]) u.position.set(0, -.1, .07); // inside hands, so the cups can meet
  const hats = [[A, '#f3efe6'], [B, '#e2574c']].map(([h, c]) => { const m = makeHelmet(c); h.head.add(m); m.scale.setScalar(1.08); return m; });
  const car = makeCar(), rides = { car: car.root, scooter: makeScooter(), auto: makeAuto(), bus: makeBus(), walk: new THREE.Group() };
  for (const r of Object.values(rides)) { r.visible = false; scene.add(r); }
  const train = makeTrain(); train.position.z = METRO_Z; scene.add(train);
  const cow = makeCow(); cow.position.set(-8.9, .16, 214); cow.rotation.y = 1.1; scene.add(cow);
  const cow2 = makeCow(); cow2.position.set(9.6, .1, 14); cow2.rotation.y = -2; scene.add(cow2);
  const auto = makeAuto(), bus = makeBus(), traffic = [ // [maker, lane x, z at t=0, speed towards -z]
    [auto, -5.2, 222, 9], [auto, -5.4, 196, 9], [makeHatch('#d8dbe2'), -5.2, 168, 11], [auto, 2.2, 190, -12], [bus, 5.1, 150, -12], [makeHatch('#b8323a'), 2.1, 128, -14], [auto, 5, 96, -11],
    [makeHatch('#3b5a94'), 2.1, 60, -13], [auto, 2.2, -75, -10], [makeHatch('#e8b13a'), 2.1, -140, -13], [bus, 5.1, -190, -11], [auto, 5, -120, -10],
  ].map(([m, x, z, v]) => { const o = m.clone(); scene.add(o); return { o, x, z, v }; });
  const crowd = [['#d4456a', '#3a3a52', 1, 9.6, 30, .9], ['#5077c9', '#5b4636', 0, 9.2, -22, -1.1], ['#7cb98a', '#2d3247', 1, 10, 6, -1], ['#efe6d6', '#4a5668', 0, 9.4, 192, 1], ['#e58a3c', '#3b2b3a', 1, -9.6, -34, 1]].map(([top, bottom, long, x, z, v], i) => {
    const h = makeHuman({ skin: ['#a86e4c', '#8f5a3d', '#c08a63'][i % 3], hair: '#1a1212', top, bottom, shoe: '#4b3a36', long: !!long, tall: 1 + (i % 3) * .03 }); scene.add(h.root); return { h, x, z, v };
  });
  const pin = new THREE.Group(), pinMat = new THREE.MeshStandardMaterial({ roughness: .35, emissiveIntensity: .55 });
  const drop = new THREE.Mesh(new THREE.LatheGeometry([[0, -2.6], [.25, -2], [.9, -.75], [1.18, .1], [1.05, .75], [.6, 1.15], [0, 1.3]].map(p => new THREE.Vector2(...p)), 30), pinMat), dot = new THREE.Mesh(new THREE.SphereGeometry(.62, 20, 16), new THREE.MeshBasicMaterial({ color: '#fff' })); dot.scale.z = 2.05; dot.position.y = .12; pin.add(drop, dot); scene.add(pin);
  const PN = lite ? 120 : 320, pet = new THREE.InstancedMesh(new THREE.CircleGeometry(.05, 5), new THREE.MeshStandardMaterial({ color: '#ffb3cf', side: THREE.DoubleSide, emissive: '#e67ba6', emissiveIntensity: .25 }), PN);
  pet.frustumCulled = false; scene.add(pet); const ps = Array.from({ length: PN }, () => [rnd(40), rnd(9), rnd(40), rnd(6.3), rnd(.5, 1.2)]), PM = new THREE.Object3D();

  const photo = new THREE.Texture(); photo.colorSpace = THREE.SRGBColorSpace;
  const setPhoto = c => { photo.dispose(); photo.image = c; photo.needsUpdate = true; };

  const composer = new EffectComposer(gl, new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: lite ? 0 : 4 }));
  composer.addPass(new RenderPass(scene, cam)); if (!lite) composer.addPass(new UnrealBloomPass(new THREE.Vector2(16, 16), .32, .55, .92)); composer.addPass(new OutputPass());
  let aspect = 16 / 9;
  function size(w, h, dpr) { aspect = w / h; gl.setPixelRatio(dpr); gl.setSize(w, h, false); composer.setPixelRatio(dpr); composer.setSize(w, h); }

  // ---- the answers ----
  let travel = 'car', driver = 'one', setting = 'city'; const worlds = {};
  function setup(c) {
    travel = rides[c.travel] ? c.travel : 'car'; driver = c.driver || 'one'; const want = ['city', 'highway', 'beach', 'hills'].includes(c.setting) ? c.setting : 'city';
    if (!worlds[want]) scene.add(worlds[want] = buildWorld(want, lite)); setting = want; for (const k in worlds) worlds[k].visible = k === setting;
    for (const k in rides) rides[k].visible = k === travel; train.visible = setting === 'city'; pet.visible = setting === 'city'; hats.forEach(h => { h.visible = false; });
  }

  function rideAt(t) { // x, z, speed of whatever you travelled in
    const slow = travel === 'walk' ? 2.6 : travel === 'scooter' || travel === 'auto' ? 21 : 26, rx = travel === 'walk' ? -10.1 : -1.9, end = travel === 'bus' ? 9.5 : 5.6;
    if (t < CUE.arrive) return [rx + sin(t * 1.4) * (travel === 'walk' ? 0 : .12), (travel === 'walk' ? 150 : 246) - slow * t, slow];
    const k = cl((t - CUE.arrive) / (CUE.parked - CUE.arrive)); if (travel === 'walk') return [rx, 11.5 - 2.9 * (t - CUE.arrive), 2.9];
    return [mix(-1.9, travel === 'bus' ? -5.5 : -5.7, ease(t, 4.1, 5.2)), end + 27 * (1 - k) ** 2, 36 * (1 - k)];
  }
  const place = (h, x, y, z, ry) => { h.root.position.set(x, y, z); h.root.rotation.y = ry; };
  const wavearm = (h, t, k) => { h.L.sh.rotation.z = .25 + k * 2.3; h.L.el.rotation.x = -.5 * (1 - k); h.L.el.rotation.z = k * (.25 + sin(t * 11) * .25); };

  function pose(t) {
    const [x, z, sp] = rideAt(t), ride = rides[travel], turn = ease(t, 4.1, 4.5) * (1 - ease(t, 4.9, 5.3)) * .17;
    ride.position.set(x, travel === 'walk' ? 0 : abs(sin(t * 23)) * .012 * cl(sp / 10), z); ride.rotation.set(ease(t, 4.9, 5.3) * (1 - ease(t, 5.4, 5.6)) * .025, PI + turn, travel === 'scooter' ? -turn * .9 + sin(t * 2.2) * .03 : turn * .15);
    for (const w of car.wheels) w.rotation.x = -(z / .35) % (2 * PI); car.steer.rotation.z = turn * 5;
    const riding = t < CUE.door, drv = driver === 'two' || (driver === 'both' && t >= CUE.close) ? B : A, oth = drv === A ? B : A; // taking turns: they swap between the first two shots
    const inside = riding && travel !== 'walk'; for (const h of [A, B]) { const p = inside ? ride : scene; if (h.root.parent !== p) p.add(h.root); h.root.visible = !(riding && travel === 'bus'); }
    hats.forEach((h, i) => { h.visible = inside && travel === 'scooter'; [A, B][i].helmet(h.visible); }); ubeA.visible = ubeB.visible = t >= CUE.cheers;
    if (inside) {
      drv.sit(); oth.sit(); const look = ease(t, 2.5, 2.8) * (1 - ease(t, 3.4, 3.7)), cheer = ease(t, .3, .6) * (1 - ease(t, 1.6, 1.9)) + ease(t, 2.7, 2.95);
      for (const h of [drv, oth]) { h.body.position.y = .86; h.head.rotation.x = sin(t * 6 + (h === A ? 0 : 1)) * .04; }
      if (travel === 'car') { // the driver sits on the right, as in India
        place(drv, -.36, -.22, -.42, 0); place(oth, .36, -.22, -.42, 0); drv.body.rotation.x = oth.body.rotation.x = -.1; drv.head.rotation.y = .5 * look; oth.head.rotation.y = -.5 * look; wavearm(oth, t, cheer); oth.R.sh.rotation.x = -.4; oth.R.el.rotation.x = -.8;
      } else if (travel === 'scooter') {
        place(drv, 0, .03, -.12, 0); place(oth, 0, .05, -.6, 0); for (const h of [drv, oth]) { h.A.hip.rotation.set(-1.15, 0, .3); h.B.hip.rotation.set(-1.15, 0, -.3); h.A.kn.rotation.x = h.B.kn.rotation.x = 1.25; } drv.body.rotation.x = .06; oth.head.rotation.y = -.35; wavearm(oth, t, cheer); oth.R.sh.rotation.x = -.9; oth.R.el.rotation.x = -.5;
      } else if (travel === 'auto') { place(A, .26, -.05, -.72, 0); place(B, -.26, -.05, -.72, 0); A.head.rotation.y = .5 - look * .8; B.head.rotation.y = -.5 + look * .8; wavearm(A, t, 0); A.R.sh.rotation.x = B.L.sh.rotation.x = B.R.sh.rotation.x = -.5; }
      if (travel !== 'auto') { drv.L.sh.rotation.x = drv.R.sh.rotation.x = travel === 'car' ? -.95 : -1.05; drv.L.el.rotation.x = drv.R.el.rotation.x = travel === 'car' ? -.55 : -.35; }
    } else if (riding) { // on foot
      const q = t * 8.2; place(A, x - .42, .16, z, PI); place(B, x + .42, .16, z + .15, PI); A.walk(q, 1.1); B.walk(q + 2.6, 1.1); const look = ease(t, 2.4, 2.8); A.head.rotation.y = .5 * look; B.head.rotation.y = -.5 * look; if (t > CUE.close) wavearm(A, t, 0);
    } else if (t < CUE.cheers) { // straight through the door
      const k = (t - CUE.door) / (CUE.cheers - CUE.door), px = mix(-7.3, -13, k); place(A, px - .35, .16, -.65, -PI / 2); place(B, px, .16, -1.4, -PI / 2); A.walk(t * 10.5, 1.2); B.walk(t * 10.5 + 1.4, 1.2);
    } else { // cheers, then a pose for the photo
      const u = t - CUE.cheers, step = 1 - ease(u, 0, .45), up = ease(u, .35, .85), low = ease(u, 1.2, 1.65), px = -9.1 - step * 1.3;
      place(A, px, .16, -.63, PI / 2); place(B, px - .06, .16, -1.4, PI / 2); A.walk(u * 10, step); B.walk(u * 10 + PI, step);
      const lift = up * .95 - low * .5 + sin(t * 2.2) * .01; A.hold(A.L, lift); B.hold(B.R, lift); A.L.sh.rotation.z += up * (.26 - low * .2); B.R.sh.rotation.z -= up * (.26 - low * .2);
      A.head.rotation.y = -.45 * up * (1 - low) - .1 * low; B.head.rotation.y = .45 * up * (1 - low) + .1 * low; A.head.rotation.z = low * .16; B.head.rotation.z = -low * .12; A.body.rotation.z += low * .05; B.body.rotation.z -= low * .04;
      A.R.sh.rotation.z = -.1 - low * .95; A.R.el.rotation.z = -low * 2.0 + sin(t * 9) * .12 * low; B.L.sh.rotation.z = .1 + low * .75; B.L.el.rotation.z = -low * 1.5;
      if (t > CUE.wave) { const q = ease(t, CUE.wave, 11.3); for (const [h, o] of [[A, 0], [B, .2]]) { h.root.position.y += abs(sin((t - o) * 6)) * .22 * q; h.L.sh.rotation.z = mix(h.L.sh.rotation.z, 2.7, q); h.R.sh.rotation.z = mix(h.R.sh.rotation.z, -2.7, q); } }
    }
    const op = ease(t, 5.4, 5.9) * (1 - ease(t, 7.6, 8.2)); cafe.doors[0].position.z = -1.55 - op; cafe.doors[1].position.z = -.45 + op;
    const country = setting !== 'city'; traffic.forEach((q, i) => { q.o.position.set(q.x, 0, q.z - q.v * t); q.o.rotation.y = q.v > 0 ? PI : 0; q.o.visible = !(country && i % 3 === 0) && !(q.v > 0 && q.o.position.z < 70); });
    crowd.forEach((q, i) => { q.h.root.visible = !country || i > 3; place(q.h, q.x, .16, q.z + q.v * t, q.v > 0 ? 0 : PI); q.h.walk(t * 6 + q.z); });
    train.position.x = -60 + t * 15;
    const conq = t >= CUE.wave; pin.position.set(-14.5, 21.6 + sin(t * 2.4) * .3, 0); pin.rotation.y = t * 1.6; pin.visible = t < CUE.door || t > CUE.photo + 1; pin.scale.setScalar(1.15 * (conq ? 1 + exp(-(t - CUE.wave) * 4) * 1.1 : 1)); pinMat.color.set(conq ? '#8d45f0' : '#f0323c'); pinMat.emissive.copy(pinMat.color);
    wave.uR.value = conq ? 2 + 230 * ((t - CUE.wave) / 2.6) ** 1.5 : -50; const pk = ease(t, CUE.wave + .4, CUE.wave + 2.4); sky.userData.u.uP.value = pk; scene.fog.color.set('#f0977a').lerp(new THREE.Color('#a06ad0'), pk * .75);
    const showing = t > CUE.wave + .15 && photo.image, want = showing ? photo : cafe.waiting; if (cafe.board.material.map !== want) cafe.board.material.map = want; cafe.board.material.color.setScalar(showing ? 1 + 2 * exp(-(t - CUE.wave - .15) * 6) : 1);
  }

  function shoot(t) { // the camera, shot by shot: position, target, lens
    const [x, z] = rideAt(t), sh = (a, f) => sin(t * f) * a + sin(t * f * 2.3 + 1) * a * .5, foot = travel === 'walk', big = travel === 'bus';
    let p, l, f = 45, s = [.5, .5, -.62], r = 34;
    if (t < CUE.close) { const k = ease(t, 0, 2.2); // chase
      if (foot) { p = V(x + mix(2.6, .9, k), 1.9 + sh(.02, 5), z + mix(5.4, 3.7, k)); l = V(x - 1.7, 1.35, z - 3); f = 54; r = 26; }
      else { const b = big ? 1.75 : travel === 'scooter' ? .72 : 1; p = V(x + mix(3.2, .4, k) + sh(.03, 7), mix(4.4, 2.5, k) * (big ? 1.7 : b) + sh(.03, 9), z + mix(11, 6.3, k) * b); l = V(x - (big ? 4.6 : 2.7), 1.35 * (big ? 1.6 : 1), z - 7); f = mix(64, 56, k); r = 44; } }
    else if (t < CUE.arrive) { const k = (t - CUE.close) / 1.7; // faces
      if (foot) { p = V(x + .35, 1.62, z - mix(3.3, 2.5, k)); l = V(x, 1.42, z); f = 40; }
      else if (big) { p = V(x + 4.2, .7 + sh(.02, 9), z - mix(9, 6, k)); l = V(x, 1.9, z); f = 52; }
      else if (travel === 'auto') { p = V(x + mix(2.9, 2.5, k), 1.5 + sh(.012, 8), z - mix(1.3, .6, k)); l = V(x, 1.35, z + .6); f = 42; }
      else if (travel === 'scooter') { p = V(x + mix(1.5, .9, k), 1.6 + sh(.012, 8), z - mix(3.1, 2.4, k)); l = V(x, 1.35, z + .2); f = 40; }
      else { p = V(x + mix(1.5, .7, k), 2.0 + sh(.014, 9), z - mix(4.1, 3.3, k)); l = V(x, 1.16, z + .2); f = 36; } r = 14; }
    else if (t < CUE.door) { const k = ease(t, CUE.arrive - .3, CUE.door); p = V(mix(4.4, 2.4, k), mix(6.5, 1.9, k), mix(-13, -8.6, k)); l = V(-9.6, mix(4.6, 3.5, k), mix(2.6, .8, k)); f = 64; }
    else if (t < CUE.cheers) { const k = (t - CUE.door) / 1.4; p = V(mix(-4.4, -6.6, k), mix(1.2, 1.45, k), mix(-.6, -.95, k)); l = V(-12, 1.55, -1); f = 54; r = 18; }
    else if (t < CUE.photo + 1.15) { const k = ease(t, CUE.cheers, 9.2); p = V(mix(-6.2, -6.95, k), mix(1.45, 1.6, k), mix(-1.9, -.9, k)); l = V(-9.1, mix(1.55, 1.5, k), -1.02); f = 42; r = 12; }
    else { const k = ease(t, CUE.photo + .9, 14.2), q = 1 - (1 - k) ** 2; p = V(mix(1.5, 36, k), mix(9.5, 35, q), mix(9, 30, k)); l = V(-12.5, mix(10.5, 2.5, k), mix(0, -2, k)); f = mix(56, 46, k); r = mix(38, 95, k); const b = t > CUE.wave ? exp(-(t - CUE.wave) * 3.4) * .35 : 0; p.x += sin(t * 61) * b; p.y += sin(t * 47) * b; }
    cam.position.copy(p); cam.lookAt(l); cam.fov = aspect >= 1.6 ? f : min(82, 2 * Math.atan(Math.tan(f * PI / 360) * min(1.75, 1.6 / aspect)) * 180 / PI); cam.aspect = aspect; cam.updateProjectionMatrix();
    aim(s, l, r);
    const o = p.clone().lerp(l, .35), w = (n, m) => ((n % m) + m) % m;
    ps.forEach(([a, b, c, e, v], i) => { PM.position.set(o.x - 20 + w(a + t * .7 - o.x + sin(t + e) * .4, 40), .2 + w(b - t * v * .8, 9), o.z - 20 + w(c - o.z + cos(t * .8 + e) * .4, 40)); PM.rotation.set(e + t * 2 * v, e * 2 + t, t * v); PM.updateMatrix(); pet.setMatrixAt(i, PM.matrix); }); pet.instanceMatrix.needsUpdate = true;
  }
  function aim(s, at, r) {
    const d = V(...s).normalize(); sky.userData.u.sun.value.copy(d); sky.position.copy(cam.position); sun.target.position.copy(at); sun.position.copy(at).addScaledVector(d, 120); const c = sun.shadow.camera;
    if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 10; c.far = 260; c.updateProjectionMatrix(); }
  }
  function render(t) { t = cl(t, 0, DURATION - .001); pose(t); shoot(t); composer.render(); }
  function portrait() { // stands in until there is a real photo
    const old = gl.getSize(new THREE.Vector2()), pr = gl.getPixelRatio(), oa = aspect, pv = pet.visible; size(900, 620, 1); pose(9.05); shoot(9.05); pet.visible = false;
    cam.position.set(-6.95, 1.68, -.98); cam.lookAt(-9.1, 1.47, -1.02); cam.fov = 36; cam.updateProjectionMatrix(); composer.render(); pet.visible = pv; const c = frame(canvas); size(old.x, old.y, pr); aspect = oa; return c;
  }
  setup({});
  return { render, size, portrait, setPhoto, setup };
}
