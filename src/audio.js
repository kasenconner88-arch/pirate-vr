// Impacts and jingles are synthesised. Footsteps, nature and the dash are recordings, cut and mixed by tools/sounds.py; the island music is made by tools/music.py.
// Tables printed by tools/sounds.py: where each sound starts, how many versions there are and how long each is, in seconds.
const FOLEY = {"grass": [0.1, 5, 0.44], "dirt": [2.3, 5, 0.34], "sand": [4.0, 5, 0.44], "snow": [6.2, 5, 0.451], "stone": [8.457, 5, 0.191], "wood": [9.414, 5, 0.351], "carpet": [11.171, 5, 0.247], "metal": [12.405, 5, 0.502], "mud": [14.915, 5, 0.435], "shallow": [17.09, 5, 0.58], "deep": [19.99, 3, 0.78], "plunge": [22.33, 1, 1.78], "wave": [24.11, 4, 3.28], "leaves": [37.23, 3, 1.78], "owl": [42.57, 2, 3.08], "bird": [48.73, 3, 2.68], "gull": [56.77, 3, 1.558], "frog": [61.443, 2, 1.08], "thunder": [63.603, 2, 4.08], "dash": [71.763, 4, 0.57], "brake": [74.043, 3, 0.28]};
const LOOPS = {"sea": [0.15, 16.0], "wind": [16.45, 12.5], "crickets": [29.25, 12.5], "rain": [42.05, 12.5]};
let ac, out, band, noiseBuf, foley, hum, voices = 0; const level = { music: .38, sounds: .75 };
/** 0 to 1 each, from the settings page. */
export function setVolume(music, sounds) { level.music = music; level.sounds = sounds; if (ac) { band.gain.setTargetAtTime(music, ac.currentTime, .05); out.gain.setTargetAtTime(sounds, ac.currentTime, .05); } }
export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); const comp = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = .75; out.connect(comp).connect(ac.destination); band = ac.createGain(); band.gain.value = level.music; band.connect(comp); out.gain.value = level.sounds;
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    ocean(); foley = null; load('foley').then(b => { foley = b; }).catch(e => console.warn('Sounds could not be loaded', e));
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  if (playing) music.play(); // a returning player reaches the island before the browser allows sound
}
const load = (n) => fetch(new URL(`../assets/${n}.mp3`, import.meta.url)).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b));
const ready = () => ac && ac.state === 'running';
function env(t, a, peak, d) { const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.connect(out); return g; }
function tone(type, f0, f1, t, a, peak, d, cut) {
  const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + a + d * .7);
  const g = env(t, a, peak, d); if (cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(cut * .3, t); f.frequency.linearRampToValueAtTime(cut, t + a * 1.5); f.frequency.linearRampToValueAtTime(cut * .3, t + a + d); o.connect(f).connect(g); } else o.connect(g);
  o.start(t); o.stop(t + a + d + .05);
}
function noise(t, a, peak, d, type, f0, f1, q = 1) {
  const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d);
  s.connect(f).connect(env(t, a, peak, d)); s.start(t, Math.random() * 2); s.stop(t + a + d + .05);
}
function ocean() {
  const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
  const g = hum = ac.createGain(); g.gain.value = .07; const l = ac.createOscillator(); l.frequency.value = .11; const lg = ac.createGain(); lg.gain.value = .035; l.connect(lg).connect(g.gain); s.connect(f).connect(g).connect(out); s.start(); l.start();
}
const prev = {}, ear = { x: 0, y: 0, z: 0 };
const pan = (at, model, ref, roll) => { const p = ac.createPanner(); p.panningModel = model; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; place(p, at); return p; };
const place = (p, at) => { if (p.positionX) { p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z; } else p.setPosition(at.x, at.y, at.z); };
/** Plays one version of a recorded sound, never the same one twice in a row. at: a place in the world, for sounds that are not your own. far: beyond this many metres it is not played. */
function play(name, { at, gain = 1, rate = 1, delay = 0, far = 30, ref = 1.6, bus = out } = {}) {
  if (!ready() || !foley || voices > 26 || at && Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z) > far) return null; const [p, n, len] = FOLEY[name]; let i = Math.floor(Math.random() * n); if (i === prev[name]) i = (i + 1) % n; prev[name] = i;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = foley; s.playbackRate.value = rate * (.95 + Math.random() * .1); g.gain.value = gain * (.86 + Math.random() * .28); s.connect(g); (at ? g.connect(pan(at, 'HRTF', ref, 1.1)) : g).connect(bus); s.start(ac.currentTime + delay, p + i * len, len - .02); voices++; s.onended = () => { voices--; g.disconnect(); }; return { s, g };
}
const LOUD = { grass: .8, dirt: .85, sand: .85, snow: .9, stone: .62, wood: .72, carpet: .7, metal: .5, mud: .8, shallow: .75, deep: .85 }, HARD = new Set(['stone', 'wood', 'metal']); let dashing;
export const sfx = {
  hover(f) { if (!ready()) return; const t = ac.currentTime; tone('sine', f === 'marines' ? 880 : 660, f === 'marines' ? 990 : 740, t, .005, .09, .12); noise(t, .01, .03, .18, 'bandpass', 900, 2600, 1.5); },
  press() { if (!ready()) return; const t = ac.currentTime; tone('triangle', 260, 120, t, .003, .3, .1); noise(t, .002, .12, .05, 'highpass', 2500, 1800); },
  // cannon boom, blade ring, then a brass fanfare: minor and low for pirates, major and bright for marines
  select(f) {
    if (!ready()) return; const t = ac.currentTime + .03;
    tone('sine', 130, 34, t, .004, .95, 1.1); noise(t, .004, .7, .8, 'lowpass', 1800, 90); noise(t + .02, .3, .12, 1.6, 'bandpass', 500, 4200, .8);
    [2093, 3136, 4699].forEach((h, i) => tone('sine', h, h * .998, t + .02, .003, .07 / (i + 1), 1.4));
    const roots = f === 'marines' ? [[0, [261.6, 329.6, 392]], [.18, [293.7, 392, 493.9]], [.4, [261.6, 392, 523.3, 659.3]]] : [[0, [146.8, 220, 293.7]], [.2, [174.6, 261.6, 349.2]], [.44, [146.8, 220, 293.7, 349.2, 440]]];
    roots.forEach(([dt, ch], i) => ch.forEach(n => { const last = i === 2; for (const k of [.997, 1.003]) tone('sawtooth', n * k, n * k, t + .12 + dt, .04, .055, last ? 1.7 : .2, f === 'marines' ? 2600 : 1800); }));
  },
  swing(k = 1) { if (!ready()) return; noise(ac.currentTime, .03, .16 * k, .16, 'bandpass', 900, 3200, 1.2); },
  hit() { if (!ready()) return; const t = ac.currentTime; noise(t, .002, .34, .09, 'highpass', 3200, 1500); tone('triangle', 210, 70, t, .003, .4, .12); [1870, 2790].forEach(h => tone('sine', h, h * .99, t, .002, .05, .3)); },
  punch() { if (!ready()) return; const t = ac.currentTime; tone('sine', 170, 55, t, .003, .55, .12); noise(t, .002, .3, .06, 'lowpass', 2600, 500); },
  cast(shape, fire) { if (!ready()) return; const t = ac.currentTime; noise(t, .04, .3, shape === 'slam' ? .7 : .35, 'bandpass', fire ? 500 : 900, fire ? 2600 : 3800, .7); if (shape === 'slam') tone('sine', 120, 32, t + .15, .004, .8, .5); if (fire) noise(t, .08, .2, .6, 'lowpass', 1600, 200); else tone('triangle', 330, 660, t, .01, .14, .2); },
  boom(k = 1) { if (!ready()) return; const t = ac.currentTime; tone('sine', 120, 30, t, .004, .8 * k, .55); noise(t, .004, .55 * k, .5, 'lowpass', 1900, 110); },
  /** A dash cuts off the one before it, so fast dashes never pile up. */
  dash(at) { if (!at && dashing && ready()) dashing.g.gain.setTargetAtTime(0, ac.currentTime, .018); const v = play('dash', { at, gain: at ? .9 : .8, far: 45, ref: 3 }); if (!at) dashing = v; },
  brake(at) { play('brake', { at, gain: .6, far: 30, ref: 3 }); },
  no() { if (!ready()) return; tone('triangle', 180, 130, ac.currentTime, .004, .16, .12); },
  coin() { if (!ready()) return; const t = ac.currentTime; [1318, 1976].forEach((h, i) => tone('triangle', h, h, t + i * .07, .003, .13, .2)); },
  level() { if (!ready()) return; const t = ac.currentTime; [523.3, 659.3, 784, 1046.5].forEach((h, i) => tone('triangle', h, h, t + i * .09, .006, .22, .5)); },
  hurt() { if (!ready()) return; const t = ac.currentTime; tone('sine', 150, 48, t, .003, .6, .2); noise(t, .003, .3, .13, 'lowpass', 1500, 260); },
  defeat() { if (!ready()) return; const t = ac.currentTime; this.hit(); tone('sine', 110, 42, t + .3, .004, .5, .22); noise(t + .3, .004, .22, .2, 'lowpass', 900, 160); [523.3, 659.3, 784].forEach((h, i) => tone('triangle', h, h, t + .42 + i * .07, .005, .1, .3)); },
  /** One foot touching down. surface: see surfaceAt in island.js, k: 0 strolling to 1 running, at: only for somebody else's foot. */
  step(surface, k = 0, at) { const g = LOUD[surface] * (.3 + k * .42), r = .97 + k * .08; play(surface, { at, gain: g, rate: r, far: 16 }); if (k < .5 && HARD.has(surface)) play(surface, { at, gain: g * .32, rate: r * 1.18, delay: .085, far: 9 }); /* heel, then toe */ },
  jump(surface, at) { play(surface, { at, gain: LOUD[surface] * .5, rate: 1.16 }); if (!at && ready()) noise(ac.currentTime, .03, .035, .16, 'bandpass', 420, 1100); },
  land(surface, v = 4, at) { const k = Math.min(1, v / 8), g = LOUD[surface] * (.55 + k * .45); play(surface, { at, gain: g, rate: .84 }); play(surface, { at, gain: g * .7, rate: .92, delay: .035 }); if (!at && ready()) tone('sine', 95, 42, ac.currentTime, .004, .12 + k * .2, .12); },
  plunge(k, at) { play('plunge', { at, gain: .3 + k * .6, rate: 1.15 - k * .25 }); },
  thunder(at, dist, delay) { play('thunder', { gain: 1.1 - dist * .6, rate: 1 - dist * .2, delay }); },
  whoosh() { if (!ready()) return; noise(ac.currentTime, .5, .2, .9, 'bandpass', 250, 1500, .8); },
};
// ---- the sound of the island around you ----
/** scene: { shore, trees } lists of [x, z] and gull(i), the place of a bird. */
export const ambience = {
  async start(scene) {
    this.scene = scene; this.wait = { wave: 1, leaves: 5, night: 9, gull: 6 }; this.tick = 0; if (!ac || this.bus || this.loading) return; this.loading = true;
    try { this.buf ||= await load('ambience'); } catch (e) { this.scene = null; console.warn('Ambience could not be loaded', e); return; } finally { this.loading = false; } if (!this.scene || this.bus) return;
    this.bus = ac.createGain(); this.bus.gain.value = 0; this.wall = ac.createBiquadFilter(); this.wall.type = 'lowpass'; this.wall.frequency.value = 18000; this.bus.connect(this.wall).connect(out); this.L = {}; hum.gain.cancelScheduledValues(ac.currentTime); hum.disconnect();
    for (const [k, [p, len]] of Object.entries(LOOPS)) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = this.buf; s.loop = true; s.loopStart = p; s.loopEnd = p + len; g.gain.value = 0; s.connect(g); const n = k === 'sea' ? pan({ x: 0, y: 0, z: 50 }, 'equalpower', 7, 1.25) : null; (n ? g.connect(n) : g).connect(this.bus); s.start(0, p + Math.random() * len); this.L[k] = { s, g, n }; }
  },
  stop() { this.scene = null; if (!this.bus) return; Object.values(this.L).forEach(l => l.s.stop()); this.bus.disconnect(); this.bus = null; hum.connect(out); },
  /** Every frame: where your ears are and what is around them. */
  update(dt, eye, dir, { indoors, storm, gust, sea }) {
    if (!ac) return; Object.assign(ear, { x: eye.x, y: eye.y, z: eye.z }); const a = ac.listener; if (a.positionX) { a.positionX.value = eye.x; a.positionY.value = eye.y; a.positionZ.value = eye.z; a.forwardX.value = dir.x; a.forwardY.value = dir.y; a.forwardZ.value = dir.z; } else { a.setPosition(eye.x, eye.y, eye.z); a.setOrientation(dir.x, dir.y, dir.z, 0, 1, 0); }
    if (!this.scene || !ready()) return; if (!this.bus) { this.start(this.scene); return; } if ((this.tick -= dt) > 0) return; this.tick = .1; const t = ac.currentTime, set = (p, v, k = .4) => p.setTargetAtTime(v, t, k), near = (L) => { let b = L[0], q = 1e9; for (const e of L) { const d = (e[0] - eye.x) ** 2 + (e[1] - eye.z) ** 2; if (d < q) { q = d; b = e; } } return [b, Math.sqrt(q)]; }, [w, wd] = near(this.scene.shore), [tr, td] = near(this.scene.trees), leafy = 1 / (1 + (td / 7) ** 2);
    set(this.bus.gain, indoors ? .5 : 1, .25); set(this.wall.frequency, indoors ? 900 : 18000, .2); // walls keep the high notes out
    const s = this.L.sea.n; this.w ||= [w[0], w[1]]; this.w[0] += (w[0] - this.w[0]) * .12; this.w[1] += (w[1] - this.w[1]) * .12; place(s, { x: this.w[0], y: sea, z: this.w[1] }); set(this.L.sea.g.gain, 1.15); set(this.L.wind.g.gain, (.05 + .32 * leafy) * gust); set(this.L.crickets.g.gain, .3 * (1 - storm) * Math.min(1, wd / 22)); set(this.L.rain.g.gain, storm * .8, .8);
    const due = (k, a, b) => { if ((this.wait[k] -= .1) > 0) return false; this.wait[k] = a + Math.random() * (b - a); return true; }, j = (r) => (Math.random() - .5) * r, bus = this.bus;
    if (wd < 40 && due('wave', 1.6, 4)) play('wave', { at: { x: w[0] + j(16), y: sea, z: w[1] + j(16) }, gain: 1.1, rate: .85 + Math.random() * .25, far: 48, ref: 5, bus });
    if (td < 16 && due('leaves', 5 / gust, 13 / gust)) play('leaves', { at: { x: tr[0] + j(3), y: eye.y + 3, z: tr[1] + j(3) }, gain: .8, ref: 3, bus });
    if (storm < .3 && due('night', 9, 24)) { const k = Math.random(), T = this.scene.trees, o = T[Math.floor(Math.random() * T.length)], name = wd < 26 && k < .35 ? 'frog' : k < .7 ? 'owl' : 'bird'; play(name, name === 'frog' ? { at: { x: w[0] + j(6), y: sea + .3, z: w[1] + j(6) }, gain: .7, far: 40, ref: 4, bus } : { at: { x: o[0], y: eye.y + 4, z: o[1] }, gain: name === 'owl' ? .9 : .5, far: 70, ref: 8, bus }); }
    if (storm < .3 && eye.z > 40 && due('gull', 6, 18)) play('gull', { at: this.scene.gull(Math.floor(Math.random() * 6)), gain: .9, far: 90, ref: 9, bus });
  },
};
// ---- music ----
const LOOP = 116.10068027210885, PAD = .25; let song, playing = false, node; // LOOP is printed by tools/music.py; the file carries PAD spare seconds at both ends
export const music = {
  async play() {
    playing = true; if (!ac || node) return;
    try { song ||= fetch(new URL('../assets/rookie-island.mp3', import.meta.url)).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b)); const buf = await song; if (!playing || node) return;
      const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + LOOP; g.gain.setValueAtTime(.0001, ac.currentTime); g.gain.exponentialRampToValueAtTime(1, ac.currentTime + 3); s.connect(g).connect(band); s.start(0, PAD); node = { s, g };
    } catch (e) { song = null; console.warn('Music could not be loaded', e); }
  },
  stop() { playing = false; if (!node) return; const { s, g } = node; node = null; g.gain.cancelScheduledValues(ac.currentTime); g.gain.setTargetAtTime(0, ac.currentTime, .4); s.stop(ac.currentTime + 2); },
  get on() { return !!node; }, wanted: () => playing,
};
