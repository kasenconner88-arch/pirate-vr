import * as THREE from 'three';
import { banner, canvasTex, glow } from './environment.js';
import { ENEMIES, ENERGY, ITEMS, M1 } from './data.js';
import { ground, collide, ARENAS, SEA } from './island.js';
import { HAUNTS } from './jungle.js';
import { pulse } from './input.js';
import { sfx } from './audio.js';
// The fight. Enemies wander until you step in, then walk up to you and punch whenever their own clock allows, in slow combos of five; only the fifth throws you back.
// Your plain fists never hold them: they walk and swing through your blows, so trades happen. Fruits, swords and abilities do hold: soft (under 1 s: no new attack), medium (1 to 2 s: no walking either), hard (longer: frozen).
const { sin, cos, PI, abs, min, max, hypot, exp, random } = Math, wrap = (a) => Math.atan2(sin(a), cos(a)), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const REACH = 1.75, FAST = 2.2; // FAST: metres per second the blade tip needs, so resting it on someone does nothing
const FIELDS = [...ARENAS, ...Object.values(HAUNTS).flat()];
/** Extra reach against somebody bigger than a person. */
export const girth = (a) => max(0, a.scale - 1) * .5;
export const inField = (p, edge, fields = FIELDS) => fields.some(F => hypot(p.x - F.x, p.z - F.z) < F.r + edge);
const bar = (w, h, order) => { const s = [['#14121c', .03], ['#f0483e', 0]].map(([color, pad], i) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ color, depthWrite: false, depthTest: order < 900, transparent: true, toneMapped: false })); o.scale.set(w + pad * w, h * (i ? 1 : 1.5), 1); o.renderOrder = order + i; return o; }), g = new THREE.Group(); g.add(...s); g.set = (k) => { s[1].visible = k > .005; s[1].scale.x = w * k; s[1].center.x = .5 / max(k, .005); }; return g; };
export class Combat {
  constructor(world, bandits) {
    this.w = world; this.bandits = bandits; this.p = world.progress; this.hp = this.p.maxHp; this.energy = this.p.maxEnergy; this.tired = 9; this.calm = 9; this.numbers = []; this.out = false; this.red = 0; this.tip = V(); this.base = V(); this.held = false; this.sparks = [];
    for (const a of bandits) { a.life = bar(.8, .07, 5); a.life.position.y = 2.32; a.root.add(a.life); this.#reset(a); if (a.def.boss) { a.sign = banner(8); a.sign.position.set(a.home0.x, ground(a.home0.x, a.home0.z, 0) + 4, a.home0.z); world.own.add(a.sign); } }
    // red at the edge of the view when you are hurt
    this.edge = new THREE.Mesh(new THREE.SphereGeometry(.38, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform float k;void main(){gl_FragColor=vec4(.75,.03,.05,k*smoothstep(.93,.68,-normalize(p).z));}' })); this.edge.renderOrder = 940; this.edge.frustumCulled = false; world.camera.add(this.edge);
    for (let i = 0; i < 8; i++) { const t = canvasTex(192, 112, () => {}), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, toneMapped: false })); s.scale.set(.62, .36, 1); s.renderOrder = 20; s.visible = false; world.own.add(s); this.numbers.push(s); }
    for (let i = 0; i < 24; i++) { const s = glow(1, '#fff2c4', 1); s.visible = false; world.own.add(s); this.sparks.push(s); }
  }
  #reset(a) { const h = a.home0; a.field = FIELDS.find(F => inField(h, 0, [F])); a.place(h.x, ground(h.x, h.z, 0), h.z, h.yaw); a.downed = a.gone = false; a.fall = 0; a.swing = null; a.def = ENEMIES[a.type]; a.hp = a.def.hp; a.by = new Set(); a.stop = 0; a.scale = a.def.scale || 1; a.mode = 'wander'; a.wait = random() * 3; a.goal = null; a.rest = 1; a.act = null; a.step = 1; a.since = 0; a.stun = a.safe = 0; a.cool = 4; a.push = V(); }
  #number(p, n) { const s = this.numbers.find(q => !q.visible) || this.numbers[0], t = s.material.map, g = t.image.getContext('2d'); g.clearRect(0, 0, 192, 112); g.font = '700 84px "Source Sans 3", sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.fillStyle = '#0b0a10'; g.fillText(n, 101, 91); g.strokeStyle = '#0b0a10'; g.lineWidth = 10; g.strokeText(n, 96, 85); g.fillStyle = '#fff'; g.fillText(n, 96, 85); t.needsUpdate = true; s.position.set(p.x + (random() - .5) * .5, p.y + .55, p.z); s.t = 0; s.visible = true; }
  /** mine: false for sparks the other players already see for themselves. */
  spark(p, size, color = '#fff2c4', mine = true) { if (mine) this.w.net?.fx(p, size, color); const s = this.sparks.find(q => !q.visible) || this.sparks[0]; s.material.color.set(color); s.position.copy(p); s.t = 0; s.size = size; s.visible = true; }
  // ---- your sword ----
  #blade(dt, xr) {
    const { me, rig } = this.w, up = me.sword.visible && !this.out, sw = me.swing, steel = ITEMS[this.p.s.equipped.sword]?.damage || 0;
    if (!xr) { this.held = false; if (this.out || !sw || sw.done || sw.t < sw.dur * .42) return; sw.done = true; sw.n ??= 0; for (const a of this.bandits) { const dx = a.pos.x - me.pos.x, dz = a.pos.z - me.pos.z, d = hypot(dx, dz); if (d < REACH + girth(a) + (sw.side ? -.1 : .25) && abs(a.pos.y - me.pos.y) < 1.2 && abs(wrap(Math.atan2(-dx, -dz) - me.yaw)) < 1.2) this.strike(a, sw.side ? this.w.melee.damage() : Math.round(this.p.damage('sword', steel)), V(a.pos.x - dx / (d || 1) * .2, a.pos.y + 1.15, a.pos.z - dz / (d || 1) * .2), { ...this.w.melee.force(sw.n, !sw.side), fist: !!sw.side }); } return; }
    this.cut = 0; if (!up) { this.held = false; return; }
    // measured inside the play space, so running or snap turning with the blade held out is not a cut
    const tip = rig.worldToLocal(me.sword.localToWorld(me.sword.tip.clone())), base = rig.worldToLocal(me.sword.localToWorld(me.sword.base.clone())), speed = this.held ? this.cut = tip.distanceTo(this.tip) / dt : 0;
    if (speed > FAST && speed < 40) for (const a of this.bandits) { if (a.safe > 0 || hypot(a.pos.x - me.pos.x, a.pos.z - me.pos.z) > 3 + girth(a)) continue; const p = V(), q = V(); sweep: for (let i = 0; i <= 3; i++) for (let j = 0; j <= 5; j++) { p.lerpVectors(this.base, this.tip, j / 5); q.lerpVectors(base, tip, j / 5); rig.localToWorld(p.lerp(q, i / 3)); if (p.y > a.pos.y + .1 && p.y < a.pos.y + 1.85 * a.scale && hypot(p.x - a.pos.x, p.z - a.pos.z) < .28 + girth(a)) { const n = this.w.melee.blow(M1.sword); if (n < 0) break sweep; this.strike(a, Math.round(this.p.damage('sword', steel)), p, this.w.melee.force(n, true)); const hand = this.w.pointers.xr.find(h => h.source?.handedness === 'right'); pulse(hand, .9, 70); break sweep; } } }
    this.tip.copy(tip); this.base.copy(base); this.held = true;
  }
  /** from, push: where the blow comes from and how hard it shoves (metres per second). stun: seconds, see data.js. heavy: the last blow of a combo. skill: which ability, k: its strength. quiet: the effect is already on screen. force: abilities may hit again before the short pause between cuts is over. friend: somebody else in an online game struck. */
  strike(a, damage, at, { color, force, fist, from = this.w.me.pos, push = 0, stun = 0, heavy, skill, k = 0, quiet, friend } = {}) {
    if (a.downed || a.gone || a.safe > 0 && !force && !fist) return; if (!friend) { a.by.add('me'); a.trains = !!(fist || force); this.calm = 0; this.w.hud?.stack(damage); }
    a.stop = heavy ? .09 : .04; this.#number(at, damage); a.hp = max(0, a.hp - damage); a.safe = .3; a.flinch = 1; a.mode = 'fight'; const dx = a.pos.x - from.x, dz = a.pos.z - from.z, d = hypot(dx, dz) || 1, boss = a.def.boss;
    if (stun > max(0, a.stun) && !(boss && (a.act || !force))) { a.stun = stun; a.grade = stun > 2 ? 3 : stun >= 1 ? 2 : 1; if (a.grade > 1) a.swing = a.act = null; } // nothing stops a boss halfway through a move, and plain blows never hold him
    a.push.set(dx / d, 0, dz / d).multiplyScalar(push * (boss ? .3 : 1)); if (!friend && !quiet) this.w.melee.show(skill || 'Hit', 'hit', at, V(dx / d, 0, dz / d), skill ? k : heavy ? 1 : 0, null);
    const i = this.bandits.indexOf(a), guest = this.w.net.bandit(i); if (guest) { this.w.net.hit(i, damage, push, stun); a.push.set(0, 0, 0); a.hold = .5; }
    if (!skill && !quiet) fist ? sfx.punch(heavy ? 1 : .4, at) : sfx.hit(heavy ? 1 : .4, at); if (a.hp || guest) return; a.push.set(dx / d, 0, dz / d).multiplyScalar(max(4, push * 1.3)); this.#down(a);
  }
  #down(a) { a.downed = true; a.timer = 0; sfx.defeat(a.pos); if (a.by.has('me')) this.w.killed(a.type, a.trains); a.by.clear(); } // everyone who hurt him gets the kill, whoever struck last
  // ---- energy ----
  /** Pays for a move. An empty bar has to start refilling before anything works again. */
  spend(n) { if (this.empty || this.energy < n) return false; this.energy -= n; this.tired = 0; this.empty = this.energy <= 0; return true; }
  // ---- their fists ----
  hurt(damage) { if (this.out) return; this.hp = max(0, this.hp - damage); this.calm = 0; this.red = 1; this.w.fly = null; this.w.me.flinch = 1; sfx.hurt(); this.w.pointers.xr.forEach(p => pulse(p, 1, 140)); if (!this.hp) { this.out = true; if (!this.w.renderer.xr.isPresenting) this.w.me.downed = true; this.w.defeated(); } }
  revive() { this.hp = this.p.maxHp; this.energy = this.p.maxEnergy; this.out = false; this.red = 0; this.calm = 9; this.w.me.downed = this.w.me.faded = false; this.w.me.fall = 0; if (!this.w.net.friends.size) for (const a of this.bandits) if (!a.gone && !a.downed) { a.mode = 'wander'; a.swing = a.act = null; a.hp = a.def.hp; a.by.clear(); } }
  /** The boss's own move: he rears up while a mark shows how far it will reach, then the ground breaks. Jump or get out. */
  #slam(a, dt) {
    const C = a.def.slam, act = a.act, me = this.w.me, dx = me.pos.x - a.pos.x, dz = me.pos.z - a.pos.z, d = hypot(dx, dz); if (!act.t) this.w.melee.show('Ground Slam', 'start', a.pos.clone(), undefined, C.reach, a, false); act.t += dt;
    if (act.t >= C.windup && !act.done) { act.done = true; this.w.melee.show('Ground Slam', 'burst', a.pos.clone(), undefined, C.reach, a, false); if (!this.out && d < C.reach && me.pos.y - a.pos.y < .6 && a.pos.y - me.pos.y < 2) { this.hurt(C.damage); this.w.shove(dx / (d || 1), dz / (d || 1), 10, .32); } }
    if (act.t > C.windup + .45) { a.act = null; a.rest = a.def.combo.finisher; a.step = 1; a.cool = C.every; }
  }
  /** One punch: wind-up, a short window in which it can land once, then rest. Everyone judges for themselves whether it hit them. */
  #blow(a, dt) {
    if (!a.act.step) { this.#slam(a, dt); return; }
    const C = a.def.combo, act = a.act, me = this.w.me, dx = me.pos.x - a.pos.x, dz = me.pos.z - a.pos.z, d = hypot(dx, dz), last = act.step === C.hits; act.t += dt; let over = act.t > C.windup + C.window; if (act.t >= C.windup && !act.heard) { act.heard = true; if (d < 20) sfx.swing(.8, a.pos); if (a.stun > 0 && !a.def.boss) over = true; /* held on the very moment of the blow: it fails */ }
    if (!over && act.t >= C.windup && !this.out && d < C.reach && abs(me.pos.y - a.pos.y) < 1 && abs(wrap(Math.atan2(-dx, -dz) - a.yaw)) < .9) { over = true; if (ITEMS[this.p.fruit]?.elemental && this.p.s.level > a.def.level && !a.def.boss) { this.w.melee.show('Cinder Flurry', 'hit', V(me.pos.x, me.pos.y + 1.1, me.pos.z)); this.calm = 0; } /* fists pass through living fire */ else { this.hurt(a.def.damage); if (last) this.w.shove(dx / (d || 1), dz / (d || 1), C.knockback, C.knockTime); } }
    if (over) { a.act = null; a.since = 0; a.rest = last ? C.finisher : C.cooldown; a.step = last ? 1 : act.step + 1; }
  }
  /** A bandit in somebody else's game: he does what the host's bandit does. */
  #copy(a, dt, [x, z, yaw, hp, mode, blows, step]) {
    a.safe -= dt; a.hold = (a.hold || 0) - dt; a.timer += dt; if (mode === 3) { if (!a.gone) { a.gone = true; a.downed = true; a.timer = 0; this.spark(V(a.pos.x, a.pos.y + .3, a.pos.z), 2.8, undefined, false); } return; }
    if (mode === 2 && !a.downed) { a.swing = a.act = null; a.hp = 0; this.#down(a); } if (mode < 2 && a.downed) { this.#reset(a); a.blows = blows; a.place(x, ground(x, z, 0), z, yaw); this.spark(V(a.pos.x, a.pos.y + 1, a.pos.z), 2.4, undefined, false); }
    if (hypot(x - a.pos.x, z - a.pos.z) > 4) a.place(x, ground(x, z, 0), z, yaw); const k = 1 - exp(-10 * dt); a.pos.x += (x - a.pos.x) * k; a.pos.z += (z - a.pos.z) * k; a.yaw += wrap(yaw - a.yaw) * k;
    if (mode < 2) { a.mode = mode ? 'fight' : 'wander'; if (a.hold <= 0) { if (hp < a.hp) a.flinch = 1; a.hp = max(0, min(a.def.hp, hp)); if (!mode) a.by.clear(); } if (blows !== a.blows) { a.act = { t: 0, step }; a.swing = null; if (step) a.punch(a.def.combo.windup * 2, step === a.def.combo.hits ? 2 : undefined); } } a.blows = blows; if (a.act) this.#blow(a, dt);
  }
  #show(a) { a.pos.y = ground(a.pos.x, a.pos.z, a.pos.y); a.fist = a.mode === 'fight'; a.life.visible = !a.downed && a.hp < a.def.hp; a.life.set(a.hp / a.def.hp); a.tag.visible &&= !a.downed; }
  /** One bandit's turn. */
  bandit(a, dt) {
    const copy = this.w.net.bandit(this.bandits.indexOf(a)); if (copy) { this.#copy(a, dt, copy); if (!a.gone) this.#show(a); return; }
    if (a.stop > 0) { a.stop -= dt; return; } a.safe -= dt; a.stun -= dt; a.rest -= dt; a.cool -= dt;
    if (a.gone) { if ((a.timer += dt) > (a.def.respawn || 12)) { this.#reset(a); this.spark(V(a.pos.x, a.pos.y + 1, a.pos.z), 2.4, undefined, false); } return; }
    const ox = a.pos.x, oz = a.pos.z, slide = a.push.length(); if (slide > .05) { a.pos.addScaledVector(a.push, dt); a.push.multiplyScalar(exp(-8 * dt)); }
    if (a.downed) { if ((a.timer += dt) > 3) { a.gone = true; a.timer = 0; this.spark(V(a.pos.x, a.pos.y + .3, a.pos.z), 2.8, undefined, false); } }
    else {
      const far = (p) => hypot(p.pos.x - a.pos.x, p.pos.z - a.pos.z), prey = [...(this.out ? [] : [this.w.me]), ...this.w.net.prey], me = prey.reduce((p, q) => far(q) < far(p) ? q : p, prey[0] || this.w.me), d = far(me); // the nearest player
      const here = prey.length && inField(me.pos, 1.5, [a.field]), dx = me.pos.x - a.pos.x, dz = me.pos.z - a.pos.z, face = (x, z, k) => { a.yaw += wrap(Math.atan2(-x, -z) - a.yaw) * (1 - exp(-k * dt)); }, go = (x, z, v) => { const l = hypot(x, z) || 1; a.pos.x += x / l * v * dt; a.pos.z += z / l * v * dt; };
      if (a.mode === 'wander' && here && d < a.def.aggro) { a.mode = 'fight'; a.rest = .5 + random(); } if (a.mode === 'fight' && !here) { a.mode = 'wander'; a.goal = null; a.wait = 1; a.swing = a.act = null; a.step = 1; a.hp = a.def.hp; a.by.clear(); }
      if (a.mode === 'fight') {
        const C = a.def.combo, act = a.act; a.since += dt; if (!act && (a.since > C.reset || d > C.reach + 1)) a.step = 1;
        if (act) { if (act.t < C.windup * .8) face(dx, dz, 5); if (act.step && act.t < C.windup && d > C.close && !(a.stun > 0 && a.grade > 1)) go(dx, dz, 3.3); /* he steps into the punch, so his fist arrives where you are hit */ this.#blow(a, dt); }
        else { // everyone who is close enough may swing, whatever the others do
          const held = a.stun > 0 ? a.grade : 0, want = C.close; if (held < 2) { face(dx, dz, 9); if (d > want + .15) go(dx, dz, min(3.3, 1.2 + (d - want) * 2)); else if (d < want - .5) go(-dx, -dz, 1.4); }
          const start = (step) => { a.act = { t: 0, step }; a.blows = (a.blows || 0) + 1; a.swing = null; }; if (!held && a.def.slam && a.cool <= 0 && a.rest <= 0 && d < a.def.slam.reach - 1) start(0); else if (!held && d < C.reach && a.rest <= 0) { start(a.step); a.punch(C.windup * 2, a.step === C.hits ? 2 : undefined); } // the blow is halfway through the movement
        }
      } else { if (a.wait > 0) a.wait -= dt; else { a.goal ||= V(a.home0.x + (random() - .5) * 12, 0, a.home0.z + (random() - .5) * 12); const gx = a.goal.x - a.pos.x, gz = a.goal.z - a.pos.z; if (hypot(gx, gz) < .5) { a.goal = null; a.wait = 2 + random() * 5; } else { face(gx, gz, 4); go(-sin(a.yaw), -cos(a.yaw), 1.3); } } }
      const apart = (p, r) => { const x = a.pos.x - p.x, z = a.pos.z - p.z, l = hypot(x, z) || .01; if (l < r) { a.pos.x += x / l * (r - l) * .5; a.pos.z += z / l * (r - l) * .5; } }; for (const p of [this.w.me, ...this.w.net.prey]) apart(p.pos, .75); for (const b of this.bandits) if (b !== a && !b.gone && !b.downed) apart(b.pos, .95);
    }
    collide(a.pos); const F = a.field, x = a.pos.x - F.x, z = a.pos.z - F.z, l = hypot(x, z), R = F.r + 1; if (l > R) { a.pos.x = F.x + x / l * R; a.pos.z = F.z + z / l * R; } const up = ground(a.pos.x, a.pos.z, a.pos.y); if (up < SEA || up - a.pos.y > .55) { a.pos.x = ox; a.pos.z = oz; a.goal = null; } /* they do not swim, nor climb walls and rocks */ this.#show(a);
  }
  update(dt, xr) {
    this.#blade(dt, xr); this.calm += dt; if (this.calm > 5 && !this.out) this.hp = min(this.p.maxHp, this.hp + .12 * this.p.maxHp * dt); this.hp = min(this.hp, this.p.maxHp); this.tired += dt; if (this.tired > ENERGY.delay) { this.empty = false; this.energy += ENERGY.perSecond * (this.w.air ? ENERGY.air : 1) * this.p.maxEnergy * dt; } if (this.refill && this.calm > 4) { this.refill = false; this.energy = this.p.maxEnergy; } this.energy = min(this.energy, this.p.maxEnergy);
    for (const s of this.numbers) if (s.visible) { s.t += dt * 1.3; s.visible = s.t < 1; s.position.y += dt * .7 * (1 - s.t); s.material.opacity = min(1, 3 - s.t * 3); }
    for (const a of this.bandits) if (a.sign) { const left = Math.ceil(a.def.respawn - a.timer); a.sign.visible = a.gone && hypot(a.home0.x - this.w.pos.x, a.home0.z - this.w.pos.z) < 60; if (a.sign.visible) a.sign.write([a.def.name.toUpperCase(), 110, 98], [`[${String(max(0, left) / 60 | 0).padStart(2, '0')}:${String(max(0, left) % 60).padStart(2, '0')}]`, 250, 110]); }
    this.red = max(0, this.red - dt * 1.6); const k = max(this.red * .75, this.hp < this.p.maxHp * .3 ? .3 : 0); this.edge.visible = k > .01; this.edge.material.uniforms.k.value = k;
    for (const s of this.sparks) if (s.visible) { s.t += dt * 5; s.visible = s.t < 1; s.scale.setScalar(s.size * (.35 + s.t * .65)); s.material.opacity = 1 - s.t; }
  }
  dispose() { for (const a of this.bandits) { a.life.removeFromParent(); } this.edge.removeFromParent(); this.edge.material.dispose(); this.edge.geometry.dispose(); this.bandits.forEach(a => a.life.children.forEach(s => s.material.dispose())); }
}
