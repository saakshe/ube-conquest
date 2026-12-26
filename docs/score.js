// The soundtrack: an original synth track and sound effects, rendered once into one buffer.
export async function makeScore(duration, cue, engine = true) {
  const sr = 44100, C = new OfflineAudioContext(2, sr * duration, sr);
  const out = C.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.connect(C.destination);
  const music = C.createGain(); music.gain.value = .8; music.connect(out);
  const noise = C.createBuffer(1, sr * 2, sr), nd = noise.getChannelData(0); let s = 1;
  for (let i = 0; i < nd.length; i++) { s = (s * 16807) % 2147483647; nd[i] = s / 1073741823 - 1; }
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const env = (t, a, d, v, to) => { const g = C.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.connect(to); return g; };
  const tone = (type, f, t, a, d, v, to = music, cut) => {
    const o = C.createOscillator(); o.type = type; o.frequency.value = f; let e = env(t, a, d, v, to);
    if (cut) { const l = C.createBiquadFilter(); l.frequency.setValueAtTime(cut, t); l.frequency.exponentialRampToValueAtTime(cut * .3, t + a + d); l.connect(e); e = l; }
    o.connect(e); o.start(t); o.stop(t + a + d + .05); return o;
  };
  const hiss = (t, a, d, v, type, f, to = music, f2) => { const n = C.createBufferSource(); n.buffer = noise; n.loop = true; const l = C.createBiquadFilter(); l.type = type; l.frequency.setValueAtTime(f, t); if (f2) l.frequency.exponentialRampToValueAtTime(f2, t + a + d); n.connect(l); l.connect(env(t, a, d, v, to)); n.start(t); n.stop(t + a + d + .05); };
  const beat = 60 / 132, bar = beat * 4, prog = [[45, 57, 60, 64], [41, 53, 57, 60], [48, 55, 60, 64], [43, 55, 59, 62]], tune = [76, 0, 74, 72, 0, 69, 72, 74, 76, 0, 79, 76, 0, 74, 72, 0];
  for (let b = 0, t = 0; t < duration - 1; b++, t += bar) {
    const ch = prog[b % 4], quiet = false;
    for (const m of ch.slice(1)) for (const d of [-4, 4]) { const o = tone('sawtooth', hz(m), t, .25, bar * 1.05, .035, music, 1500); o.detune.value = d; }
    for (let i = 0; i < 16; i++) { const q = t + i * beat / 4, full = q < cue.photo - .05 || q > cue.wave; if (q > duration - 1.1) break;
      if (full && i % 4 === 0) { const o = tone('sine', 130, q, .004, .28, .75); o.frequency.exponentialRampToValueAtTime(42, q + .12); }
      if (full && i % 8 === 4) { hiss(q, .002, .17, .3, 'highpass', 1500); tone('triangle', 190, q, .002, .1, .22); }
      if (full && i % 2 === 0) hiss(q, .002, i % 4 === 2 ? .09 : .03, .09, 'highpass', 8000);
      if (full && i % 2 === 0) tone('sawtooth', hz(ch[0] - 12 + (i % 4 === 2 ? 12 : 0)), q, .008, .22, .2, music, 700);
      if (full && tune[i]) tone('square', hz(tune[i] - (b % 4 === 1 ? 0 : b % 4 === 3 ? 2 : 0)), q, .01, .3, .05, music, 2600);
    }
  }
  if (engine) { // until parked
    const eng = C.createGain(), lp = C.createBiquadFilter(); lp.frequency.value = 300; eng.gain.setValueAtTime(.14, 0); eng.gain.setValueAtTime(.14, cue.parked - 1); eng.gain.linearRampToValueAtTime(.0001, cue.parked + .2); lp.connect(eng); eng.connect(out);
    for (const f of [62, 93, 125]) { const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, 0); o.frequency.linearRampToValueAtTime(f * 1.4, cue.arrive); o.frequency.linearRampToValueAtTime(f * .55, cue.parked); o.connect(lp); o.start(0); o.stop(cue.parked + .4); }
    hiss(cue.parked - .75, .05, .6, .1, 'bandpass', 2600, out, 1500); // tyres
  }
  tone('sine', 1318, cue.door, .005, .9, .16, out); tone('sine', 1046, cue.door + .22, .005, 1.1, .16, out); // shop bell
  tone('triangle', 2350, cue.clink, .001, .35, .18, out); tone('sine', 3500, cue.clink, .001, .25, .1, out);
  hiss(cue.photo, .001, .05, .8, 'highpass', 2500, out); hiss(cue.photo + .09, .001, .07, .6, 'highpass', 1800, out); // shutter
  hiss(cue.wave - 1, .95, .08, .4, 'bandpass', 400, out, 5000); // riser
  { const o = tone('sine', 95, cue.wave, .005, 2.2, .95, out); o.frequency.exponentialRampToValueAtTime(28, cue.wave + 1.4); hiss(cue.wave, .003, 1.6, .5, 'lowpass', 2600, out, 120); }
  for (const m of [57, 64, 69, 73, 76]) for (const d of [-7, 6]) { const o = tone('sawtooth', hz(m), cue.title, .02, 2.2, .07, out, 3800); o.detune.value = d; }
  const mix = await C.startRendering(); let peak = 0; // keep the loudest moment just under the limit
  for (const c of [0, 1]) for (const v of mix.getChannelData(c)) peak = Math.max(peak, Math.abs(v));
  if (peak > .95) for (const c of [0, 1]) { const d = mix.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= .95 / peak; }
  return mix;
}
