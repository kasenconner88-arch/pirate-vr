// Only the menus are synthesised. Everything you hear in the world is made of recordings, cut and mixed by tools/sounds.py; the island music is made by tools/music.py.
// Tables printed by tools/sounds.py: where each sound starts, how many versions there are and how long each is, in seconds.
export const FOLEY = {"grass": [0.1, 5, 0.44], "dirt": [2.3, 5, 0.34], "sand": [4.0, 5, 0.44], "snow": [6.2, 5, 0.451], "stone": [8.457, 5, 0.191], "wood": [9.414, 5, 0.351], "carpet": [11.171, 5, 0.247], "metal": [12.405, 5, 0.502], "mud": [14.915, 5, 0.435], "shallow": [17.09, 5, 0.58], "deep": [19.99, 3, 0.78], "plunge": [22.33, 1, 1.78], "wave": [24.11, 4, 3.28], "leaves": [37.23, 3, 1.78], "owl": [42.57, 2, 3.08], "bird": [48.73, 3, 2.68], "gull": [56.77, 3, 1.558], "frog": [61.443, 2, 1.08], "thunder": [63.603, 2, 4.08], "dash": [71.763, 4, 0.57], "brake": [74.043, 3, 0.28], "swing": [74.883, 5, 0.34], "swingbig": [76.583, 3, 0.5], "punch": [78.083, 5, 0.38], "punchbig": [79.983, 4, 0.68], "steel": [82.703, 4, 0.44], "steelbig": [84.463, 3, 0.68], "hurt": [86.503, 4, 0.42], "down": [88.183, 3, 0.88], "spark": [90.823, 2, 0.67], "cinder": [92.163, 5, 0.5], "sear": [94.663, 4, 0.58], "fizzle": [96.983, 1, 1.073], "ignite": [98.056, 2, 0.93], "slamfire": [99.916, 3, 0.78], "swelter": [102.256, 3, 0.83], "meteor": [104.746, 3, 0.88], "embers": [107.386, 2, 1.466], "crackle": [110.317, 2, 2.067], "inhale": [114.451, 1, 0.44], "firewall": [114.891, 1, 1.78], "kindle": [116.671, 1, 0.58], "comet": [117.251, 2, 1.18], "cometblast": [119.611, 2, 2.28], "launch": [124.171, 2, 0.969], "warhead": [126.11, 3, 1.78], "flare": [131.45, 1, 1.28], "whistle": [132.73, 3, 0.571], "bomb": [134.443, 3, 1.48], "liftoff": [138.883, 1, 1.7], "crater": [140.583, 1, 2.88], "thruster": [143.463, 1, 0.95], "cutout": [144.413, 1, 0.68], "whirl": [145.093, 4, 0.483], "release": [147.025, 1, 0.73], "razor": [147.755, 3, 0.408], "slice": [148.98, 4, 0.42], "rip": [150.66, 3, 0.48], "rotor": [152.1, 1, 1.348], "winddown": [153.448, 1, 1.08], "cyclone": [154.528, 1, 1.518], "buffet": [156.046, 4, 0.38], "burstair": [157.566, 1, 0.93], "draw": [158.496, 1, 0.48], "slash": [158.976, 4, 0.38], "guillotine": [160.496, 1, 1.367], "heave": [161.863, 1, 1.13], "quake": [162.993, 1, 2.28], "chest": [165.273, 1, 2.717], "poof": [167.99, 1, 0.78], "coin": [168.77, 2, 0.58], "levelup": [169.93, 1, 2.28], "reward": [172.21, 1, 1.28], "fallen": [173.49, 1, 0.83], "dissolve": [174.32, 1, 2.584], "slap": [176.903, 4, 0.78], "spray": [180.023, 3, 1.38], "eat": [184.28, 1, 2.33]};
const LOOPS = {"sea": [0.15, 16.0], "wind": [16.45, 12.5], "crickets": [29.25, 12.5], "rain": [42.05, 12.5], "motor": [54.85, 8.0], "rush": [63.15, 5.5], "jet": [68.95, 3.0], "rotors": [72.25, 8.0]};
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
  if (!ready() || !foley || voices > 30 || at && Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z) > far) return null; const [p, n, len] = FOLEY[name]; let i = Math.floor(Math.random() * n); if (i === prev[name]) i = (i + 1) % n; prev[name] = i;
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
  /** k above 1: the last, heavy blow of a combo. at: only for somebody else's. */
  swing(k = 1, at) { play(k > 1 ? 'swingbig' : 'swing', { at, gain: .5 + .55 * Math.min(1.3, k), far: 24, ref: 3 }); },
  hit(k, at) { play(k > .5 ? 'steelbig' : 'steel', { at, gain: 1.15, far: 40, ref: 5 }); },
  punch(k, at) { play(k > .5 ? 'punchbig' : 'punch', { at, gain: 1.2, far: 40, ref: 5 }); },
  /** A sound of an ability or moment from skills.js. Your own are close and full, the others' come from where they happen. */
  skill(name, at) { play(name, { at: at && Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z) > 2.2 ? at : null, gain: 1, far: 90, ref: 6 }); },
  chest(at) { play('chest', { at, gain: 1.1, far: 40, ref: 4 }); }, poof(at) { play('poof', { at, far: 30, ref: 4 }); }, reward() { play('reward'); }, eat() { play('eat', { gain: 1.2 }); },
  slap(k, at) { play('slap', { at, gain: .35 + .75 * k, rate: 1.1 - .2 * k, far: 50, ref: 4 }); }, spray(k, at) { play('spray', { at, gain: .3 + .8 * k, far: 50, ref: 4 }); },
  /** A dash cuts off the one before it, so fast dashes never pile up. */
  dash(at) { if (!at && dashing && ready()) dashing.g.gain.setTargetAtTime(0, ac.currentTime, .018); const v = play('dash', { at, gain: at ? .9 : .8, far: 45, ref: 3 }); if (!at) dashing = v; },
  brake(at) { play('brake', { at, gain: .6, far: 30, ref: 3 }); },
  no() { if (!ready()) return; tone('triangle', 180, 130, ac.currentTime, .004, .16, .12); },
  coin() { play('coin', { gain: .9 }); },
  hurt() { play('hurt', { gain: 1.1 }); },
  defeat(at) { play('down', { at, gain: 1.1, far: 40, ref: 5 }); },
  /** One foot touching down. surface: see surfaceAt in island.js, k: 0 strolling to 1 running, at: only for somebody else's foot. */
  step(surface, k = 0, at) { const g = LOUD[surface] * (.3 + k * .42), r = .97 + k * .08; play(surface, { at, gain: g, rate: r, far: 16 }); if (k < .5 && HARD.has(surface)) play(surface, { at, gain: g * .32, rate: r * 1.18, delay: .085, far: 9 }); /* heel, then toe */ },
  jump(surface, at) { play(surface, { at, gain: LOUD[surface] * .5, rate: 1.16 }); if (!at && ready()) noise(ac.currentTime, .03, .035, .16, 'bandpass', 420, 1100); },
  land(surface, v = 4, at) { const k = Math.min(1, v / 8), g = LOUD[surface] * (.55 + k * .45); play(surface, { at, gain: g, rate: .84 }); play(surface, { at, gain: g * .7, rate: .92, delay: .035 }); if (!at && ready()) tone('sine', 95, 42, ac.currentTime, .004, .12 + k * .2, .12); },
  plunge(k, at) { play('plunge', { at, gain: .3 + k * .6, rate: 1.15 - k * .25 }); },
  thunder(at, dist, delay) { play('thunder', { gain: 1.1 - dist * .6, rate: 1 - dist * .2, delay }); },
  whoosh() { if (!ready()) return; noise(ac.currentTime, .5, .2, .9, 'bandpass', 250, 1500, .8); },
};
// ---- the sound of the island around you ----
/** scene: { shore, trees } lists of [x, z], gull(i), the place of a bird, and wild: a jungle that is never quiet for long. */
export const ambience = {
  async start(scene) {
    this.scene = scene; this.wait = { wave: 1, leaves: 5, night: 9, gull: 6 }; this.tick = 0; if (!ac || this.bus || this.loading) return; this.loading = true;
    try { this.buf ||= await load('ambience'); } catch (e) { this.scene = null; console.warn('Ambience could not be loaded', e); return; } finally { this.loading = false; } if (!this.scene || this.bus) return;
    this.bus = ac.createGain(); this.bus.gain.value = 0; this.wall = ac.createBiquadFilter(); this.wall.type = 'lowpass'; this.wall.frequency.value = 18000; this.bus.connect(this.wall).connect(out); this.L = {}; hum.gain.cancelScheduledValues(ac.currentTime); hum.disconnect();
    for (const [k, [p, len]] of Object.entries(LOOPS)) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = this.buf; s.loop = true; s.loopStart = p; s.loopEnd = p + len; g.gain.value = 0; s.connect(g); const n = k === 'sea' ? pan({ x: 0, y: 0, z: 50 }, 'equalpower', 7, 1.25) : null; (n ? g.connect(n) : g).connect(this.bus); s.start(0, p + Math.random() * len); this.L[k] = { s, g, n }; }
  },
  stop() { this.scene = null; if (!this.bus) return; Object.values(this.L).forEach(l => l.s.stop()); this.bus.disconnect(); this.bus = null; hum.connect(out); },
  /** Every frame: where your ears are and what is around them. */
  update(dt, eye, dir, { indoors, storm, gust, sea, drive = {} }) {
    if (!ac) return; Object.assign(ear, { x: eye.x, y: eye.y, z: eye.z }); const a = ac.listener; if (a.positionX) { a.positionX.value = eye.x; a.positionY.value = eye.y; a.positionZ.value = eye.z; a.forwardX.value = dir.x; a.forwardY.value = dir.y; a.forwardZ.value = dir.z; } else { a.setPosition(eye.x, eye.y, eye.z); a.setOrientation(dir.x, dir.y, dir.z, 0, 1, 0); }
    if (!this.scene || !ready()) return; if (!this.bus) { this.start(this.scene); return; } if ((this.tick -= dt) > 0) return; this.tick = .1; const t = ac.currentTime, set = (p, v, k = .4) => p.setTargetAtTime(v, t, k), near = (L) => { let b = L[0], q = 1e9; for (const e of L) { const d = (e[0] - eye.x) ** 2 + (e[1] - eye.z) ** 2; if (d < q) { q = d; b = e; } } return [b, Math.sqrt(q)]; }, [w, wd] = near(this.scene.shore), [tr, td] = near(this.scene.trees), leafy = 1 / (1 + (td / 7) ** 2);
    set(this.bus.gain, indoors ? .5 : 1, .25); set(this.wall.frequency, indoors ? 900 : 18000, .2); // walls keep the high notes out
    for (const k of ['motor', 'rush', 'jet', 'rotors']) { const { s, g } = this.L[k], v = drive[k] || 0; set(g.gain, v * 1.2, .12); s.playbackRate.setTargetAtTime(k === 'motor' ? .7 + .75 * v : .9 + .25 * v, t, .25); } // a boat's motor and wash, and what carries you through the air
    const s = this.L.sea.n; this.w ||= [w[0], w[1]]; this.w[0] += (w[0] - this.w[0]) * .12; this.w[1] += (w[1] - this.w[1]) * .12; place(s, { x: this.w[0], y: sea, z: this.w[1] }); set(this.L.sea.g.gain, 1.15); set(this.L.wind.g.gain, (.05 + .32 * leafy) * gust); set(this.L.crickets.g.gain, .3 * (1 - storm) * Math.min(1, wd / 22)); set(this.L.rain.g.gain, storm * .8, .8);
    const due = (k, a, b) => { if ((this.wait[k] -= .1) > 0) return false; this.wait[k] = a + Math.random() * (b - a); return true; }, j = (r) => (Math.random() - .5) * r, bus = this.bus;
    if (wd < 40 && due('wave', 1.6, 4)) play('wave', { at: { x: w[0] + j(16), y: sea, z: w[1] + j(16) }, gain: 1.1, rate: .85 + Math.random() * .25, far: 48, ref: 5, bus });
    if (td < 16 && due('leaves', 5 / gust, 13 / gust)) play('leaves', { at: { x: tr[0] + j(3), y: eye.y + 3, z: tr[1] + j(3) }, gain: .8, ref: 3, bus });
    if (storm < .3 && due('night', ...(this.scene.wild ? [2.5, 8] : [9, 24]))) { const k = Math.random(), T = this.scene.trees, o = T[Math.floor(Math.random() * T.length)], name = wd < 26 && k < .35 ? 'frog' : k < (this.scene.wild ? .5 : .7) ? 'owl' : 'bird'; play(name, name === 'frog' ? { at: { x: w[0] + j(6), y: sea + .3, z: w[1] + j(6) }, gain: .7, far: 40, ref: 4, bus } : { at: { x: o[0], y: eye.y + 4, z: o[1] }, gain: name === 'owl' ? .9 : .5, far: 70, ref: 8, bus }); }
    if (storm < .3 && eye.z > 40 && due('gull', 6, 18)) play('gull', { at: this.scene.gull(Math.floor(Math.random() * 6)), gain: .9, far: 90, ref: 9, bus });
  },
};
// ---- music: one piece for every island ----
const PAD = .25; let playing = false, node, wish = 'rookie-island'; const songs = {}, spot = {}; // the files carry PAD spare seconds at both ends; spot remembers where each piece was left, so coming back never starts it over
const SONGS = { 'rookie-island': 116.10068027210885, 'the-port': 127.79222222222222, 'jungle-island': 132.52526077097505 }; // seconds per round, printed by tools/music.py and tools/islands.py
export const music = {
  async play(name = wish) {
    playing = true; wish = name; if (!ac || node?.name === name) return; const L = SONGS[name], old = node;
    try { songs[name] ||= load(name); const buf = await songs[name]; if (!playing || wish !== name || node !== old) return; if (old) this.fade(2.5);
      const s = ac.createBufferSource(), g = ac.createGain(), from = spot[name] || 0, t = ac.currentTime; s.buffer = buf; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + L; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(1, t + 4); s.connect(g).connect(band); s.start(0, PAD + from); node = { s, g, name, since: t - from };
    } catch (e) { delete songs[name]; console.warn('Music could not be loaded', e); }
  },
  fade(k) { const { s, g, name, since } = node, t = ac.currentTime; spot[name] = (t - since) % SONGS[name]; node = null; delete songs[name]; /* a decoded piece takes 40 MB: keep only the one that plays */ g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, k / 3); s.stop(t + k * 2); },
  stop() { playing = false; if (node) this.fade(1); },
  get on() { return !!node; }, wanted: () => playing,
};
