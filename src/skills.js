import * as THREE from 'three';
import { SEA, surfaceAt } from './island.js';
// How every ability looks, moves and sounds. What it does to enemies stands in data.js and melee.js.
//
// THE STANDARD. Every ability in data.js, old or new, needs its own entry here (node tools/test.mjs "" skills fails without it) with
//   palette  its own colours: hot, mid, edge, smoke. No two abilities share one
//   pose     its own keyframes for avatar.perform(): [time 0-1, right arm (raise, spread, bend), left arm (raise, spread, bend), chest twist, lean forward, crouch]. The first and last key lead out of and back into the idle stance
//   time     seconds the pose takes, matched to when the attack lands
//   stages   what is seen, in order: start (the pose begins with it), then shot or trail, then hit or burst, then end; charge repeats while a button is held. A stage gets (fx, p, d, k, who): effects engine, place, direction, strength 0-1, whose body
//   sounds   one recording per stage, cut for this ability in tools/sounds.py
// Rules for good stages: build a hit from flash, wave, debris and what drifts away, in that order. Move the surroundings (fx.gale, dust, scorch). Keep one stage under about 90 particles so a Quest stays at full speed.
const { sin, cos, PI, atan2, min, max, random } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), up = (p, y) => V(p.x, p.y + y, p.z), on = (p, d, s, y = 0) => V(p.x + d.x * s, p.y + d.y * s + y, p.z + d.z * s), yawOf = (d) => atan2(d.x, d.z);
const EARTH = { sand: '#e8cf9a', dirt: '#d2a877', mud: '#8a6c50', grass: '#a9c47c', stone: '#b9bcc8', snow: '#ffffff', wood: '#b99a72', carpet: '#c98a8a', metal: '#b9bcc8' };
/** Dust in the colour of whatever is underfoot, or spray over water. */
const dust = (f, p, r, n = 14, k = 1) => { const y = f.floor(p); if (y < SEA - .05) { f.burst({ n: n * 1.5 | 0, p: V(p.x, SEA + .05, p.z), r: r * .4, disc: true, v: [r, r * 2], up: 3 * k, life: [.4, .9], size: .07, c0: '#ffffff', c1: '#bfe9ff', drag: 1, g: 9, stretch: .6, cover: .4, floor: SEA }); f.shape('ring', { p: V(p.x, SEA + .05, p.z), size: [r * .3, r * 1.5], life: .8, a: '#ffffff', b: '#bfe9ff' }); return; } if (p.y - y > 2.5) return; const c = EARTH[surfaceAt(p.x, p.z, y + .1)] || '#c9c2b4'; f.burst({ n, p: V(p.x, y + .1, p.z), r: r * .3, disc: true, v: [r * 1.4 * k, r * 2.6 * k], up: .5, life: [.5, 1.1], size: .3 * k + .1, grow: 2.4, c0: c, c1: c, tile: 'smoke', drag: 3.4, cover: .75 }); };
const rocks = (f, p, n, s, c = '#8a8078') => f.burst({ n, p: up(p, .1), r: .4, v: [2 * s, 4.5 * s], up: 3.4 * s, life: [.8, 1.5], size: .12 * s, c0: c, c1: c, tile: 'rock', drag: .5, g: 13, spin: 9, cover: 1, floor: f.floor(p) + .05 });
const sparks = (f, p, n, s, c0, c1, o) => f.burst({ n, p, v: [3 * s, 8 * s], life: [.2, .55], size: .055 * s, c0, c1, tile: 'streak', drag: 3, g: 5, stretch: 2.4, ...o });
const smoke = (f, p, n, s, c, o) => f.burst({ n, p, r: s * .4, v: [.2 * s, .9 * s], up: 1.3, life: [.9, 1.8], size: s * .34, grow: 2.3, c0: c, c1: c, tile: 'smoke', drag: 1.6, spin: .8, cover: .72, wander: .15, ...o });
const embers = (f, p, n, s, c, o) => f.burst({ n, p, r: s * .6, v: [.3, 1.4 * s], up: 1.5, life: [1, 2.3], size: .045, grow: .2, c0: '#fff3c0', c1: c, drag: 1.1, g: -.5, wander: .5, ...o });
const flames = (f, p, n, s, a, b, o) => f.burst({ n, p, r: s * .4, v: [.2, 1], up: 1.6, life: [.25, .6], size: s * .5, grow: .35, c0: a, c1: b, tile: 'flame', drag: 1.5, cover: .25, ...o });
/** A blast in five steps: flash, fireball and wave, debris, smoke, embers. */
const blast = (f, p, s, { hot, mid, edge, smoke: c }, { spikes = 5, stones = 10, plume = 9, mark = 'scorch' } = {}) => {
  const g = V(p.x, f.floor(p) + .07, p.z), low = p.y - g.y < 2; f.shape('flash', { p, size: [s * .6, s * 1.5], life: .17, a: '#ffffff', b: hot, spikes }); f.shape('ball', { p, size: [s * .22, s * .78], life: .5, a: hot, b: edge, solid: .9, rise: 1.2 }); f.shape('dome', { p, size: [s * .3, s * 1.55], life: .38, a: '#ffffff', b: mid, delay: .04 });
  if (low) { f.shape(mark, { p: g, size: s * .8, life: 5, a: mid, yaw: random() * 6 }); f.shape('ring', { p: g, size: [s * .3, s * 1.8], life: .5, a: hot, b: mid, delay: .03 }); dust(f, p, s * .75, 14, 1.1); rocks(f, g, stones, .55 + s * .16); }
  sparks(f, p, 16, .6 + s * .2, '#ffffff', mid); flames(f, p, 9, s * .55, hot, edge, { v: [1, 2.6], life: [.3, .7] }); smoke(f, up(p, .3), plume, s * .7, c, { delay: [.1, .28] }); embers(f, p, 14, s * .7, edge, { delay: [.05, .3] }); f.gale(p, s * 3.2, 1.1);
};
const burn = (f, p, k, a, b) => { flames(f, up(p, .1), 6, .5 + .3 * k, a, b); sparks(f, p, 8, .6, '#fff6d8', b); };
/** A cut through the air: two crossing slashes. */
const cut = (f, p, s, a, b, roll) => { f.shape('slash', { p, size: [s * .5, s], life: .22, a, b, solid: .5, yaw: random() * 6, roll }); f.shape('slash', { p, size: [s * .4, s * .8], life: .26, a, b, solid: .5, yaw: random() * 6, roll: -roll, delay: .04 }); sparks(f, p, 7, .5, '#ffffff', b); };
const leaves = (f, p, n, r, o) => f.burst({ n, p, r, v: [.5, 2], up: 2, life: [.8, 1.6], size: .1, c0: '#b9e08a', c1: '#5f9a4a', tile: 'leaf', drag: 1.2, g: 1.6, spin: 7, cover: 1, wander: .7, ...o });
const NONE = [.1, .15, .3, .1, .15, .3, 0, 0, 0], K = (t, ...a) => [t, ...a];

