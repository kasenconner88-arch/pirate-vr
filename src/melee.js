import * as THREE from 'three';
import { ITEMS, M1 } from './data.js';
import { SHOW } from './skills.js';
import { ground, canStand, roofAt } from './island.js';
import { toon } from './character.js';
import { glow } from './environment.js';
import { Fx } from './fx.js';
import { girth } from './combat.js';
import { pulse } from './input.js';
import { sfx } from './audio.js';
// Fighting styles: real punches measured from your hands, and four abilities that cost energy and need time to recover.
const { sin, cos, min, max, abs, hypot } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = (a) => Math.atan2(sin(a), cos(a));
export const PUNCH = [['Light', 1.1], ['Normal', 1.6], ['Firm', 2.1], ['Strong', 2.7]]; // metres per second a fist must reach, chosen in the settings
const HAND_REST = .28, UP = V(0, 1, 0);
function rocket() { const g = new THREE.Group(), grey = toon('#8d929c'), red = toon('#d8452f'); g.add(new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .38, 14), grey), new THREE.Mesh(new THREE.ConeGeometry(.09, .2, 14).translate(0, .29, 0), red)); for (let i = 0; i < 4; i++) g.add(new THREE.Mesh(new THREE.BoxGeometry(.13, .14, .014).translate(.12, -.15, 0).rotateY(i * Math.PI / 2), red)); const f = glow(.5, '#ffb04a', .9); f.position.y = -.3; g.add(f); g.visible = false; return g; } // points up
/** A blade of wind: a crescent that flies along +Z. */
const crescent = () => { const p = [], n = 14; for (let i = 0; i < n; i++) for (const [a, k] of [[i, 0], [i, 1], [i + 1, 1], [i, 0], [i + 1, 1], [i + 1, 0]]) { const t = a / n * 2 - 1, w = .3 * (1 - t * t); p.push(t, 0, -.55 * t * t + (k ? w : -w * .35)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#c9fff0', transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })), core = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .7, depthWrite: false, side: THREE.DoubleSide })); core.scale.set(.86, 1, .45); core.position.set(0, .01, .06); m.add(core); m.visible = false; return m; };
export class Melee {
  constructor(world) { this.w = world; this.hands = { right: { p: V(), rest: 0 }, left: { p: V(), rest: 0 } }; this.wait = new Map(); this.jobs = []; this.bolts = []; this.rockets = [0, 1, 2, 3, 4, 5].map(rocket); this.winds = Array.from({ length: 12 }, crescent); this.held = null; world.own.add(...this.rockets, ...this.winds); this.fx = new Fx(world.own); this.blows = 0; this.lastBlow = this.free = -9; }
  /** Shows one stage of a move from skills.js, with its sound and, at the start, its pose. mine: false when it came from another player. */
  show(name, stage, p, d = V(0, 0, 1), k = 0, who = this.w.me, mine = true) {
    const s = SHOW[name]; s.stages[stage](this.fx, p, d, k, who); if (s.sounds?.[stage]) sfx.skill(s.sounds[stage], p); if (stage === 'start' && s.pose) who?.perform(s); if (name === 'Death' && stage === 'burst' && who) who.faded = true;
    if (stage === 'burst' || stage === 'final') this.w.shake = max(this.w.shake || 0, .3 / (1 + hypot(p.x - this.w.pos.x, p.z - this.w.pos.z) / 6)); if (mine) this.w.net.show(name, stage, p, d, k);
  }
  // ---- the rhythm of blows ----
  /** Counts one blow of a combo. Returns which one it is, or -1 while you recover from the last. */
  blow(size = M1.string) { const t = this.w.t; if (t < this.free) return -1; if (t - this.lastBlow > M1.reset) this.blows = 0; this.lastBlow = t; const n = this.blows; this.blows = (n + 1) % size; if (n === size - 1) this.free = t + M1.lag; return n; }
  /** What blow n does: only the last one throws back, and only fruits and swords hold an enemy in place. */
  force(n, sword) { const last = n === (sword ? M1.sword : M1.string) - 1; return { push: last ? M1.shove : .6, stun: sword || this.style.price ? M1.stun : 0, heavy: last }; }
  get style() { return ITEMS[this.w.progress.s.equipped.melee]; }
  left(a) { return this.wait.get(a.name) || 0; }
  /** Without power: a punch, which grows with Melee. With it: a fruit's move, which grows with Fruit. */
  damage(power) { return Math.round(power === undefined ? this.w.progress.damage('melee', this.style.fist) : this.w.progress.damage('fruit', this.style.fist * power)); }
  // ---- fists ----
  #fists(dt) {
    const { rig, pointers, combat, me, progress } = this.w, fast = PUNCH[progress.s.settings.punch][1], c = this.style.color;
    for (const p of pointers.xr) {
      const side = p.source?.handedness, h = this.hands[side]; if (!h) continue; h.rest -= dt; if (!p.grip.visible || combat.out || side === 'right' && me.sword.visible) { h.on = false; continue; }
      const now = rig.worldToLocal(p.grip.getWorldPosition(V())), v = V().subVectors(now, h.p), speed = h.on ? v.length() / dt : 0; // in the play space, so running does not count as a punch
      if (speed > fast && speed < 30 && h.rest <= 0) { const a = rig.localToWorld(h.p.clone()), b = rig.localToWorld(now.clone()), dir = V().subVectors(b, a); if (this.style.glow) this.fx.burst({ n: 3, p: b, r: .06, v: [0, .4], up: .5, life: [.15, .35], size: .16, c0: '#fff0b0', c1: this.style.glow, tile: 'flame' }); if (!(h.air > this.w.t)) { h.air = this.w.t + .22; sfx.swing(min(1.2, speed / 4), b); } hit: for (const e of combat.bandits) { if (e.gone || e.downed || dir.x * (e.pos.x - me.pos.x) + dir.z * (e.pos.z - me.pos.z) <= 0) continue; for (let i = 0; i <= 3; i++) { const q = a.clone().lerp(b, i / 3); if (q.y > e.pos.y + .2 && q.y < e.pos.y + 1.9 * e.scale && hypot(q.x - e.pos.x, q.z - e.pos.z) < .36 + girth(e)) { const n = this.blow(); if (n < 0) break hit; const f = this.force(n); h.rest = HAND_REST; combat.strike(e, this.damage(), q, { color: c, fist: true, ...f }); pulse(p, f.heavy ? 1 : .7, f.heavy ? 130 : 55); break hit; } } } }
      h.p.copy(now); h.on = true;
    }
  }
  // ---- abilities ----
  #facing() { const { me, renderer, camera, yaw } = this.w; return renderer.xr.isPresenting ? new THREE.Euler().setFromQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()), 'YXZ').y : (me.yaw = yaw); }
  /** Where the right hand (or, on a computer, the view) points: a level direction and how far away it meets the ground. */
  #aim(range) { const { me, renderer, pointers } = this.w, hand = renderer.xr.isPresenting && pointers.xr.find(p => p.source?.handedness === 'right'); if (!hand) { const y = this.#facing(); return { dir: V(-sin(y), 0, -cos(y)), dist: range * .6 }; } const o = hand.node.getWorldPosition(V()), d = V(0, 0, -1).transformDirection(hand.node.matrixWorld), flat = hypot(d.x, d.z) || 1; return { dir: V(d.x / flat, 0, d.z / flat), dist: d.y < -.05 ? min(range, max(3, (o.y - me.pos.y) / -d.y * flat)) : range }; }
  /** An explosion that hurts and throws everyone near it. */
  #blast(p, a, dmg) { const { combat } = this.w; this.show(a.name, 'burst', p); for (const e of combat.bandits) if (!e.gone && !e.downed && hypot(e.pos.x - p.x, e.pos.z - p.z) < a.size + girth(e) && abs(e.pos.y - p.y) < 2.5) combat.strike(e, dmg, V(e.pos.x, e.pos.y + 1.1, e.pos.z), { color: this.style.color, force: true, quiet: true, from: p, push: a.push, stun: a.stun }); }
  #launch(p, dir, o) { const mesh = this.rockets.find(m => !m.visible) || this.rockets[0]; mesh.visible = true; this.bolts.push({ p, dir, hit: new Set(), next: 0, size: .35, mesh, ...o }); }
  /** A blade of wind thrown where you point. */
  #wind(a, { stage = 'shot', size = a.size, power = 1, push = a.push, stun = a.stun, roll = 0, turn = 0 }) {
    const { me, renderer, pointers } = this.w, hand = renderer.xr.isPresenting && pointers.xr.find(p => p.source?.handedness === 'right'), y = this.#facing(), dir = V(-sin(y), 0, -cos(y)), p = V(me.pos.x + dir.x * .6, me.pos.y + 1.15, me.pos.z + dir.z * .6); if (hand) { hand.node.getWorldPosition(p); dir.set(0, 0, -1).transformDirection(hand.node.matrixWorld); }
    const mesh = this.winds.find(m => !m.visible) || this.winds[0]; mesh.visible = true; mesh.scale.setScalar(size); for (const m of [mesh, mesh.children[0]]) m.material.color.set(m === mesh ? SHOW[a.name].palette.mid : '#ffffff'); this.show(a.name, stage, p, dir); this.bolts.push({ a, p, dir: dir.applyAxisAngle(UP, turn), left: a.range, speed: 19, size, roll, wind: true, mesh, dmg: this.damage(a.power * power), push, stun, hit: new Set(), next: 0 });
  }
  get busy() { return this.jobs.length > 0; }
  #around(test, a, damage, how) { const { combat, me } = this.w; for (const e of combat.bandits) { if (e.gone || e.downed) continue; const dx = e.pos.x - me.pos.x, dz = e.pos.z - me.pos.z; if (test(hypot(dx, dz) - girth(e), dx, dz, e)) combat.strike(e, damage, V(e.pos.x, e.pos.y + 1.1, e.pos.z), { color: this.style.color, force: true, skill: a.name, push: a.push, stun: a.stun, ...how }); } }
  /** A finger on the button: moves that can be held wait for release(). Returns null, or the reason why not. */
  press(i) { const a = this.style.abilities[i]; if (!a?.hold) return this.cast(i); const no = this.#why(a) || (this.w.combat.empty || this.w.combat.energy < a.energy ? 'Not enough energy' : null); if (!no) this.held = { i, a, t: 0 }; return no; }
  release() { const h = this.held; this.held = null; return h && h.a === this.style.abilities[h.i] ? this.cast(h.i, min(1, h.t / h.a.hold)) : null; }
  #why(a) {
    const { combat, me, progress, leap } = this.w; if (combat.out || leap) return 'Not now'; if (a.mastery > progress.mastery(progress.s.equipped.melee)) return `${a.name} needs mastery ${a.mastery}`; if (this.left(a) > 0) return `${a.name}: ${Math.ceil(this.left(a))} s`; if (['airstrike', 'leap', 'fly'].includes(a.shape) && roofAt(me.pos.x, me.pos.z)) return 'The ceiling is too low'; return null;
  }
  /** Uses ability 0 to 3. held: how long the button was held, 0 to 1. Returns null when it starts, or the reason why not. */
  cast(i, held = 0) {
    const w = this.w, { combat, me, progress } = w, st = this.style, a = st.abilities[i]; if (!a) return null; /* bare fists have no moves */ if (a.shape === 'fly' && w.fly && !combat.out) { w.land(); return null; } const no = this.#why(a); if (no) return no; if (!combat.spend(a.energy)) return 'Not enough energy';
    this.wait.set(a.name, progress.cooldown(a.cooldown)); const dmg = this.damage(a.power), yaw = this.#facing(), dir = V(-sin(yaw), 0, -cos(yaw)), xr = w.renderer.xr.isPresenting, n = a.name, later = (t, run) => this.jobs.push({ t, run }); w.pointers.xr.forEach(p => pulse(p, .7, 120));
    // where a throw starts and flies: from your right hand, or on a computer from in front of your chest
    const throwing = () => { const hand = xr && w.pointers.xr.find(p => p.source?.handedness === 'right'), y = this.#facing(), d = V(-sin(y), 0, -cos(y)), from = V(me.pos.x + d.x * .6, me.pos.y + 1.25, me.pos.z + d.z * .6); if (hand) { hand.node.getWorldPosition(from); d.set(0, 0, -1).transformDirection(hand.node.matrixWorld); } return [from, d]; };
    this.show(n, 'start', me.pos.clone(), dir);
    if (a.shape === 'cone') { for (let k = 0; k < a.hits; k++) later(.06 + k * .13, () => { const y = this.#facing(), d = V(-sin(y), 0, -cos(y)); this.show(n, 'shot', me.pos.clone(), d, k); this.#around((l, x, z) => l < a.range && abs(wrap(Math.atan2(-x, -z) - y)) < .85, a, dmg, { push: k === a.hits - 1 ? 6 : .8 }); }); later(.12 + a.hits * .13, () => this.show(n, 'end', me.pos.clone(), dir)); }
    if (a.shape === 'slam') { me.dipV -= 2.6; later(.3, () => { me.dipV -= 1.5; this.show(n, 'burst', me.pos.clone()); this.#around(l => l < a.range, a, dmg); w.pointers.xr.forEach(p => pulse(p, 1, 180)); }); later(.75, () => this.show(n, 'end', me.pos.clone())); }
    if (a.shape === 'dash') { w.dash = { x: dir.x, z: dir.z, t: .24, v: a.range / .24 }; const hit = new Set(); for (let k = 0; k <= 6; k++) later(k * .04, () => { this.show(n, 'trail', me.pos.clone(), dir); this.#around((l, x, z, e) => l < 1.4 && !hit.has(e) && hit.add(e), a, dmg); }); later(.27, () => this.show(n, 'end', me.pos.clone(), dir)); }
    if (a.shape === 'bolt') later(.36, () => { const [p, d] = throwing(); this.show(n, 'shot', p, d); this.bolts.push({ a, p, dir: d, left: a.range, size: a.size, dmg, push: a.push, stun: a.stun, hit: new Set(), next: 0 }); });
    if (a.shape === 'rocket') { later(.2, () => { const [p, d] = throwing(); this.#launch(p, d, { a, left: a.range, speed: 17, seek: true, blast: a, dmg }); w.pointers.xr.forEach(q => pulse(q, 1, 90)); }); }
    if (a.shape === 'airstrike') { const { dir: d, dist } = this.#aim(a.range), first = max(2.5, dist - 4.4); for (let k = 0; k < a.hits; k++) { const p = me.pos.clone().addScaledVector(d, first + k * 2.2); p.y = ground(p.x, p.z, p.y + 2); later(.2 + k * .16, () => this.show(n, 'mark', p)); later(.55 + k * .16, () => this.#launch(V(p.x, p.y + 13, p.z), V(0, -1, 0), { a, left: 13, speed: 30, blast: a, dmg })); } }
    if (a.shape === 'leap') { const { dir: d, dist } = this.#aim(a.range), to = me.pos.clone(); for (let s = dist; s > 0; s -= .5) { const x = me.pos.x + d.x * s, z = me.pos.z + d.z * s; if (canStand(x, z, 99) && !roofAt(x, z)) { to.set(x, ground(x, z, me.pos.y + 2), z); break; } } w.dash = w.fly = null; w.leap = { from: me.pos.clone(), to, t: 0, time: 1, up: 6, land: () => { this.#blast(V(to.x, to.y + .3, to.z), a, dmg); w.pointers.xr.forEach(p => pulse(p, 1, 260)); } }; me.jump(); for (let k = 1; k < 34; k++) later(k * .03, () => { if (w.leap) this.show(n, 'trail', me.pos.clone(), undefined, 0, me, k % 5 === 0); }); }
    if (a.shape === 'blades') { me.whirl = 0; for (let k = 0; k < a.hits; k++) later(.05 + k * .1, () => this.#wind(a, { power: 1 + .8 * held, stun: a.stun * (1 + 2 * held), size: a.size * (1 + .5 * held), roll: (k % 3 - 1) * .5, turn: (k - (a.hits - 1) / 2) * .05 })); }
    if (a.shape === 'slasher') { for (let k = 0; k < a.hits; k++) later(.05 + k * .1, () => this.#wind(a, { push: .5, roll: k % 2 ? .7 : -.7 })); later(.92, () => { this.#wind(a, { stage: 'final', power: a.last / a.power, size: a.size * 2.4 }); w.pointers.xr.forEach(p => pulse(p, 1, 160)); }); }
    if (a.shape === 'tornado') { const T = .8, { dir: d } = this.#aim(a.range), next = new Map(); w.dash = { x: d.x, z: d.z, t: T, v: a.range / T, level: true }; me.whirl = 2; for (let k = 0; k <= 16; k++) later(k * T / 16, () => { if (k % 2 === 0) this.show(n, 'trail', me.pos.clone(), d, 0, me, k % 4 === 0); this.#around((l, x, z, e) => { const [from, i] = next.get(e) || [0, 0]; if (l > a.size || k < from || i >= a.hits) return false; next.set(e, [k + 3, i + 1]); return true; }, a, dmg); if (k === 16) { me.whirl = 0; this.show(n, 'end', me.pos.clone(), d); } }); }
    if (a.shape === 'fly') { w.fly = { t: a.slow ? 1 : 0, slow: a.slow, name: n }; if (a.slow) me.whirl = 3; w.dash = null; w.air = true; me.jump(); }
    return null;
  }
  update(dt, xr) {
    if (xr) this.#fists(dt); const { combat } = this.w; for (const [k, t] of this.wait) t > dt ? this.wait.set(k, t - dt) : this.wait.delete(k);
    for (const j of this.jobs) if ((j.t -= dt) <= 0) j.run(); this.jobs = this.jobs.filter(j => j.t > 0); if (combat.out) { this.jobs = []; this.held = null; this.w.me.whirl = 0; }
    if (this.held) { const h = this.held, { me } = this.w; if (this.w.menu.open || h.a !== this.style.abilities[h.i]) { this.held = null; me.whirl = 0; } else { h.t += dt; me.whirl = 1; const k = min(1, h.t / h.a.hold); if ((h.next = (h.next || 0) - dt) <= 0) { h.next = .11 - .04 * k; this.show(h.a.name, 'charge', me.pos.clone(), undefined, k); this.w.pointers.xr.forEach(p => pulse(p, .15 + .5 * k, 40)); } } }
    for (const b of this.bolts) { if (b.seek) { let best = .9, to = null; for (const e of combat.bandits) { if (e.gone || e.downed) continue; const v = V(e.pos.x, e.pos.y + 1.1, e.pos.z).sub(b.p), l = v.length(); if (l < 14 && v.divideScalar(l).dot(b.dir) > best) { best = v.dot(b.dir); to = v; } } if (to) b.dir.lerp(to, min(1, 4 * dt)).normalize(); } /* slight aim assist: only for someone already near the line */ const s = min(b.left, (b.speed || 13) * dt); b.p.addScaledVector(b.dir, s); b.left -= s; if ((b.next -= dt) <= 0) { b.next = b.wind ? .06 : .035; b.sent = (b.sent || 0) + 1; this.show(b.a.name, 'trail', b.p.clone(), b.dir, b.size, null, b.sent % 3 === 1); } if (b.mesh) { b.mesh.position.copy(b.p); if (b.wind) { b.mesh.lookAt(V().addVectors(b.p, b.dir)); b.mesh.rotateZ(b.roll); } else b.mesh.quaternion.setFromUnitVectors(UP, b.dir); } if (b.p.y < ground(b.p.x, b.p.z, b.p.y)) b.left = 0; for (const e of combat.bandits) if (!e.gone && !e.downed && !b.hit.has(e) && hypot(e.pos.x - b.p.x, e.pos.z - b.p.z) < b.size + .3 + girth(e) && b.p.y > e.pos.y - .2 && b.p.y < e.pos.y + 2.2 * max(1, e.scale)) { b.hit.add(e); if (b.blast) { b.left = 0; break; } combat.strike(e, b.dmg, b.p.clone(), { color: this.style.color, force: true, skill: b.a.name, k: b.size, push: b.push, stun: b.stun }); } } for (const b of this.bolts) if (b.left <= 0) { if (b.mesh) b.mesh.visible = false; if (b.blast) this.#blast(b.p, b.blast, b.dmg); else if (SHOW[b.a.name].stages.burst) this.show(b.a.name, 'burst', b.p); } this.bolts = this.bolts.filter(b => b.left > 0);
    this.fx.update(dt, this.w.camera);
  }
  dispose() { this.fx.dispose(); }
}
