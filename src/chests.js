import * as THREE from 'three';
import { Batch, box, at } from './island.js';
import { glow } from './environment.js';
import { CHEST } from './data.js';
import { pulse } from './input.js';
import { sfx } from './audio.js';
// Silver Chests, after the player's recording: touch one and its lid flies off, gold spurts out, and a little later it goes up in a white puff. Every chest is back CHEST.wait seconds later, always in the same place.
const { sin, cos, PI, min, max, hypot, floor, random } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const BAND = '#d9dde8', WOOD = '#8a2430', DARK = '#5c1420';
let parts; // shared by every chest: body, lid, treasure, coin
function models() {
  const L = () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), mats = { solid: L(), smooth: L(), glass: new THREE.MeshBasicMaterial({ vertexColors: true }) }, build = (fn) => { const B = new Batch(), g = new THREE.Group(); fn((k, geo, x, y, z, c, ...r) => B.add(k, geo, at(x + 20, y, z + 20, ...r), c)); B.build(mats, g); g.children.forEach(m => { m.geometry.translate(-20, 0, -20); m.castShadow = false; }); return g; };
  const half = (r, w) => new THREE.CylinderGeometry(r, r, w, 14, 1, false, 0, PI).rotateZ(PI / 2);
  return parts = {
    body: build((b) => { b('solid', box(1.06, .06, .66), 0, .03, 0, DARK); for (const s of [-1, 1]) { b('solid', box(1.06, .48, .05), 0, .27, s * .305, WOOD); b('solid', box(.05, .48, .62), s * .505, .27, 0, WOOD); for (const x of [-.5, -.18, .18, .5]) b('smooth', box(.09, .52, .035), x, .27, s * .335, BAND); b('smooth', box(1.1, .08, .035), 0, .05, s * .335, BAND); b('smooth', box(1.1, .07, .05), 0, .5, s * .33, BAND); b('smooth', box(.05, .07, .7), s * .53, .5, 0, BAND); b('smooth', box(.035, .5, .09), s * .535, .27, 0, BAND); b('smooth', new THREE.TorusGeometry(.09, .02, 6, 12), s * .57, .3, 0, '#aab0c0', PI / 2); } b('smooth', box(.2, .2, .05), 0, .43, .355, '#f3f5fb'); b('glass', box(.05, .09, .02), 0, .42, .385, '#2a2230'); }),
    lid: build((b) => { b('solid', half(.33, 1.06), 0, 0, 0, WOOD); for (const x of [-.5, -.18, .18, .5]) b('smooth', half(.35, .09), x, 0, 0, BAND); for (const s of [-1, 1]) b('smooth', box(1.1, .07, .05), 0, .02, s * .335, BAND); b('smooth', box(.16, .14, .05), 0, .03, .365, '#f3f5fb'); }),
    gold: build((b) => { let k = 1; const r = () => (k = (k * 16807) % 2147483647) / 2147483647; b('glass', box(.95, .1, .55), 0, .34, 0, '#d8901c'); for (let i = 0; i < 46; i++) b('glass', new THREE.CylinderGeometry(.055, .055, .016, 9), (r() - .5) * .84, .38 + r() * .13, (r() - .5) * .46, i % 3 ? '#ffd23a' : '#fff09a', r() * 6, r() - .5, r() - .5); }),
    coin: new THREE.CylinderGeometry(.05, .05, .014, 10).rotateX(PI / 2), metal: new THREE.MeshBasicMaterial({ color: '#ffd84a' }),
  };
}
export class Chests {
  /** isles: { rookie: { chests: [{ x, y, z, r, box }] }, ... } */
  constructor(world, isles) {
    const { body, lid, gold, coin, metal } = parts || models(); this.w = world; this.saved = world.progress.s.chests;
    this.list = Object.entries(isles).flatMap(([isle, i]) => i.chests.map((c, n) => { const g = new THREE.Group(), o = { ...c, id: isle + n, g, lid: lid.clone(), gold: gold.clone(), shine: glow(1.5, '#ffffff', .4), t: null }; g.position.set(c.x, c.y, c.z); g.rotation.y = c.r; o.shine.position.y = .5; g.add(body.clone(), o.lid, o.gold, o.shine); world.own.add(g); o.solid = [c.box.y0, c.box.y1]; this.#reset(o); return o; }));
    this.coins = new THREE.InstancedMesh(coin, metal, 60); this.coins.frustumCulled = false; this.coins.instanceMatrix.array.fill(0); this.fall = []; this.M = new THREE.Matrix4(); world.own.add(this.coins);
  }
  #reset(o) { o.t = null; o.lid.position.set(0, .54, 0); o.lid.rotation.set(0, 0, 0); o.gold.visible = false; o.shine.material.color.set('#ffffff'); this.#show(o, true); }
  #show(o, on) { o.here = on; o.g.visible = on; o.box.y0 = on ? o.solid[0] : 1e9; o.box.y1 = on ? o.solid[1] : -1e9; }
  open(o) {
    const { progress, traces, pointers } = this.w; o.t = 0; o.out = 0; this.saved[o.id] = Date.now() + CHEST.wait * 1000; progress.gain(0, CHEST.min + floor(random() * (CHEST.max - CHEST.min + 1))); o.gold.visible = true; sfx.chest(o); traces.puff(V(o.x, o.y + .5, o.z), 1); pointers.xr.forEach(p => pulse(p, .6, 90));
  }
  update(dt) {
    const p = this.w.pos, now = Date.now();
    for (const o of this.list) {
      const d = hypot(p.x - o.x, p.z - o.z); if (!o.here) { if (now >= (this.saved[o.id] || 0)) { this.#reset(o); if (d < 60) puff(this.w, o); } continue; } if (o.t === null && now < (this.saved[o.id] || 0)) { this.#show(o, false); continue; } o.g.visible = d < 90;
      if (o.t === null) { o.shine.material.opacity = .28 + .14 * sin(this.w.t * 3 + o.x); if (d < 1.35 && Math.abs(p.y - o.y) < 1.4 && !this.w.combat.out) this.open(o); continue; }
      const t = o.t += dt, L = o.lid, back = min(t, 1.05); // the lid spins up and back and lands behind the chest
      L.position.set(0, max(.06, .54 + 5.2 * back - 6 * back * back), -1.15 * back); L.rotation.x = -back / 1.05 * PI * 3; o.shine.material.color.set('#ffc93a'); o.shine.material.opacity = .75 * min(1, t * 8) * (1 - min(1, max(0, t - 2.2)));
      while (t < 1.9 && o.out < t * 15) { o.out++; const a = random() * 6.28, s = .5 + random() * .9; this.fall.push({ p: V(o.x + sin(a) * .2, o.y + .5, o.z + cos(a) * .2), v: V(sin(a) * s, 3 + random() * 1.6, cos(a) * s), t: 0, r: random() * 6, y: o.y }); if (this.fall.length > 60) this.fall.shift(); }
      if (t > 3) { puff(this.w, o); sfx.poof(o); this.#show(o, false); }
    }
    if (!this.fall.length && !this.busy) return; this.busy = this.fall.length > 0; this.fall = this.fall.filter(c => (c.t += dt) < 1.8); this.coins.instanceMatrix.array.fill(0);
    this.fall.forEach((c, i) => { c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt); if (c.p.y < c.y + .05) { c.p.y = c.y + .05; c.v.multiplyScalar(.5); c.v.y = Math.abs(c.v.y) * .7; } const k = min(1, (1.8 - c.t) * 4); this.M.makeRotationFromEuler(new THREE.Euler(c.t * 9 + c.r, c.r, c.t * 6)).scale(V(k, k, k)).setPosition(c.p); this.coins.setMatrixAt(i, this.M); }); this.coins.instanceMatrix.needsUpdate = true;
  }
  /** The models stay for the next visit; walls go back to where they were. */
  dispose() { for (const o of this.list) { [o.box.y0, o.box.y1] = o.solid; o.g.removeFromParent(); o.shine.material.dispose(); } this.coins.removeFromParent(); this.coins.dispose(); }
}
const puff = (w, o) => w.traces.puff(V(o.x, o.y + .4, o.z), 1.4);