export const SKILLS = {
  // ---- Ember: fire. Four different fires: sparks off a forge, a burning charge, a wall, a star ----
  'Cinder Flurry': {
    palette: { hot: '#fff0b0', mid: '#ffb02e', edge: '#e0641a', smoke: '#4a3a30' }, time: .95,
    pose: [K(0, ...NONE), K(.05, -.5, .3, 2.1, 1.1, .1, 1.2, -.5, .05, .06), K(.12, 1.55, .05, .05, -.3, .3, 2, .6, .22, .08), K(.25, -.3, .3, 2, 1.55, .05, .05, -.6, .22, .08), K(.39, 1.6, -.2, .05, -.3, .3, 2, .6, .25, .09), K(.53, -.3, .3, 2, 1.5, -.2, .05, -.6, .25, .09), K(.68, 1.5, .5, .1, 1.5, .5, .1, 0, .3, .12), K(1, ...NONE)],
    stages: {
      start(f, p, d) { sparks(f, on(p, d, .4, 1.1), 10, .5, '#ffffff', '#ffb02e'); f.shape('flash', { p: on(p, d, .5, 1.1), size: [.2, .7], life: .12, a: '#ffffff', b: '#ffb02e', spikes: 3 }); },
      shot(f, p, d, k) { const s = k % 2 ? -1 : 1, a = on(p, d, .7, 1.15).add(V(d.z * s * .22, 0, -d.x * s * .22)), big = k === 4; f.burst({ n: big ? 26 : 15, p: a, dir: d, spread: .38, v: [5, 11], life: [.14, .34], size: .3, grow: 1.7, c0: '#fff0b0', c1: '#e0641a', tile: 'flame', drag: 5, cover: .2, stretch: .5 }); sparks(f, a, big ? 22 : 12, .9, '#ffffff', '#ffb02e', { dir: d, spread: .5, v: [6, 13] }); f.shape('arc', { p: on(a, d, -.2), size: [.35, 1.25], life: .2, a: '#fff0b0', b: '#ff8a1e', yaw: yawOf(d) - 2.4, tilt: .25, roll: s * .8 }); smoke(f, on(a, d, 1.1), 2, .5, '#4a3a30', { life: [.4, .8] }); if (big) { f.gale(on(p, d, 1.5), 4, .7); dust(f, on(p, d, 1.2), .8, 8); } },
      hit(f, p) { burn(f, p, .4, '#fff0b0', '#e0641a'); f.shape('flash', { p, size: [.25, .75], life: .12, a: '#ffffff', b: '#ffb02e', spikes: 5 }); },
      end(f, p, d) { smoke(f, on(p, d, .6, 1.1), 5, .4, '#6a5a50', { life: [.8, 1.4] }); embers(f, on(p, d, 1.2, .8), 12, 1.2, '#e0641a'); },
    },
    sounds: { start: 'spark', shot: 'cinder', hit: 'sear', end: 'fizzle' },
  },
  'Blazing Rush': {
    palette: { hot: '#fff6e8', mid: '#ff5a2a', edge: '#c0122a', smoke: '#2e1a1e' }, time: .62,
    pose: [K(0, ...NONE), K(.08, .3, .5, 1.9, .3, .5, 1.9, 0, .5, .3), K(.2, -1.1, .35, .2, -1.1, .35, .2, .35, .75, .2), K(.5, -1.2, .3, .15, 1.3, .2, 1.9, -.6, .65, .16), K(.72, 1.5, .7, .4, -.6, .5, .9, .4, .15, .12), K(1, ...NONE)],
    stages: {
      start(f, p, d) { const b = on(p, d, -.4, .7); f.shape('flash', { p: b, size: [.4, 1.5], life: .16, a: '#ffffff', b: '#ff5a2a', spikes: 6 }); f.burst({ n: 24, p: b, dir: d.clone().negate(), spread: .55, v: [4, 9], life: [.2, .5], size: .4, grow: 1.6, c0: '#ffd27a', c1: '#f0301a', tile: 'flame', drag: 4, cover: .5 }); f.shape('ring', { p: V(p.x, f.floor(p) + .08, p.z), size: [.3, 2], life: .4, a: '#ffd0a0', b: '#ff5a2a' }); dust(f, p, 1, 12); f.gale(p, 4, .8); },
      trail(f, p, d) { const g = V(p.x, f.floor(p) + .05, p.z); f.shape('column', { p: g, size: [.5, .34], tall: [.7, 1.7], life: .75, a: '#ffd070', b: '#f02a1a', solid: .55 }); f.shape('scorch', { p: up(g, .02), size: .7, life: 3, a: '#ff5a2a', yaw: random() * 6 }); flames(f, up(p, .8), 6, .8, '#ffc860', '#f0301a', { cover: .5, v: [.2, .7], life: [.2, .45] }); sparks(f, up(p, .7), 5, .6, '#ffffff', '#ff5a2a', { dir: d.clone().negate(), spread: .5 }); f.gale(p, 3, .6); },
      hit(f, p, d) { f.shape('flash', { p, size: [.4, 1.3], life: .16, a: '#ffffff', b: '#ff5a2a', spikes: 4 }); burn(f, p, 1, '#fff0c8', '#c0122a'); f.shape('dome', { p, size: [.2, 1.1], life: .28, a: '#ffffff', b: '#ff5a2a' }); sparks(f, p, 12, .9, '#ffffff', '#ff5a2a', { dir: d, spread: .7 }); },
      end(f, p, d) { f.burst({ n: 16, p: up(p, .6), dir: d, spread: .5, v: [3, 7], life: [.25, .5], size: .35, grow: 1.4, c0: '#ffd27a', c1: '#f0301a', tile: 'flame', drag: 5, cover: .2 }); smoke(f, up(p, .5), 6, .6, '#3a2628'); embers(f, up(p, .6), 14, 1, '#ff5a2a'); dust(f, on(p, d, .3), .8, 10); },
    },
    sounds: { start: 'ignite', hit: 'slamfire', end: 'embers' },
  },
  'Ring of Fire': {
    palette: { hot: '#ffd070', mid: '#ff6a2a', edge: '#ff2a2f', smoke: '#3a1c2c' }, time: 1.05,
    pose: [K(0, ...NONE), K(.1, 1.15, -.45, 1.9, 1.15, -.45, 1.9, 0, .55, .3), K(.27, 1.1, -.5, 2, 1.1, -.5, 2, 0, .65, .38), K(.36, .5, 1.7, .05, .5, 1.7, .05, 0, -.18, .04), K(.7, .35, 1.6, .15, .35, 1.6, .15, 0, -.1, .08), K(1, ...NONE)],
    stages: {
      start(f, p, d) { const g = V(p.x, f.floor(p) + .08, p.z); f.shape('arc', { p: up(p, .5), size: [1.9, .5], life: .3, a: '#ffd070', b: '#ff2a2f', spin: 9 }); f.shape('arc', { p: up(p, 1), size: [1.6, .4], life: .3, a: '#ffd070', b: '#ff2a2f', yaw: PI, spin: 9 }); f.burst({ n: 26, p: up(p, .8), r: 2.2, v: [0, .2], life: [.18, .32], size: .12, c0: '#ff6a2a', c1: '#fff3c0' }); f.shape('ring', { p: g, size: [2.6, .4], life: .3, a: '#ff6a2a', b: '#ff2a2f' }); },
      burst(f, p) { const g = V(p.x, f.floor(p) + .08, p.z), R = 5; f.shape('flash', { p: up(p, .9), size: [.6, 2.4], life: .18, a: '#ffffff', b: '#ff6a2a', spikes: 8 }); f.shape('column', { p: g, size: [.8, R], tall: [2.6, 1.7], life: .75, a: '#ffd070', b: '#ff2a2f', solid: .3, ease: 2.2 }); f.shape('column', { p: g, size: [.5, R * .72], tall: [1.4, 1], life: .6, a: '#ffd070', b: '#ff6a2a', delay: .08, ease: 2 }); f.shape('ring', { p: g, size: [.5, R * 1.15], life: .6, a: '#fff0c0', b: '#ff2a2f' }); f.shape('ring', { p: up(g, .02), size: [.4, R * .8], life: .7, a: '#ffd070', b: '#ff6a2a', delay: .1 }); f.shape('scorch', { p: g, size: R * .92, life: 5, a: '#ff4a2a' }); dust(f, p, R * .55, 18, 1.2);
        for (let i = 0; i < 12; i++) { const a = i * PI / 6 + random() * .3, q = V(p.x + sin(a) * R * .8, g.y + .2, p.z + cos(a) * R * .8); flames(f, q, 2, .9, '#ffe0a0', '#ff2a2f', { delay: [.12, .3], life: [.35, .8] }); } sparks(f, up(p, .5), 22, 1.2, '#ffffff', '#ff6a2a', { up: 2 }); smoke(f, up(g, .5), 10, 1.1, '#3a1c2c', { r: R * .7, delay: [.25, .5] }); f.gale(p, R * 2.4, 1.3); },
      hit(f, p) { burn(f, p, .8, '#ffe0a0', '#ff2a2f'); f.shape('column', { p: up(p, -1), size: [.4, .55], tall: 2, life: .5, a: '#ffd070', b: '#ff2a2f', solid: .2 }); },
      end(f, p) { embers(f, up(p, .3), 30, 5, '#ff6a2a', { r: 4 }); },
    },
    sounds: { start: 'inhale', burst: 'firewall', hit: 'swelter', end: 'crackle' },
  },
  'Fire Comet': {
    palette: { hot: '#eaf8ff', mid: '#ff9a2a', edge: '#ff4a12', smoke: '#5a4238' }, time: .85,
    pose: [K(0, ...NONE), K(.12, 2.6, .35, .9, 1.3, .1, .6, -.35, -.2, .05), K(.34, 2.95, .2, .7, 1.45, 0, .1, -.6, -.28, .1), K(.46, 1.5, -.05, .05, -.5, .4, 1.2, .65, .35, .14), K(.68, .7, -.5, .5, -.6, .4, 1.1, .75, .3, .1), K(1, ...NONE)],
    stages: {
      start(f, p, d) { const q = on(p, d, .25, 2.15); f.shape('ball', { p: q, size: [.05, .5], life: .42, a: '#eaf8ff', b: '#ff9a2a', solid: .7, ease: 1.4 }); f.burst({ n: 30, p: q, r: 1.1, v: [0, .3], life: [.15, .38], size: .09, c0: '#ff9a2a', c1: '#eaf8ff', wander: 1.5 }); f.shape('arc', { p: q, size: [1.1, .3], life: .35, a: '#eaf8ff', b: '#ff9a2a', tilt: 1, spin: 12 }); },
      shot(f, p, d) { f.shape('flash', { p, size: [.4, 1.6], life: .16, a: '#ffffff', b: '#ff9a2a', spikes: 5 }); f.shape('dome', { p, size: [.2, 1.3], life: .3, a: '#eaf8ff', b: '#ff9a2a' }); f.burst({ n: 14, p, dir: d.clone().negate(), spread: .7, v: [2, 6], life: [.2, .4], size: .3, c0: '#fff0c0', c1: '#ff4a12', tile: 'flame', drag: 4 }); f.gale(p, 4, .7); },
      trail(f, p, d) { flames(f, p, 5, 1.5, '#fff6da', '#ff4a12', { r: .3, v: [.1, .6], up: .3, life: [.25, .55] }); f.burst({ n: 3, p, r: .2, v: [0, .1], life: [.1, .16], size: 1.25, grow: .6, c0: '#ffe9b0', c1: '#ff9a2a' }); sparks(f, p, 3, .5, '#ffffff', '#ff9a2a', { dir: d.clone().negate(), spread: .6 }); smoke(f, p, 1, .8, '#5a4238', { life: [.5, .9] }); f.gale(p, 3.4, .5); },
      hit(f, p) { f.shape('flash', { p, size: [.5, 1.7], life: .16, a: '#ffffff', b: '#ff9a2a', spikes: 6 }); burn(f, p, 1, '#fff6da', '#ff4a12'); sparks(f, p, 12, 1, '#ffffff', '#ff9a2a'); },
      burst(f, p) { blast(f, p, 2.6, { hot: '#fff4d0', mid: '#ff9a2a', edge: '#e02a0a', smoke: '#4a3630' }, { spikes: 7 }); f.shape('light', { p: V(p.x, f.floor(p), p.z), size: [.5, 1.2], tall: [1, 5], life: .4, a: '#eaf8ff', b: '#ff9a2a' }); },
    },
    sounds: { start: 'kindle', shot: 'comet', hit: 'meteor', burst: 'cometblast' },
  },
  // ---- Rocket: fuel, steel and smoke ----
  'Missile Fist': {
    palette: { hot: '#fff2c8', mid: '#ff8a2a', edge: '#d8401a', smoke: '#e6e6ea' }, time: .7,
    pose: [K(0, ...NONE), K(.1, -.95, .4, 2.2, 1.45, 0, .15, -.6, .05, .1), K(.22, -1, .4, 2.25, 1.5, 0, .1, -.7, .1, .14), K(.32, 1.55, 0, 0, -.6, .35, 1.7, .7, .3, .12), K(.5, 1.95, .1, .35, -.5, .35, 1.6, .5, -.12, .08), K(1, ...NONE)],
    stages: {
      start(f, p, d) { const b = d.clone().negate(); f.shape('flash', { p, size: [.3, 1.2], life: .13, a: '#ffffff', b: '#ff8a2a', spikes: 3 }); f.burst({ n: 20, p, dir: b, spread: .35, v: [5, 12], life: [.12, .3], size: .26, grow: 1.6, c0: '#fff2c8', c1: '#d8401a', tile: 'flame', drag: 5 }); smoke(f, on(p, b, .6), 9, .6, '#e6e6ea', { dir: b, spread: .6, v: [1.5, 4], up: .3 }); f.shape('arc', { p, size: [.2, .8], life: .25, a: '#ffffff', b: '#e6e6ea', tilt: PI / 2, yaw: yawOf(d) }); dust(f, on(p, b, 1), .7, 8); },
      trail(f, p, d) { smoke(f, p, 2, .34, '#e6e6ea', { r: .04, v: [0, .15], up: .15, life: [.8, 1.4] }); f.burst({ n: 4, p, dir: d.clone().negate(), spread: .2, v: [2, 5], life: [.08, .18], size: .2, c0: '#ffffff', c1: '#ff8a2a', tile: 'flame', drag: 3 }); f.gale(p, 2.2, .35); },
      burst(f, p) { blast(f, p, 2.2, { hot: '#fff2c8', mid: '#ff8a2a', edge: '#c8301a', smoke: '#55505a' }, { spikes: 4, stones: 8 }); f.burst({ n: 8, p, v: [4, 8], up: 2, life: [.6, 1.1], size: .09, c0: '#c9ccd6', c1: '#6a6e7a', tile: 'shard', g: 12, spin: 14, cover: 1, floor: f.floor(p) + .04 }); },
    },
    sounds: { start: 'launch', burst: 'warhead' },
  },
  'Air Strike': {
    palette: { hot: '#ffe9a8', mid: '#ff5a3a', edge: '#a8281a', smoke: '#6e6250' }, time: 1.1,
    pose: [K(0, ...NONE), K(.1, 3.05, .1, .05, -.1, .5, .8, -.15, -.18, .02), K(.34, 3.1, .15, .1, -.1, .6, 1.5, -.2, -.22, .02), K(.46, 1.45, -.1, 0, .1, .6, 1.4, .4, .3, .1), K(.75, 1.4, 0, .05, .1, .6, 1.4, .35, .22, .08), K(1, ...NONE)],
    stages: {
      start(f, p) { const h = up(p, 2.1); f.burst({ n: 14, p: h, v: [.2, .8], dir: V(0, 1, 0), spread: .1, up: 9, life: [.35, .6], size: .16, c0: '#ffe9a8', c1: '#ff5a3a', stretch: 2, tile: 'streak' }); smoke(f, h, 5, .35, '#ff9a8a', { up: 4, life: [.7, 1.2], cover: .4 }); f.shape('flash', { p: h, size: [.2, .9], life: .15, a: '#ffffff', b: '#ff5a3a', spikes: 2 }); },
      mark(f, p) { f.shape('reticle', { p: up(p, .08), size: [1.9, 1.35], life: .62, a: '#ff4a34' }); },
      trail(f, p) { smoke(f, p, 2, .3, '#a8a294', { r: .03, v: [0, .1], up: 0, life: [.6, 1] }); f.burst({ n: 2, p, v: [0, .4], life: [.08, .16], size: .5, c0: '#ffffff', c1: '#ff5a3a' }); },
      burst(f, p) { blast(f, p, 1.9, { hot: '#ffe9a8', mid: '#ff7a3a', edge: '#a8281a', smoke: '#6e6250' }, { spikes: 3, stones: 14, plume: 6, mark: 'crack' }); const c = EARTH[surfaceAt(p.x, p.z, f.floor(p) + .1)] || '#8a7a5c'; f.burst({ n: 16, p, r: .5, v: [.4, 1.2], up: 6.5, life: [.6, 1.1], size: .42, grow: 1.6, c0: c, c1: c, tile: 'smoke', g: 9, drag: .8, cover: .9 }); },
    },
    sounds: { start: 'flare', mark: 'whistle', burst: 'bomb' },
  },
  'Rocket Crash': {
    palette: { hot: '#fff0c0', mid: '#ffa03a', edge: '#e0501a', smoke: '#8a7a68' }, time: 1.35,
    pose: [K(0, ...NONE), K(.06, -.5, .3, .1, -.5, .3, .1, 0, .5, .35), K(.16, -.1, .22, 0, -.1, .22, 0, 0, -.1, 0), K(.42, -.2, .5, .05, -.2, .5, .05, 0, .1, 0), K(.55, 2.9, .15, .4, 2.9, .15, .4, 0, -.25, 0), K(.73, 1.5, .02, .05, 1.5, .02, .05, 0, .8, .4), K(.86, .9, .05, .1, .9, .05, .1, 0, .75, .42), K(1, ...NONE)],
    stages: {
      start(f, p) { const g = V(p.x, f.floor(p) + .08, p.z); f.shape('flash', { p: up(p, .2), size: [.5, 1.8], life: .16, a: '#ffffff', b: '#ffa03a', spikes: 6 }); f.shape('light', { p: g, size: [.6, .4], tall: [.5, 6], life: .45, a: '#fff0c0', b: '#ffa03a' }); f.shape('dust', { p: up(g, .1), size: [.5, 3.4], life: .9, a: '#ffffff', b: '#b9ab98', solid: .8 }); f.shape('ring', { p: g, size: [.3, 2.8], life: .4, a: '#fff0c0', b: '#ffa03a' }); f.burst({ n: 26, p: g, r: .3, disc: true, v: [3, 7], up: .4, life: [.4, .9], size: .4, grow: 2, c0: '#e9dcc8', c1: '#8a7a68', tile: 'smoke', drag: 3, cover: .75 }); flames(f, up(p, .1), 12, .8, '#fff0c0', '#e0501a', { up: -1 }); f.gale(p, 6, 1); },
      trail(f, p, d, k, who) { const y = who ? .25 : 0; f.burst({ n: 5, p: up(p, y), dir: V(0, -1, 0), spread: .25, v: [3, 7], life: [.12, .28], size: .34, grow: 1.4, c0: '#ffffff', c1: '#ff7a1a', tile: 'flame', drag: 3 }); smoke(f, up(p, y - .3), 2, .5, '#b9ab98', { up: -.4, life: [.6, 1.2] }); },
      burst(f, p) { const g = V(p.x, f.floor(p) + .09, p.z); blast(f, p, 4, { hot: '#fff0c0', mid: '#ffa03a', edge: '#c8380a', smoke: '#6a5a4c' }, { spikes: 8, stones: 22, plume: 12, mark: 'crack' }); f.shape('dust', { p: g, size: [1, 7.4], life: 1.2, a: '#fff6e8', b: '#a8977f', solid: .9 }); f.shape('ring', { p: up(g, .03), size: [.5, 6], life: .7, a: '#ffffff', b: '#ffa03a', delay: .09 }); f.shape('column', { p: g, size: [.8, 2], tall: [1, 4.2], life: .55, a: '#fff0c0', b: '#e0501a', solid: .3 }); f.gale(p, 14, 1.4); },
    },
    sounds: { start: 'liftoff', burst: 'crater' },
  },
  'Blast Off': {
    palette: { hot: '#c8ecff', mid: '#ffc04a', edge: '#ff6a1a', smoke: '#cfcad2' }, time: .75,
    pose: [K(0, ...NONE), K(.12, .4, .35, 1.7, .4, .35, 1.7, 0, .5, .36), K(.3, 3, .1, .05, -.25, .3, .05, -.2, -.2, 0), K(.75, 2.9, .15, .2, -.3, .35, .1, -.15, -.12, 0), K(1, ...NONE)],
    stages: {
      start(f, p) { const g = V(p.x, f.floor(p) + .08, p.z); f.shape('flash', { p: up(p, .15), size: [.4, 1.4], life: .15, a: '#ffffff', b: '#ffc04a', spikes: 4 }); f.shape('dust', { p: up(g, .08), size: [.4, 2.8], life: .8, a: '#ffffff', b: '#cfcad2', solid: .8 }); f.burst({ n: 22, p: g, r: .25, disc: true, v: [2.5, 6], up: .3, life: [.5, 1], size: .34, grow: 2, c0: '#ffffff', c1: '#cfcad2', tile: 'smoke', drag: 3, cover: .7 }); f.burst({ n: 14, p: up(p, .2), dir: V(0, -1, 0), spread: .3, v: [4, 9], life: [.15, .3], size: .3, c0: '#c8ecff', c1: '#ff6a1a', tile: 'flame', drag: 4 }); f.gale(p, 5, .9); },
      trail(f, p, d) { const b = up(p, .05); f.burst({ n: 4, p: b, dir: V(-d.x * .3, -1, -d.z * .3), spread: .16, v: [3, 6], life: [.1, .24], size: .24, c0: '#c8ecff', c1: '#ff6a1a', tile: 'flame', drag: 2.5 }); smoke(f, up(p, -.4), 1, .4, '#cfcad2', { up: -.3, life: [.6, 1.1], cover: .5 }); if (p.y - f.floor(p) < 3.5) f.gale(p, 3, .35); },
      end(f, p) { smoke(f, p, 6, .4, '#cfcad2', { up: -.4 }); sparks(f, p, 6, .5, '#ffffff', '#ffc04a'); },
    },
    sounds: { start: 'thruster', end: 'cutout' },
  },
  // ---- Spin: air you can see only by what it carries ----
  'Razor Wind': {
    palette: { hot: '#ffffff', mid: '#a8ffe6', edge: '#38c8a8', smoke: '#d8fff4' }, time: .75,
    pose: [K(0, ...NONE), K(.08, 1.3, -.7, 1.4, 1.3, -.7, 1.4, -.5, .1, .1), K(.2, 1.4, 1.35, .05, .6, .9, .7, .6, .1, .08), K(.35, .9, -.6, 1, 1.4, 1.35, .05, -.6, .12, .08), K(.5, 1.45, 1.35, .05, .8, -.5, 1, .6, .14, .09), K(.65, 1.2, 1.2, .1, 1.2, 1.2, .1, 0, .16, .1), K(1, ...NONE)],
    stages: {
      charge(f, p, d, k) { f.shape('arc', { p: up(p, .5 + random() * 1.1), size: [1.5 + k * .5, .8], life: .32, a: '#ffffff', b: '#38c8a8', yaw: random() * 6, spin: 14, tilt: (random() - .5) * .5 }); f.burst({ n: 4, p: up(p, .9), r: 1.2, v: [0, .3], life: [.2, .4], size: .05, c0: '#ffffff', c1: '#a8ffe6', swirl: 4 }); if (random() < .3) leaves(f, up(p, .3), 1, 1, { swirl: 3 }); f.gale(p, 3 + k * 2, .3 + .4 * k); },
      start(f, p) { f.shape('arc', { p: up(p, 1), size: [.6, 1.9], life: .25, a: '#ffffff', b: '#38c8a8', spin: 12 }); f.gale(p, 5, .8); },
      shot(f, p, d) { f.shape('arc', { p, size: [.3, .95], life: .16, a: '#ffffff', b: '#a8ffe6', yaw: yawOf(d) - 2.4, tilt: .1 }); f.burst({ n: 7, p, dir: d, spread: .25, v: [5, 10], life: [.12, .3], size: .04, c0: '#ffffff', c1: '#a8ffe6', tile: 'streak', stretch: 3, drag: 4 }); },
      trail(f, p, d) { f.burst({ n: 2, p, r: .3, v: [.1, .5], life: [.18, .35], size: .05, c0: '#ffffff', c1: '#38c8a8', tile: 'streak', dir: d.clone().negate(), spread: .2, stretch: 3 }); f.gale(p, 2.4, .5); },
      hit(f, p) { cut(f, p, 1.1, '#ffffff', '#38c8a8', .6); },
    },
    sounds: { charge: 'whirl', start: 'release', shot: 'razor', hit: 'slice' },
  },
  'Helicopter Flight': {
    palette: { hot: '#ffffff', mid: '#cfeaff', edge: '#6fb0e8', smoke: '#eef6ff' }, time: .8,
    pose: [K(0, ...NONE), K(.15, .9, .2, 2, .9, .2, 2, 0, .45, .34), K(.4, .3, 2.7, .1, .3, 2.7, .1, 0, -.15, 0), K(1, .1, 2.75, .2, .1, 2.75, .2, 0, 0, 0)],
    stages: {
      start(f, p) { const g = V(p.x, f.floor(p) + .1, p.z); f.shape('dust', { p: g, size: [.6, 3.4], life: 1, a: '#ffffff', b: '#cfeaff', solid: .5 }); dust(f, p, 1.3, 16); leaves(f, up(g, .1), 8, 1); for (const y of [1.9, 1.5]) f.shape('arc', { p: up(p, y), size: [.5, 1.4], life: .4, a: '#ffffff', b: '#6fb0e8', spin: 18, yaw: y * 5 }); f.gale(p, 7, 1); },
      trail(f, p) { const g = f.floor(p), h = p.y - g; f.shape('arc', { p: up(p, 1.95), size: [.7, 1], life: .2, a: '#ffffff', b: '#6fb0e8', spin: 24, yaw: random() * 6 }); f.burst({ n: 3, p: up(p, 1.7), r: .8, disc: true, v: [.2, .6], up: -3.5, life: [.25, .5], size: .035, c0: '#ffffff', c1: '#cfeaff', tile: 'streak', stretch: 3 }); if (h < 4) { f.gale(p, 5, .55); if (random() < .35) dust(f, V(p.x, g, p.z), 1.1, 3, .8); } },
      end(f, p) { f.shape('arc', { p: up(p, 1.8), size: [1, 1.7], life: .4, a: '#ffffff', b: '#6fb0e8', spin: 8 }); },
    },
    sounds: { start: 'rotor', end: 'winddown' },
  },
  'Tornado Assault': {
    palette: { hot: '#eafffa', mid: '#5fd8c8', edge: '#1f7f8f', smoke: '#9ab8b8' }, time: 1,
    pose: [K(0, ...NONE), K(.1, .9, -.6, 1.7, .9, -.6, 1.7, -.7, .25, .2), K(.2, .2, 1.5, .05, .2, 1.5, .05, .3, .12, .1), K(.8, .3, 1.55, .05, .3, 1.55, .05, .3, .16, .12), K(.9, 1.2, .9, .5, -.4, .6, .9, .5, .05, .12), K(1, ...NONE)],
    stages: {
      start(f, p, d, k, who) { f.shape('funnel', { p: who ? V() : p, follow: who?.pos, size: [.6, 1.9], tall: [1, 3.1], life: .95, a: '#eafffa', b: '#1f7f8f', solid: .35, ease: 4 }); f.shape('funnel', { p: who ? V(0, .05, 0) : p, follow: who?.pos, size: [.3, 1.2], tall: [.8, 2.3], life: .9, a: '#ffffff', b: '#5fd8c8', ease: 4 }); f.shape('dust', { p: V(p.x, f.floor(p) + .1, p.z), size: [.4, 3], life: .8, a: '#ffffff', b: '#9ab8b8', solid: .7 }); f.gale(p, 6, 1); },
      trail(f, p) { const g = V(p.x, f.floor(p) + .1, p.z); f.shape('arc', { p: up(p, .3 + random() * 2), size: [1, 2.1], life: .28, a: '#ffffff', b: '#5fd8c8', yaw: random() * 6, spin: 16 }); dust(f, p, .9, 4, 1); f.burst({ n: 5, p: g, r: 1, disc: true, v: [.2, .8], up: 5, life: [.4, .8], size: .1, c0: '#8a8f8a', c1: '#6a6f6a', tile: 'rock', swirl: 6, spin: 9, cover: 1, drag: 1.4 }); leaves(f, up(g, .2), 2, 1.2, { swirl: 6, up: 5, g: 0 }); f.gale(p, 6, 1); },
      hit(f, p) { f.shape('arc', { p, size: [.3, 1.2], life: .22, a: '#ffffff', b: '#5fd8c8', yaw: random() * 6, tilt: random() - .5, spin: 10 }); f.burst({ n: 8, p, v: [2, 5], life: [.2, .4], size: .05, c0: '#ffffff', c1: '#5fd8c8', tile: 'streak', stretch: 2.5, swirl: 5 }); },
      end(f, p) { f.shape('ring', { p: V(p.x, f.floor(p) + .1, p.z), size: [.6, 3.2], life: .5, a: '#eafffa', b: '#5fd8c8' }); f.shape('dome', { p: up(p, 1), size: [.6, 2.4], life: .35, a: '#ffffff', b: '#5fd8c8' }); leaves(f, up(p, 1), 10, 1, { v: [2, 4] }); dust(f, p, 1.4, 12); },
    },
    sounds: { start: 'cyclone', hit: 'buffet', end: 'burstair' },
  },
  'Air Slasher': {
    palette: { hot: '#fffff0', mid: '#c8f06a', edge: '#4fa83a', smoke: '#eaf8d0' }, time: 1.25,
    pose: [K(0, ...NONE), K(.06, 2.2, .7, .8, .3, .4, 1, -.6, 0, .06), K(.14, .5, -.7, .2, 2.2, .7, .8, .6, .2, .1), K(.23, 2.2, .7, .8, .5, -.7, .2, -.6, .2, .1), K(.32, .5, -.7, .2, 2.2, .7, .8, .6, .22, .1), K(.42, 2.2, .7, .8, .5, -.7, .2, -.5, .22, .1), K(.56, 3, .1, .5, 3, .1, .5, 0, -.35, .04), K(.68, 3.1, .1, .6, 3.1, .1, .6, 0, -.4, .02), K(.75, .8, -.1, .05, .8, -.1, .05, 0, .6, .3), K(.88, .6, .1, .1, .6, .1, .1, 0, .5, .26), K(1, ...NONE)],
    stages: {
      start(f, p) { f.shape('arc', { p: up(p, 1.1), size: [1.7, .6], life: .25, a: '#fffff0', b: '#4fa83a', spin: 10 }); f.gale(p, 4, .5); },
      shot(f, p, d) { f.shape('slash', { p, size: [.4, 1.1], life: .16, a: '#fffff0', b: '#c8f06a', yaw: yawOf(d) + PI / 2, roll: random() < .5 ? .8 : -.8, solid: .4 }); f.burst({ n: 5, p, dir: d, spread: .2, v: [6, 11], life: [.1, .25], size: .035, c0: '#ffffff', c1: '#c8f06a', tile: 'streak', stretch: 3, drag: 4 }); },
      final(f, p, d) { f.shape('flash', { p: on(p, d, .5), size: [.5, 2], life: .18, a: '#ffffff', b: '#c8f06a', spikes: 2 }); f.shape('dome', { p, size: [.4, 2.6], life: .4, a: '#fffff0', b: '#c8f06a' }); f.shape('ring', { p: V(p.x, f.floor(p) + .1, p.z), size: [.5, 3.6], life: .5, a: '#fffff0', b: '#4fa83a' }); f.shape('crack', { p: on(V(p.x, f.floor(p) + .07, p.z), V(d.x, 0, d.z), 1.4), size: 1.2, life: 4, a: '#c8f06a' }); dust(f, p, 1.6, 16); leaves(f, on(p, d, 1), 10, 1, { dir: d, spread: .6, v: [3, 7] }); f.gale(on(p, d, 2), 8, 1.3); },
      trail(f, p, d, k) { f.burst({ n: k > 1 ? 5 : 2, p, r: .2 + k * .4, v: [.1, .5], life: [.18, .4], size: .05, c0: '#ffffff', c1: '#4fa83a', tile: 'streak', dir: d.clone().negate(), spread: .2, stretch: 3 }); if (k > 1) { dust(f, p, .7, 3); leaves(f, p, 1, .6); } f.gale(p, 2 + k * 1.6, .7); },
      hit(f, p, d, k) { cut(f, p, 1 + k * .8, '#fffff0', '#4fa83a', .8); if (k > 1) { f.shape('flash', { p, size: [.5, 2], life: .17, a: '#ffffff', b: '#c8f06a', spikes: 2 }); f.shape('dome', { p, size: [.3, 1.8], life: .35, a: '#fffff0', b: '#4fa83a' }); } },
    },
    sounds: { start: 'draw', shot: 'slash', final: 'guillotine', hit: 'rip' },
  },
};

