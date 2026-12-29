// All sound is synthesised, so there are no audio files to load.
let ac, out, noiseBuf;
export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); const comp = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = .75; out.connect(comp).connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    ocean();
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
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
  whoosh() { if (!ready()) return; noise(ac.currentTime, .5, .2, .9, 'bandpass', 250, 1500, .8); },
};
