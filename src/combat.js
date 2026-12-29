import * as THREE from 'three';
import { canvasTex, glow } from './environment.js';
import { ENEMIES, ENERGY, ITEMS } from './data.js';
import { ground, collide, ARENAS } from './island.js';
import { pulse } from './input.js';
import { sfx } from './audio.js';
// The bandit field: bandits wander until you step in, then chase and punch in slow combos of five; only the fifth punch throws you back.
const { sin, cos, PI, abs, min, max, hypot, exp, random } = Math, wrap = (a) => Math.atan2(sin(a), cos(a)), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const REACH = 1.75, FAST = 2.2; // FAST: metres per second the blade tip needs, so resting it on someone does nothing
export const inField = (p, edge, fields = ARENAS) => fields.some(F => hypot(p.x - F.x, p.z - F.z) < F.r + edge);
const bar = (w, h, order) => { const s = [['#14121c', .03], ['#f0483e', 0]].map(([color, pad], i) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ color, depthWrite: false, depthTest: order < 900, transparent: true, toneMapped: false })); o.scale.set(w + pad * w, h * (i ? 1 : 1.5), 1); o.renderOrder = order + i; return o; }), g = new THREE.Group(); g.add(...s); g.set = (k) => { s[1].visible = k > .005; s[1].scale.x = w * k; s[1].center.x = .5 / max(k, .005); }; return g; };
export class Combat {
  constructor(world, bandits) {
    this.w = world; this.bandits = bandits; this.p = world.progress; this.hp = this.p.maxHp; this.energy = this.p.maxEnergy; this.tired = 9; this.calm = 9; this.numbers = []; this.out = false; this.red = 0; this.tip = V(); this.base = V(); this.held = false; this.sparks = [];
    for (const a of bandits) { a.life = bar(.8, .07, 5); a.life.position.y = 2.32; a.root.add(a.life); this.#reset(a); }
   
    // red at the edge of the view when you are hurt
    this.edge = new THREE.Mesh(new THREE.SphereGeometry(.38, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform float k;void main(){gl_FragColor=vec4(.75,.03,.05,k*smoothstep(.93,.68,-normalize(p).z));}' })); this.edge.renderOrder = 940; this.edge.frustumCulled = false; world.camera.add(this.edge);
    for (let i = 0; i < 8; i++) { const t = canvasTex(192, 112, () => {}), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, toneMapped: false })); s.scale.set(.62, .36, 1); s.renderOrder = 20; s.visible = false; world.own.add(s); this.numbers.push(s); }
    for (let i = 0; i < 24; i++) { const s = glow(1, '#fff2c4', 1); s.visible = false; world.own.add(s); this.sparks.push(s); }
  }
  #reset(a) { const h = a.home0; a.field = ARENAS.find(F => inField(h, 0, [F])); a.place(h.x, ground(h.x, h.z, 0), h.z, h.yaw); a.downed = a.gone = false; a.fall = 0; a.swing = null; a.def = ENEMIES[a.type]; a.hp = a.def.hp; a.by = new Set(); a.stop = 0; a.scale = a.def.scale || 1; a.mode = 'wander'; a.wait = random() * 3; a.goal = null; a.rest = 1; a.act = null; a.step = 1; a.since = 0; a.stun = a.safe = 0; a.push = V(); }
  #number(p, n) { const s = this.numbers.find(q => !q.visible) || this.numbers[0], t = s.material.map, g = t.image.getContext('2d'); g.clearRect(0, 0, 192, 112); g.font = '700 84px Merriweather'; g.textAlign = 'center'; g.lineJoin = 'round'; g.fillStyle = '#0b0a10'; g.fillText(n, 101, 91); g.strokeStyle = '#0b0a10'; g.lineWidth = 10; g.strokeText(n, 96, 85); g.fillStyle = '#ff6f66'; g.fillText(n, 96, 85); t.needsUpdate = true; s.position.set(p.x + (random() - .5) * .5, p.y + .55, p.z); s.t = 0; s.visible = true; }
  spark(p, size, color = '#fff2c4') { const s = this.sparks.find(q => !q.visible) || this.sparks[0]; s.material.color.set(color); s.position.copy(p); s.t = 0; s.size = size; s.visible = true; }
  // ---- your sword ----
  #blade(dt, xr) {
    const { me, rig } = this.w, up = me.sword.visible && !this.out, sw = me.swing, steel = ITEMS[this.p.s.equipped.sword]?.damage || 0;
    if (!xr) { this.held = false; if (this.out || !sw || sw.done || sw.t < sw.dur * .42) return; sw.done = true; for (const a of this.bandits) { const dx = a.pos.x - me.pos.x, dz = a.pos.z - me.pos.z, d = hypot(dx, dz); if (d < REACH + (sw.side ? -.1 : .25) && abs(a.pos.y - me.pos.y) < 1.2 && abs(wrap(Math.atan2(-dx, -dz) - me.yaw)) < 1.2) this.strike(a, sw.side ? this.w.melee.damage() : Math.round(this.p.damage('sword', steel)), V(a.pos.x - dx / (d || 1) * .2, a.pos.y + 1.15, a.pos.z - dz / (d || 1) * .2), sw.side ? { fist: true, color: ITEMS[this.p.s.equipped.melee].color } : {}); } return; }
    if (!up) { this.held = false; return; }
    // measured inside the play space, so running or snap turning with the blade held out is not a cut
    const tip = rig.worldToLocal(me.sword.localToWorld(me.sword.tip.clone())), base = rig.worldToLocal(me.sword.localToWorld(me.sword.base.clone())), speed = this.held ? tip.distanceTo(this.tip) / dt : 0;
    if (speed > FAST && speed < 40) for (const a of this.bandits) { if (a.safe > 0 || hypot(a.pos.x - me.pos.x, a.pos.z - me.pos.z) > 3) continue; const p = V(), q = V(); sweep: for (let i = 0; i <= 3; i++) for (let j = 0; j <= 5; j++) { p.lerpVectors(this.base, this.tip, j / 5); q.lerpVectors(base, tip, j / 5); rig.localToWorld(p.lerp(q, i / 3)); if (p.y > a.pos.y + .1 && p.y < a.pos.y + 1.85 && hypot(p.x - a.pos.x, p.z - a.pos.z) < .28) { this.strike(a, Math.round(this.p.damage('sword', steel)), p); const hand = this.w.pointers.xr.find(h => h.source?.handedness === 'right'); pulse(hand, .9, 70); break sweep; } } }
    this.tip.copy(tip); this.base.copy(base); this.held = true;
  }
  /** from, push: where the blow comes from and how hard it shoves (metres per second). force: abilities may hit again before the short pause between cuts is over. stop: a blink of stillness that makes a hit feel solid. */
  strike(a, damage, at, { color, force, fist, from = this.w.me.pos, push = 3.2 } = {}) {
    if (a.downed || a.gone || a.safe > 0 && !force) return; a.by.add('me'); a.stop = .06; this.#number(at, damage); a.hp = max(0, a.hp - damage); a.safe = .3; a.stun = .45; a.swing = a.act = null; a.rest = max(a.rest, .7); a.flinch = 1; a.mode = 'fight'; this.calm = 0; this.spark(at, .9, color); const dx = a.pos.x - from.x, dz = a.pos.z - from.z, d = hypot(dx, dz) || 1; a.push.set(dx / d * push, 0, dz / d * push);
    if (a.hp) { fist ? sfx.punch() : sfx.hit(); return; } a.downed = true; a.timer = 0; a.push.multiplyScalar(1.5); sfx.defeat(); if (a.by.has('me')) this.w.killed(a.type, !!(fist || force)); a.by.clear(); // everyone who hurt him gets the kill, whoever struck last
  }
  // ---- energy ----
  /** Pays for a move. An empty bar has to start refilling before anything works again. */
  spend(n) { if (this.empty || this.energy < n) return false; this.energy -= n; this.tired = 0; this.empty = this.energy <= 0; return true; }
  // ---- their fists ----
  hurt(damage) { if (this.out) return; this.hp = max(0, this.hp - damage); this.calm = 0; this.red = 1; this.w.fly = null; this.w.me.flinch = 1; sfx.hurt(); this.w.pointers.xr.forEach(p => pulse(p, 1, 140)); if (!this.hp) { this.out = true; if (!this.w.renderer.xr.isPresenting) this.w.me.downed = true; this.w.defeated(); } }
  revive() { this.hp = this.p.maxHp; this.energy = this.p.maxEnergy; this.out = false; this.red = 0; this.calm = 9; this.w.me.downed = false; this.w.me.fall = 0; for (const a of this.bandits) if (!a.gone && !a.downed) { a.mode = 'wander'; a.swing = a.act = null; a.hp = a.def.hp; a.by.clear(); } }
  /** One bandit's turn. d: distance to the player. */
  bandit(a, dt, d) {
    if (a.stop > 0) { a.stop -= dt; return; } a.safe -= dt; a.stun -= dt; a.rest -= dt;
    if (a.gone) { if ((a.timer += dt) > 12) { this.#reset(a); this.spark(V(a.pos.x, a.pos.y + 1, a.pos.z), 2.4); } return; }
    const me = this.w.me, slide = a.push.length(); if (slide > .05) { a.pos.addScaledVector(a.push, dt); a.push.multiplyScalar(exp(-8 * dt)); }
    if (a.downed) { if ((a.timer += dt) > 3) { a.gone = true; a.timer = 0; this.spark(V(a.pos.x, a.pos.y + .3, a.pos.z), 2.8); } }
    else {
      const here = inField(me.pos, 1.5, [a.field]) && !this.out, dx = me.pos.x - a.pos.x, dz = me.pos.z - a.pos.z, face = (x, z, k) => { a.yaw += wrap(Math.atan2(-x, -z) - a.yaw) * (1 - exp(-k * dt)); }, go = (x, z, v) => { const l = hypot(x, z) || 1; a.pos.x += x / l * v * dt; a.pos.z += z / l * v * dt; };
      if (a.mode === 'wander' && here && d < a.def.aggro) { a.mode = 'fight'; a.rest = .5 + random(); } if (a.mode === 'fight' && !here) { a.mode = 'wander'; a.goal = null; a.wait = 1; a.swing = a.act = null; a.step = 1; a.hp = a.def.hp; a.by.clear(); }
      if (a.mode === 'fight') {
        const C = a.def.combo, act = a.act; a.since += dt; if (!act && (a.since > C.reset || d > C.reach + 1)) a.step = 1;
        if (act) { // one punch: wind-up, a short window in which it can land once, then rest
          act.t += dt; if (act.t < C.windup * .8) face(dx, dz, 5); let over = act.t > C.windup + C.window; const last = act.step === C.hits; if (act.t >= C.windup && !act.heard) { act.heard = true; sfx.swing(.8); }
          if (act.t >= C.windup && d < C.reach + .15 && abs(me.pos.y - a.pos.y) < 1 && abs(wrap(Math.atan2(-dx, -dz) - a.yaw)) < .9) { over = true; this.hurt(a.def.damage); if (last) this.w.shove(dx / (d || 1), dz / (d || 1), C.knockback, C.knockTime); }
          if (over) { a.act = null; a.since = 0; a.rest = last ? C.finisher : C.cooldown; a.step = last ? 1 : act.step + 1; }
        }
        else if (a.stun <= 0) { // two may attack at once, the others keep their distance and circle
          face(dx, dz, 9); const busy = this.bandits.filter(b => b !== a && b.near && !b.downed && !b.gone).length; a.near = d < 6 && (a.near || busy < 2); const want = a.near ? 1.35 : 3.6; if (d > want + .15) go(dx, dz, min(3.3, 1.2 + (d - want) * 2)); else if (d < want - .5) go(-dx, -dz, 1.4); else if (!a.near) go(-dz, dx, .8);
          if (a.near && d < C.reach && a.rest <= 0) { a.act = { t: 0, step: a.step }; a.swing = null; a.punch(C.windup * 2); } // the blow is halfway through the movement
        }
      } else { a.near = false; if (a.wait > 0) a.wait -= dt; else { a.goal ||= V(a.home0.x + (random() - .5) * 12, 0, a.home0.z + (random() - .5) * 12); const gx = a.goal.x - a.pos.x, gz = a.goal.z - a.pos.z; if (hypot(gx, gz) < .5) { a.goal = null; a.wait = 2 + random() * 5; } else { face(gx, gz, 4); go(-sin(a.yaw), -cos(a.yaw), 1.3); } } }
      const apart = (p, r) => { const x = a.pos.x - p.x, z = a.pos.z - p.z, l = hypot(x, z) || .01; if (l < r) { a.pos.x += x / l * (r - l) * .5; a.pos.z += z / l * (r - l) * .5; } }; apart(me.pos, .75); for (const b of this.bandits) if (b !== a && !b.gone && !b.downed) apart(b.pos, .95);
    }
    collide(a.pos); const F = a.field, x = a.pos.x - F.x, z = a.pos.z - F.z, l = hypot(x, z), R = F.r + 1; if (l > R) { a.pos.x = F.x + x / l * R; a.pos.z = F.z + z / l * R; } a.pos.y = ground(a.pos.x, a.pos.z, a.pos.y);
    a.fist = a.mode === 'fight'; a.life.visible = !a.downed && a.hp < a.def.hp; a.life.set(a.hp / a.def.hp); a.tag.visible &&= !a.downed;
  }
  update(dt, xr) {
    this.#blade(dt, xr); this.calm += dt; if (this.calm > 5 && !this.out) this.hp = min(this.p.maxHp, this.hp + .12 * this.p.maxHp * dt); this.hp = min(this.hp, this.p.maxHp); this.tired += dt; if (this.tired > ENERGY.delay) { this.empty = false; this.energy += ENERGY.perSecond * (this.w.air ? ENERGY.air : 1) * this.p.maxEnergy * dt; } if (this.refill && this.calm > 4) { this.refill = false; this.energy = this.p.maxEnergy; } this.energy = min(this.energy, this.p.maxEnergy);
    for (const s of this.numbers) if (s.visible) { s.t += dt * 1.3; s.visible = s.t < 1; s.position.y += dt * .7 * (1 - s.t); s.material.opacity = min(1, 3 - s.t * 3); }
    this.red = max(0, this.red - dt * 1.6); const k = max(this.red * .75, this.hp < this.p.maxHp * .3 ? .3 : 0); this.edge.visible = k > .01; this.edge.material.uniforms.k.value = k;
    for (const s of this.sparks) if (s.visible) { s.t += dt * 5; s.visible = s.t < 1; s.scale.setScalar(s.size * (.35 + s.t * .65)); s.material.opacity = 1 - s.t; }
  }
  dispose() { for (const a of this.bandits) { a.life.removeFromParent(); a.near = false; } this.edge.removeFromParent(); this.edge.material.dispose(); this.edge.geometry.dispose(); this.bandits.forEach(a => a.life.children.forEach(s => s.material.dispose())); }
}
