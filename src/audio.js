// Sound effects are synthesised; the island music is a recording (made by tools/music.py).
let ac, out, band, noiseBuf; const level = { music: .38, sounds: .75 };
/** 0 to 1 each, from the settings page. */
export function setVolume(music, sounds) { level.music = music; level.sounds = sounds; if (ac) { band.gain.setTargetAtTime(music, ac.currentTime, .05); out.gain.setTargetAtTime(sounds, ac.currentTime, .05); } }
export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); const comp = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = .75; out.connect(comp).connect(ac.destination); band = ac.createGain(); band.gain.value = level.music; band.connect(comp); out.gain.value = level.sounds;
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    ocean();
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  if (playing) music.play(); // a returning player reaches the island before the browser allows sound
}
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
  const g = ac.createGain(); g.gain.value = .07; const l = ac.createOscillator(); l.frequency.value = .11; const lg = ac.createGain(); lg.gain.value = .035; l.connect(lg).connect(g.gain); s.connect(f).connect(g).connect(out); s.start(); l.start();
}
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
  dash() { if (!ready()) return; noise(ac.currentTime, .05, .26, .28, 'bandpass', 700, 3600, .9); },
  no() { if (!ready()) return; tone('triangle', 180, 130, ac.currentTime, .004, .16, .12); },
  coin() { if (!ready()) return; const t = ac.currentTime; [1318, 1976].forEach((h, i) => tone('triangle', h, h, t + i * .07, .003, .13, .2)); },
  level() { if (!ready()) return; const t = ac.currentTime; [523.3, 659.3, 784, 1046.5].forEach((h, i) => tone('triangle', h, h, t + i * .09, .006, .22, .5)); },
  hurt() { if (!ready()) return; const t = ac.currentTime; tone('sine', 150, 48, t, .003, .6, .2); noise(t, .003, .3, .13, 'lowpass', 1500, 260); },
  defeat() { if (!ready()) return; const t = ac.currentTime; this.hit(); tone('sine', 110, 42, t + .3, .004, .5, .22); noise(t + .3, .004, .22, .2, 'lowpass', 900, 160); [523.3, 659.3, 784].forEach((h, i) => tone('triangle', h, h, t + .42 + i * .07, .005, .1, .3)); },
  step(run) { if (!ready()) return; noise(ac.currentTime, .004, run ? .075 : .045, .07, 'lowpass', 900, 240); },
  jump() { if (!ready()) return; noise(ac.currentTime, .02, .07, .16, 'bandpass', 500, 1400); },
  land() { if (!ready()) return; tone('sine', 120, 55, ac.currentTime, .004, .28, .14); noise(ac.currentTime, .004, .12, .1, 'lowpass', 1100, 260); },
  whoosh() { if (!ready()) return; noise(ac.currentTime, .5, .2, .9, 'bandpass', 250, 1500, .8); },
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