/** Things that are not abilities but follow the same standard. */
export const MOMENTS = {
  // a punch or cut that lands. k: 0 light, 1 heavy
  Hit: { stages: { hit(f, p, d, k) { f.shape('flash', { p, size: [.18, .62 + k * .7], life: .14 + k * .05, a: '#fff3e0', b: '#ff3a2a', spikes: k > .5 ? 5 : 3, solid: .3 }); f.burst({ n: 6 + k * 10 | 0, p, dir: d, spread: .8, v: [2.5, 6 + k * 4], life: [.12, .32], size: .05 + k * .02, c0: '#ffffff', c1: '#ff8a2a', tile: 'streak', stretch: 2.4, drag: 4 }); f.burst({ n: 4, p, v: [.4, 1.2], life: [.2, .4], size: .14, grow: 1.8, c0: '#ffffff', c1: '#d8d8e4', tile: 'smoke', drag: 4, cover: .4 }); if (k > .5) { f.shape('dome', { p, size: [.15, 1.2], life: .28, a: '#ffffff', b: '#ff8a5a' }); dust(f, p, .8, 9); f.gale(p, 3, .6); } } }, sounds: {} },
  Dash: { stages: { start(f, p, d) { const b = d.clone().negate(); f.shape('dust', { p: V(p.x, max(f.floor(p), SEA) + .1, p.z), size: [.2, 1.7], life: .5, a: '#ffffff', b: '#c9c9d8', solid: .5 }); dust(f, p, .7, 9); f.burst({ n: 16, p: up(p, .9), r: .5, dir: b, spread: .06, v: [2, 6], life: [.15, .32], size: .045, c0: '#ffffff', c1: '#b9d8ff', tile: 'streak', stretch: 4 }); f.gale(p, 3.4, .7); } }, sounds: {} },
  // after the player's recording: a flash and shards of light, then rings that swirl up from gold over cyan to violet, with stars rising
  'Level Up': { time: 1.5, pose: [K(0, ...NONE), K(.12, .5, .3, 1.8, .5, .3, 1.8, 0, .4, .2), K(.3, .9, 2.1, .3, .9, 2.1, .3, 0, -.32, 0), K(.8, .8, 2.2, .25, .8, 2.2, .25, 0, -.3, 0), K(1, ...NONE)],
    stages: { start(f, p, d, k, who) {
      const g = V(p.x, f.floor(p) + .08, p.z), at = who?.pos, o = at ? V() : p; f.shape('flash', { p: up(p, .9), size: [.6, 2.4], life: .24, a: '#ffffff', b: '#ffe066', spikes: 6 }); f.shape('light', { p: o, follow: at, size: [.5, .95], tall: [1, 4.4], life: .8, a: '#ffffff', b: '#ffd23a' }); f.shape('ring', { p: up(g, .02), size: [.3, 2.6], life: .7, a: '#ffffff', b: '#ffe066' }); f.shape('dome', { p: up(p, .7), size: [.5, 1.9], life: .6, a: '#ffffff', b: '#fff0a0' }); f.burst({ n: 14, p: up(g, .1), r: .9, disc: true, v: [0, .1], up: 7, life: [.35, .7], size: .12, c0: '#ffffff', c1: '#ffd23a', tile: 'shard', stretch: 3 });
      f.burst({ n: 1, p: up(g, .25), v: [0, .05], life: [1, 1.2], size: 2.6, c0: '#8a7a3a', c1: '#8a6a10' }); f.burst({ n: 1, p: up(g, .25), v: [0, .05], life: [.8, 1], size: 2.6, c0: '#3a6a90', c1: '#5a409a', delay: .6 });
      [['#fffbd0', '#ffd61e', 0, 1.7, .12], ['#fffbd0', '#ffe03a', .08, 2.3, .3], ['#fffbd0', '#ffc81e', .16, 1.2, .7], ['#e0ffff', '#26b8ff', .34, 2.5, .15], ['#e0ffff', '#3ad8f8', .42, 1.8, .45], ['#e0ffff', '#26b8ff', .5, 1.3, .9], ['#f6ecff', '#9a6aff', .7, 2.6, .2], ['#f6ecff', '#c08aff', .78, 1.9, .55], ['#f6ecff', '#a86aff', .86, 1.4, 1.05]].forEach(([a, b, t, r, y], i) => f.shape('arc', { p: up(o, y), follow: at, size: [r * .45, r], life: .66, a, b, solid: .25, delay: t, yaw: i * 2.4, spin: 6.5, tilt: (i % 2 ? 1 : -1) * .06, ease: 2.4 })); // flat rings around the feet
      for (const [c, t] of [['#ffffff', 0], ['#ffe066', .12], ['#6ae0ff', .45], ['#c08aff', .8]]) { f.burst({ n: 5, p: up(g, .2), r: 1.4, y: 1.4, v: [.1, .4], up: .9, life: [.7, 1.2], size: .5, grow: .25, c0: '#ffffff', c1: c, tile: 'star', drag: .7, g: -.4, delay: [t, t + .35] }); f.burst({ n: 9, p: up(g, .1), r: 1.5, y: 1, v: [.1, .5], up: 1.7, life: [.8, 1.5], size: .15, grow: .3, c0: '#ffffff', c1: c, tile: 'star', drag: .7, g: -.6, wander: .3, delay: [t, t + .3] }); } f.gale(p, 5, .7);
    } }, sounds: { start: 'levelup' } },
  // whoever falls turns to light, breaks into cyan shards and drifts away
  Death: { stages: {
    start(f, p) { f.shape('flash', { p: up(p, 1), size: [.4, 1.6], life: .2, a: '#ffffff', b: '#ff4a4a', spikes: 5 }); f.burst({ n: 22, p: up(p, .9), r: 1.5, y: .4, v: [0, .2], life: [.35, .6], size: .07, c0: '#2ad4ff', c1: '#ffffff', delay: [0, .25] }); },
    burst(f, p) { const c = up(p, .7); f.shape('flash', { p: c, size: [.5, 2.2], life: .22, a: '#ffffff', b: '#2ad4ff', spikes: 7 }); f.shape('dome', { p: c, size: [.3, 2.4], life: .5, a: '#ffffff', b: '#2ad4ff' }); f.shape('ring', { p: V(p.x, f.floor(p) + .1, p.z), size: [.3, 3], life: .6, a: '#d8fbff', b: '#1f8fe8' }); f.burst({ n: 46, p: c, r: .5, y: .5, v: [1.5, 5], up: 1.4, life: [.6, 1.3], size: .15, grow: .4, c0: '#ffffff', c1: '#2ad4ff', tile: 'shard', drag: 3, g: 1, spin: 9, cover: .3 }); f.burst({ n: 60, p: c, r: .6, y: .8, v: [.2, 1], up: 1.1, life: [1.3, 2.8], size: .06, grow: .15, c0: '#d8fbff', c1: '#2a9cff', drag: .8, g: -.7, wander: .5, delay: [.05, .5] }); f.gale(p, 6, .9); },
  }, sounds: { start: 'fallen', burst: 'dissolve' } },
  // the Gorilla King's special move
  'Ground Slam': { time: 1.5, pose: [K(0, ...NONE), K(.2, 2.4, .5, .9, 2.4, .5, .9, 0, -.2, .1), K(.68, 3.05, .25, .5, 3.05, .25, .5, 0, -.45, 0), K(.76, .9, .1, .05, .9, .1, .05, 0, .9, .3), K(.9, .8, .15, .1, .8, .15, .1, 0, .8, .28), K(1, ...NONE)],
    stages: { start(f, p, d, k) { f.shape('reticle', { p: V(p.x, f.floor(p) + .1, p.z), size: k, life: 1.08, a: '#ff3a24' }); f.shape('ring', { p: V(p.x, f.floor(p) + .12, p.z), size: [k, 1], life: 1, a: '#ff8a4a', b: '#ff3a24', ease: 1 }); f.burst({ n: 24, p: up(p, .2), r: k * .7, disc: true, v: [0, .2], up: 1.4, life: [.5, 1], size: .09, c0: '#8a7a62', c1: '#5a4a38', tile: 'rock', cover: 1, spin: 5, delay: [0, .5] }); },
      burst(f, p, d, k) { const g = V(p.x, f.floor(p) + .1, p.z); f.shape('flash', { p: up(g, .5), size: [.8, 3], life: .18, a: '#ffffff', b: '#ffb05a', spikes: 7 }); f.shape('crack', { p: g, size: k * .8, life: 6, a: '#ff8a3a' }); f.shape('ring', { p: up(g, .03), size: [.6, k * 1.15], life: .55, a: '#fff0d0', b: '#ff7a3a' }); f.shape('dust', { p: up(g, .06), size: [1, k * 1.3], life: 1.1, a: '#efe0c4', b: '#8a7354', solid: .95 }); f.shape('dome', { p: g, size: [.8, k * .8], life: .4, a: '#ffffff', b: '#ffb05a' }); for (let i = 0; i < 10; i++) { const a = i * .628, q = V(p.x + sin(a) * k * .6, g.y, p.z + cos(a) * k * .6); rocks(f, q, 3, 1.1); } dust(f, p, k * .5, 20, 1.5); f.gale(p, k * 2.4, 1.5); } }, sounds: { start: 'heave', burst: 'quake' } },
};
/** Everything with stages, by name. */
export const SHOW = { ...SKILLS, ...MOMENTS };
