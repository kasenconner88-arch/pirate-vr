import * as THREE from 'three';
import { ITEMS } from './data.js';
import { ground } from './island.js';
import { pulse } from './input.js';
import { sfx } from './audio.js';
// Fighting styles: real punches measured from your hands, and three abilities that cost energy and need time to recover.
const { sin, cos, min, max, abs, hypot } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = (a) => Math.atan2(sin(a), cos(a));
export const PUNCH = [['Light', 1.1], ['Normal', 1.6], ['Firm', 2.1], ['Strong', 2.7]]; // metres per second a fist must reach, chosen in the settings
const HAND_REST = .28;
export class Melee {
  constructor(world) { this.w = world; this.hands = { right: { p: V(), rest: 0 }, left: { p: V(), rest: 0 } }; this.wait = new Map(); this.jobs = []; this.bolts = []; this.rings = []; for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(.78, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.visible = false; world.own.add(m); this.rings.push(m); } }
  get style() { return ITEMS[this.w.progress.s.equipped.melee]; }
  left(a) { return this.wait.get(a.name) || 0; }
  damage(power = 1) { return Math.round(this.w.progress.damage('melee', this.style.fist * power)); }
  // ---- fists ----
  #fists(dt) {
    const { rig, pointers, combat, me, progress } = this.w, fast = PUNCH[progress.s.settings.punch][1], c = this.style.color;
    for (const p of pointers.xr) {
      const side = p.source?.handedness, h = this.hands[side]; if (!h) continue; h.rest -= dt; if (!p.grip.visible || combat.out || side === 'right' && me.sword.visible) { h.on = false; continue; }
      const now = rig.worldToLocal(p.grip.getWorldPosition(V())), v = V().subVectors(now, h.p), speed = h.on ? v.length() / dt : 0; // in the play space, so running does not count as a punch
      if (speed > fast && speed < 30 && h.rest <= 0) { const a = rig.localToWorld(h.p.clone()), b = rig.localToWorld(now.clone()), dir = V().subVectors(b, a); if (this.style.glow) combat.spark(b, .3, c); hit: for (const e of combat.bandits) { if (e.gone || e.downed || dir.x * (e.pos.x - me.pos.x) + dir.z * (e.pos.z - me.pos.z) <= 0) continue; for (let i = 0; i <= 3; i++) { const q = a.clone().lerp(b, i / 3); if (q.y > e.pos.y + .2 && q.y < e.pos.y + 1.9 * e.scale && hypot(q.x - e.pos.x, q.z - e.pos.z) < .36) { h.rest = HAND_REST; combat.strike(e, Math.round(this.damage() * min(1.6, .7 + speed * .15)), q, { color: c, fist: true }); pulse(p, .8, 55); break hit; } } } }
      h.p.copy(now); h.on = true;
    }
  }
  // ---- abilities ----
  #facing() { const { me, renderer, camera, yaw } = this.w; return renderer.xr.isPresenting ? new THREE.Euler().setFromQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()), 'YXZ').y : (me.yaw = yaw); }
  #ring(size, color) { const r = this.rings.find(m => !m.visible) || this.rings[0], p = this.w.me.pos; r.position.set(p.x, p.y + .12, p.z); r.t = 0; r.size = size; r.material.color.set(color); r.visible = true; }
  #around(test, damage) { const { combat, me } = this.w; for (const e of combat.bandits) { if (e.gone || e.downed) continue; const dx = e.pos.x - me.pos.x, dz = e.pos.z - me.pos.z; if (test(hypot(dx, dz), dx, dz, e)) combat.strike(e, damage, V(e.pos.x, e.pos.y + 1.1, e.pos.z), { color: this.style.color, force: true }); } }
  /** Uses ability 0, 1 or 2. Returns null when it starts, or the reason why not. */
  cast(i) {
    const w = this.w, { combat, me, progress } = w, st = this.style, a = st.abilities[i]; if (combat.out) return 'Not now'; if (this.left(a) > 0) return `${a.name}: ${Math.ceil(this.left(a))} s`; if (combat.energy < a.energy) return 'Not enough energy';
    combat.energy -= a.energy; combat.tired = 0; this.wait.set(a.name, progress.cooldown(a.cooldown)); const dmg = this.damage(a.power), yaw = this.#facing(), dir = V(-sin(yaw), 0, -cos(yaw)), c = st.color; w.pointers.xr.forEach(p => pulse(p, .7, 120)); sfx.cast(a.shape, !!st.glow);
    if (a.shape === 'cone') for (let n = 0; n < a.hits; n++) this.jobs.push({ t: .06 + n * .13, run: () => { me.punch(.24); sfx.swing(.7); const y = this.#facing(), d = V(-sin(y), 0, -cos(y)); for (const s of [.7, 1.3, 1.9]) combat.spark(V(me.pos.x + d.x * s + (Math.random() - .5) * .5, me.pos.y + 1.1 + (Math.random() - .5) * .5, me.pos.z + d.z * s + (Math.random() - .5) * .5), .7, c); this.#around((l, x, z) => l < a.range && abs(wrap(Math.atan2(-x, -z) - y)) < .85, dmg); } });
    if (a.shape === 'slam') { me.dipV -= 2.6; this.jobs.push({ t: .16, run: () => { this.#ring(a.range, c); for (let k = 0; k < 7; k++) combat.spark(V(me.pos.x + sin(k * .9) * a.range * .7, me.pos.y + .4, me.pos.z + cos(k * .9) * a.range * .7), 1.5, c); this.#around(l => l < a.range, dmg); } }); }
    if (a.shape === 'dash') { w.dash = { x: dir.x, z: dir.z, t: .24, v: a.range / .24 }; const hit = new Set(); for (let k = 0; k <= 6; k++) this.jobs.push({ t: k * .04, run: () => { combat.spark(V(me.pos.x, me.pos.y + .5, me.pos.z), 1.4, c); this.#around((l, x, z, e) => l < 1.4 && !hit.has(e) && hit.add(e), dmg); } }); }
    if (a.shape === 'bolt') { me.punch(.34); const from = V(me.pos.x + dir.x * .5, me.pos.y + 1.2, me.pos.z + dir.z * .5), hand = w.renderer.xr.isPresenting && w.pointers.xr.find(p => p.source?.handedness === 'right'); if (hand) { hand.node.getWorldPosition(from); dir.set(0, 0, -1).transformDirection(hand.node.matrixWorld); } this.bolts.push({ p: from, dir, left: a.range, size: a.size, dmg, hit: new Set(), next: 0 }); }
    return null;
  }
  update(dt, xr) {
    if (xr) this.#fists(dt); const { combat } = this.w; for (const [k, t] of this.wait) t > dt ? this.wait.set(k, t - dt) : this.wait.delete(k);
    for (const j of this.jobs) if ((j.t -= dt) <= 0) j.run(); this.jobs = this.jobs.filter(j => j.t > 0); if (combat.out) this.jobs = [];
    for (const b of this.bolts) { const s = min(b.left, 13 * dt); b.p.addScaledVector(b.dir, s); b.left -= s; if ((b.next -= dt) <= 0) { b.next = .03; combat.spark(b.p, b.size * 2, this.style.color); } if (b.p.y < ground(b.p.x, b.p.z, b.p.y)) b.left = 0; for (const e of combat.bandits) if (!e.gone && !e.downed && !b.hit.has(e) && hypot(e.pos.x - b.p.x, e.pos.z - b.p.z) < b.size + .3 && b.p.y > e.pos.y - .2 && b.p.y < e.pos.y + 2.2) { b.hit.add(e); combat.strike(e, b.dmg, b.p.clone(), { color: this.style.color, force: true }); } } this.bolts = this.bolts.filter(b => b.left > 0);
    for (const r of this.rings) if (r.visible) { r.t += dt * 2.6; r.visible = r.t < 1; r.scale.setScalar(max(.05, r.size * (1 - (1 - r.t) ** 3))); r.material.opacity = (1 - r.t) * .9; }
  }
}
