import * as THREE from 'three';
import { glow } from './environment.js';
import { ground, collide, ARENA } from './island.js';
import { pulse } from './input.js';
import { sfx } from './audio.js';
// The bandit field: bandits wander until you step in, then chase, wind up and cut. Your sword hurts them, theirs hurt you.
const { sin, cos, PI, abs, min, max, hypot, exp, random } = Math, wrap = (a) => Math.atan2(sin(a), cos(a)), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const HP = 100, BANDIT_HP = 60, HIT = 12; const REACH = 1.75, CUT = 1.15, FAST = 2.2; // FAST: metres per second the blade tip needs, so resting it on someone does nothing
const inField = (p, edge) => hypot(p.x - ARENA.x, p.z - ARENA.z) < ARENA.r + edge;
const bar = (w, h, order) => { const s = [['#14121c', .03], ['#f0483e', 0]].map(([color, pad], i) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ color, depthWrite: false, depthTest: order < 900, transparent: true, toneMapped: false })); o.scale.set(w + pad * w, h * (i ? 1 : 1.5), 1); o.renderOrder = order + i; return o; }), g = new THREE.Group(); g.add(...s); g.set = (k) => { s[1].visible = k > .005; s[1].scale.x = w * k; s[1].center.x = .5 / max(k, .005); }; return g; };
export class Combat {
  constructor(world, bandits) {
    this.w = world; this.bandits = bandits; this.hp = HP; this.calm = 9; this.out = false; this.red = 0; this.tip = V(); this.base = V(); this.held = false; this.sparks = [];
    for (const a of bandits) { a.life = bar(.8, .07, 5); a.life.position.y = 2.32; a.root.add(a.life); this.#reset(a); }
    this.life = bar(.3, .016, 950); this.life.position.set(0, -.27, -.8);
    // red at the edge of the view when you are hurt
    this.edge = new THREE.Mesh(new THREE.SphereGeometry(.38, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform float k;void main(){gl_FragColor=vec4(.75,.03,.05,k*smoothstep(.93,.68,-normalize(p).z));}' })); this.edge.renderOrder = 940; this.edge.frustumCulled = false; world.camera.add(this.life, this.edge);
    for (let i = 0; i < 4; i++) { const s = glow(1, '#fff2c4', 1); s.visible = false; world.own.add(s); this.sparks.push(s); }
  }
  #reset(a) { const h = a.home0; a.place(h.x, ground(h.x, h.z, 0), h.z, h.yaw); a.downed = a.gone = false; a.fall = 0; a.swing = null; a.hp = BANDIT_HP; a.mode = 'wander'; a.wait = random() * 3; a.goal = null; a.rest = 1; a.stun = a.safe = 0; a.push = V(); }
  #spark(p, size) { const s = this.sparks.find(q => !q.visible) || this.sparks[0]; s.position.copy(p); s.t = 0; s.size = size; s.visible = true; }
  // ---- your sword ----
  #blade(dt, xr) {
    const { me, rig } = this.w, up = me.sword.visible && !this.out, sw = me.swing;
    if (!xr) { this.held = false; if (!up || !sw || sw.done || sw.t < .19) return; sw.done = true; for (const a of this.bandits) { const dx = a.pos.x - me.pos.x, dz = a.pos.z - me.pos.z, d = hypot(dx, dz); if (d < REACH + .25 && abs(a.pos.y - me.pos.y) < 1.2 && abs(wrap(Math.atan2(-dx, -dz) - me.yaw)) < 1.2) this.strike(a, 20, V(a.pos.x - dx / (d || 1) * .2, a.pos.y + 1.15, a.pos.z - dz / (d || 1) * .2)); } return; }
    if (!up) { this.held = false; return; }
    // measured inside the play space, so running or snap turning with the blade held out is not a cut
    const tip = rig.worldToLocal(me.sword.localToWorld(me.sword.tip.clone())), base = rig.worldToLocal(me.sword.localToWorld(me.sword.base.clone())), speed = this.held ? tip.distanceTo(this.tip) / dt : 0;
    if (speed > FAST && speed < 40) for (const a of this.bandits) { if (a.safe > 0 || hypot(a.pos.x - me.pos.x, a.pos.z - me.pos.z) > 3) continue; const p = V(), q = V(); sweep: for (let i = 0; i <= 3; i++) for (let j = 0; j <= 5; j++) { p.lerpVectors(this.base, this.tip, j / 5); q.lerpVectors(base, tip, j / 5); rig.localToWorld(p.lerp(q, i / 3)); if (p.y > a.pos.y + .1 && p.y < a.pos.y + 1.85 && hypot(p.x - a.pos.x, p.z - a.pos.z) < .28) { this.strike(a, Math.round(min(34, 12 + speed * 2)), p); const hand = this.w.pointers.xr.find(h => h.source?.handedness === 'right'); pulse(hand, .9, 70); break sweep; } } }
    this.tip.copy(tip); this.base.copy(base); this.held = true;
  }
  strike(a, damage, at) {
    if (a.downed || a.gone || a.safe > 0) return; a.hp = max(0, a.hp - damage); a.safe = .3; a.stun = .45; a.swing = null; a.rest = max(a.rest, .7); a.flinch = 1; a.mode = 'fight'; this.calm = 0; this.#spark(at, .9); const me = this.w.me, dx = a.pos.x - me.pos.x, dz = a.pos.z - me.pos.z, d = hypot(dx, dz) || 1; a.push.set(dx / d * 3.2, 0, dz / d * 3.2);
    if (a.hp) { sfx.hit(); return; } a.downed = true; a.timer = 0; a.push.multiplyScalar(1.5); sfx.defeat();
  }
  // ---- their swords ----
  hurt(damage) { if (this.out) return; this.hp = max(0, this.hp - damage); this.calm = 0; this.red = 1; this.w.me.flinch = 1; sfx.hurt(); this.w.pointers.xr.forEach(p => pulse(p, 1, 140)); if (!this.hp) { this.out = true; if (!this.w.renderer.xr.isPresenting) this.w.me.downed = true; this.w.defeated(); } }
  revive() { this.hp = HP; this.out = false; this.red = 0; this.calm = 9; this.w.me.downed = false; this.w.me.fall = 0; for (const a of this.bandits) if (!a.gone && !a.downed) { a.mode = 'wander'; a.swing = null; a.hp = BANDIT_HP; } }
  /** One bandit's turn. d: distance to the player. */
  bandit(a, dt, d) {
    a.safe -= dt; a.stun -= dt; a.rest -= dt;
    if (a.gone) { if ((a.timer += dt) > 12) { this.#reset(a); this.#spark(V(a.pos.x, a.pos.y + 1, a.pos.z), 2.4); } return; }
    const me = this.w.me, slide = a.push.length(); if (slide > .05) { a.pos.addScaledVector(a.push, dt); a.push.multiplyScalar(exp(-8 * dt)); }
    if (a.downed) { if ((a.timer += dt) > 3) { a.gone = true; a.timer = 0; this.#spark(V(a.pos.x, a.pos.y + .3, a.pos.z), 2.8); } }
    else {
      const here = inField(me.pos, 1.5) && !this.out, dx = me.pos.x - a.pos.x, dz = me.pos.z - a.pos.z, face = (x, z, k) => { a.yaw += wrap(Math.atan2(-x, -z) - a.yaw) * (1 - exp(-k * dt)); }, go = (x, z, v) => { const l = hypot(x, z) || 1; a.pos.x += x / l * v * dt; a.pos.z += z / l * v * dt; };
      if (a.mode === 'wander' && here && d < 10) { a.mode = 'fight'; a.rest = .5 + random(); } if (a.mode === 'fight' && !here) { a.mode = 'wander'; a.goal = null; a.wait = 1; a.swing = null; a.hp = BANDIT_HP; }
      if (a.mode === 'fight') {
        const sw = a.swing; if (sw) { if (sw.t < CUT * .3) face(dx, dz, 5); if (!sw.done && sw.t > CUT * .43) { sw.done = true; sfx.swing(.8); if (d < REACH && abs(me.pos.y - a.pos.y) < 1 && abs(wrap(Math.atan2(-dx, -dz) - a.yaw)) < .9) this.hurt(HIT); } }
        else if (a.stun <= 0) { // two may attack at once, the others keep their distance and circle
          face(dx, dz, 9); const busy = this.bandits.filter(b => b !== a && b.near && !b.downed && !b.gone).length; a.near = d < 6 && (a.near || busy < 2); const want = a.near ? 1.35 : 3.6; if (d > want + .15) go(dx, dz, min(3.3, 1.2 + (d - want) * 2)); else if (d < want - .5) go(-dx, -dz, 1.4); else if (!a.near) go(-dz, dx, .8);
          if (a.near && d < 1.6 && a.rest <= 0) { a.attack(CUT); a.rest = CUT + 1 + random() * 1.3; }
        }
      } else { a.near = false; if (a.wait > 0) a.wait -= dt; else { a.goal ||= V(ARENA.x + (random() - .5) * 24, 0, ARENA.z + (random() - .5) * 24); const gx = a.goal.x - a.pos.x, gz = a.goal.z - a.pos.z; if (hypot(gx, gz) < .5) { a.goal = null; a.wait = 2 + random() * 5; } else { face(gx, gz, 4); go(-sin(a.yaw), -cos(a.yaw), 1.3); } } }
      const apart = (p, r) => { const x = a.pos.x - p.x, z = a.pos.z - p.z, l = hypot(x, z) || .01; if (l < r) { a.pos.x += x / l * (r - l) * .5; a.pos.z += z / l * (r - l) * .5; } }; apart(me.pos, .75); for (const b of this.bandits) if (b !== a && !b.gone && !b.downed) apart(b.pos, .95);
    }
    collide(a.pos); const x = a.pos.x - ARENA.x, z = a.pos.z - ARENA.z, l = hypot(x, z), R = ARENA.r + 1; if (l > R) { a.pos.x = ARENA.x + x / l * R; a.pos.z = ARENA.z + z / l * R; } a.pos.y = ground(a.pos.x, a.pos.z, a.pos.y);
    a.life.visible = !a.downed && a.hp < BANDIT_HP; a.life.set(a.hp / BANDIT_HP); a.tag.visible &&= !a.downed;
  }
  update(dt, xr) {
    this.#blade(dt, xr); this.calm += dt; if (this.calm > 5 && !this.out) this.hp = min(HP, this.hp + 12 * dt); this.life.visible = this.hp < HP; this.life.set(this.hp / HP);
    this.red = max(0, this.red - dt * 1.6); const k = max(this.red * .75, this.hp < HP * .3 ? .3 : 0); this.edge.visible = k > .01; this.edge.material.uniforms.k.value = k;
    for (const s of this.sparks) if (s.visible) { s.t += dt * 5; s.visible = s.t < 1; s.scale.setScalar(s.size * (.35 + s.t * .65)); s.material.opacity = 1 - s.t; }
  }
  dispose() { for (const a of this.bandits) { a.life.removeFromParent(); a.near = false; } for (const o of [this.life, this.edge]) { o.removeFromParent(); o.traverse(m => m.material?.dispose()); } this.edge.geometry.dispose(); this.bandits.forEach(a => a.life.children.forEach(s => s.material.dispose())); }
}
