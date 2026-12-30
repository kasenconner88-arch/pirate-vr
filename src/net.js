import * as THREE from 'three';
import { Avatar } from './avatar.js';
import { cleanLook, OPTIONS } from './character.js';
import { gearFor } from './gear.js';
import { ITEMS } from './data.js';
import { WORN } from './progress.js';
import { ground, SEA } from './island.js';
import { SHOW } from './skills.js';
import { sfx } from './audio.js';
// Playing together with a join code. A code is the name of a live room on the page that hosts the game. Everyone keeps one small object there (where they are, what they wear, what they hit) and
// reads everyone else's. The player who has been in the game longest is the host: their bandits are the real ones, the others copy them. Everything read from a room is checked first, because anyone in it may send anything.
const { min, max, hypot, exp } = Math, RATE = 1 / 15, GONE = 5000, V = () => new THREE.Vector3(), r3 = (v) => Math.round(v * 1000) / 1000, num = (v, lim = 2000) => Number.isFinite(v) ? min(lim, max(-lim, v)) : 0, list = (v) => Array.isArray(v) ? v : [], own = (id, kind) => typeof id === 'string' && Object.hasOwn(ITEMS, id) && ITEMS[id].kind === kind ? id : null;
const AIR = 1, SWORD = 2, DOWN = 4, FIST = 8, XR = 16, WHIRL = 32; // the last one counts 0 to 3 and takes two bits
export const MAX = 6;
const WHY = { not_granted: 'You need to be signed in and invited to this game\'s page to play online.', not_permitted: 'Online games are not allowed on this page.', limit_reached: 'No room for another game right now. Try again soon.' };
const lobby = Promise.resolve(globalThis.claude?.use?.('room')).catch(() => null);
export class Net {
  constructor(world, label) { this.w = world; this.label = label; this.state = 'off'; this.code = ''; this.note = ''; this.friends = new Map(); this.reset(); }
  reset() { this.wait = 0; this.tick = 0; this.swings = this.dashes = this.sparks = 0; this.fxs = []; this.hits = this.w.combat.bandits.map(() => [0, 0]); this.host = null; }
  #tell(state, note) { this.state = state; this.note = note; const m = this.w.menu; if (m?.open && m.page === 'ally') m.draw(); }
  #say(text, color) { if (!this.w.menu.open) this.w.hud.say(text, color); } // the menu shows who is here, and the message would cover it
  create() { return this.join(String(1000 + Math.floor(Math.random() * 9000))); }
  async join(code) {
    this.leave(); const turn = this.turn = {}; this.code = code; this.#tell('joining', 'Connecting...'); let room;
    try { const l = await lobby; if (!l) throw { code: 'not_granted' }; room = await l.join(`game-${code}`); } catch (e) { if (turn === this.turn) this.#tell('off', WHY[e.code] || 'Could not connect. Try again.'); return; }
    if (turn !== this.turn) { if (this.code !== code) room.leave(); return; }
    this.reset(); this.at = Date.now(); this.room = room; for (const a of this.w.combat.bandits) a.by.clear(); this.#tell('on', ''); room.onConnection(() => {}, () => { if (this.room === room) this.leave('The connection was lost. Join again with the same code.'); });
  }
  leave(note = '') { this.turn = null; this.room?.leave().catch(() => {}); this.room = null; this.code = ''; for (const id of [...this.friends.keys()]) this.#drop(id); this.host = null; this.#tell('off', note); }
  #drop(id) { const f = this.friends.get(id); this.friends.delete(id); f.boat?.removeFromParent(); this.#untag(f); f.a.dispose(); }
  #untag(f) { f.tag?.traverse(o => { o.material?.map?.dispose(); o.material?.dispose(); }); f.tag?.removeFromParent(); }
  /** Everyone else bandits may go for. */
  get prey() { return [...this.friends.values()].filter(f => !f.a.downed).map(f => f.a); }
  /** What the host says about bandit i, or null when this game decides for itself. */
  bandit(i) { const b = list(list(this.host?.b)[i]); return b.length === 7 && b.every(Number.isFinite) ? b : null; }
  hit(i, damage, push, stun) { this.hits[i] = [this.hits[i][0] + damage, push, ...(stun ? [stun] : [])]; }
  /** Sparks of your own, so the others see them too. */
  fx(p, size, color) { if (!this.room) return; this.sparks++; this.fxs.push([r3(p.x), r3(p.y), r3(p.z), r3(size), color]); if (this.fxs.length > 20) this.fxs.shift(); }
  /** One stage of an ability or moment from skills.js, with its sound. */
  show(name, stage, p, d, k) { if (!this.room) return; this.sparks++; this.fxs.push([r3(p.x), r3(p.y), r3(p.z), r3(k), `${name}|${stage}`, r3(d.x), r3(d.y), r3(d.z)]); if (this.fxs.length > 20) this.fxs.shift(); }
  // ---- sending ----
  #send(tr) {
    const { me, combat, progress, id } = this.w, e = progress.s.equipped, o = me.pos, rel = ({ p, q, curl, point }) => [p.x - o.x, p.y - o.y, p.z - o.z, q.x, q.y, q.z, q.w, curl || 0, point ? 1 : 0].map(r3);
    const b = this.host ? null : combat.bandits.map(a => [r3(a.pos.x), r3(a.pos.z), r3(a.yaw), a.hp, a.gone ? 3 : a.downed ? 2 : a.mode === 'fight' ? 1 : 0, a.blows || 0, a.act?.step ?? 1]);
    this.room.presence({ at: this.at, t: ++this.tick, id, lv: progress.s.level, p: [o.x, o.y, o.z, me.yaw, me.scale].map(r3), f: (me.air && AIR) | (me.sword.visible && SWORD) | (combat.out && DOWN) | (me.fist && FIST) | (tr && XR) | me.whirl * WHIRL, h: tr ? rel(tr.head) : null, r: tr?.hands.R ? rel(tr.hands.R) : null, l: tr?.hands.L ? rel(tr.hands.L) : null, look: this.w.look, g: [e.sword, e.accessory, e.melee], s: this.swings, d: this.dashes, n: this.sparks, x: this.fxs, hit: this.hits, b, w: this.w.boat.group.visible ? [this.w.boat.x, this.w.boat.z, this.w.boat.yaw, this.w.helm ? 1 : 0].map(r3) : null }).catch(() => {}); // a lost message is replaced by the next one
  }
  // ---- the others ----
  #limb(f, k, v, dt) { // eased towards the last message; kept relative to the body, so running does not drag the hands behind
    v = list(v); if (v.length !== 9 || !v.every(Number.isFinite)) { f[k] = null; return null; } const p = V().set(num(v[0], 3), num(v[1], 3), num(v[2], 3)), q = new THREE.Quaternion(v[3], v[4], v[5], v[6]).normalize(), l = f[k] ||= { p: p.clone(), q: q.clone() }, e = 1 - exp(-18 * dt); l.p.lerp(p, e); l.q.slerp(q, e); return { p: l.p.clone().add(f.a.pos), q: l.q, curl: min(1, max(0, v[7])), point: !!v[8] };
  }
  #meet(peer, s, n) {
    const a = new Avatar(cleanLook(s.look), { ground, sheet: 256 }), p = list(s.p); a.place(num(p[0]), num(p[1]), num(p[2]), num(p[3])); this.w.own.add(a.root); this.friends.set(peer, { a, n, from: a.pos.clone(), to: a.pos.clone(), k: 1, look: JSON.stringify(cleanLook(s.look)), since: 0, hits: list(s.hit).map(h => num(list(h)[0], 1e9)), s: s.s, d: s.d, sn: s.n }); this.#say(`Player ${n} joined`, '#9df5a4');
  }
  #hear(f, s) { // once for every new message
    const { a } = f, w = this.w, p = list(s.p).map(v => num(v)), flag = num(s.f, 255), near = hypot(a.pos.x - w.pos.x, a.pos.z - w.pos.z);
    f.from.copy(a.pos); f.to.set(p[0] || 0, p[1] || 0, p[2] || 0); f.k = 0; f.yaw = p[3] || 0; a.scale = min(1.28, max(.84, p[4] || 1)); if (f.from.distanceTo(f.to) > 4) { a.place(f.to.x, f.to.y, f.to.z, f.yaw); f.k = 1; }
    const air = !!(flag & AIR); if (air !== a.air) air ? a.jump() : a.land(4); a.sword.visible = !!(flag & SWORD); a.downed = !!(flag & DOWN); if (!a.downed) a.faded = false; a.fist = !!(flag & FIST); f.xr = !!(flag & XR); a.whirl = flag >> 5 & 3; const b = list(s.w); f.sails = b.length === 4 && b.every(Number.isFinite) ? b.map(v => num(v)) : null; a.arms = f.sails?.[3] ? 'steer' : air && a.pos.y < SEA - 1 ? 'swim' : null;
    const look = cleanLook(s.look), key = JSON.stringify(look), g = list(s.g), gear = { sword: own(g[0], 'sword'), accessory: [...new Set(list(g[1]))].filter(a => own(a, 'accessory')).slice(0, WORN), melee: own(g[2], 'melee') || 'combat' }, wear = JSON.stringify(gear) + look.hair;
    if (key !== f.look && f.since > 1) { f.look = key; f.since = 0; a.setLook(look); } if (wear !== f.wear) { f.wear = wear; if (gear.sword) a.setSword(ITEMS[gear.sword].model); a.wear(gearFor(gear, look.hair)); }
    const lv = Math.floor(max(1, num(s.lv, 4000))); if (lv !== f.lv) { f.lv = lv; this.#untag(f); f.tag = this.label(`Player ${f.n} [Lv. ${lv}]`); a.root.add(f.tag); }
    if (s.s !== f.s) { f.s = s.s; if (!f.xr) (a.sword.visible ? a.attack() : a.punch()); if (near < 12) sfx.swing(.5, a.pos); } if (s.d !== f.d) { f.d = s.d; w.ghosts.spawn(a.model, OPTIONS.skin[look.skin]); sfx.dash(a.pos); }
    const n = num(s.n, 1e9), xs = list(s.x).slice(-20); for (const e of xs.slice(max(0, xs.length - max(0, n - num(f.sn, 1e9))))) { const [x, y, z, size, color, dx, dy, dz] = list(e); if (typeof color === 'string' && color.includes('|')) { const [name, stage] = color.split('|'); if (Object.hasOwn(SHOW, name) && Object.hasOwn(SHOW[name].stages, stage)) w.melee.show(name, stage, V().set(num(x), num(y), num(z)), V().set(num(dx, 1), num(dy, 1), num(dz, 1)), min(8, max(0, num(size))), a, false); continue; } if (!/^#[0-9a-f]{6}$/i.test(color)) continue; w.combat.spark(V().set(num(x), num(y), num(z)), min(8, max(0, num(size))), color, false); } f.sn = n;
    w.combat.bandits.forEach((e, i) => { const [total, push, stun] = list(list(s.hit)[i]).map(v => num(v, 1e9)), more = (total || 0) - (f.hits[i] || 0); f.hits[i] = total || 0; if (more > 0 && !this.host) w.combat.strike(e, Math.round(more), V().set(e.pos.x, e.pos.y + 1.1, e.pos.z), { force: true, friend: true, from: a.pos, push: min(12, max(0, push || 0)), stun: min(3, max(0, stun || 0)) }); });
  }
  update(dt, tr) {
    if (!this.room) return; const { me, dash } = this.w, now = Date.now(); if (me.swing && me.swing !== this.swing) this.swings++; this.swing = me.swing; if (dash?.color && dash !== this.dash) this.dashes++; this.dash = dash;
    // read every frame: callbacks tied to the page's own frames may pause while a headset is worn. A player whose game stopped (headset off, tab closed) counts as gone after five seconds.
    const here = this.room.peers().filter(p => !p.sameTab && p.kind === 'viewer' && Number.isFinite(p.presence.at) && now - p.updatedAt < GONE).sort((a, b) => a.presence.at - b.presence.at || (a.peer < b.peer ? -1 : 1)), before = here.filter(p => p.presence.at < this.at);
    if (before.length >= MAX) { this.leave(`That game is full (${MAX} players).`); return; }
    this.host = before[0]?.presence || null; let met = false; const count = this.friends.size;
    for (const [id, f] of this.friends) if (!here.some(p => p.peer === id)) { this.#say(`Player ${f.n} left`); this.#drop(id); }
    here.slice(0, MAX - 1).forEach((p) => {
      const s = p.presence, f = this.friends.get(p.peer); if (!f) { if (!met) { met = true; /* building a character takes a moment: one per frame */ let n = 2; while ([...this.friends.values()].some(q => q.n === n)) n++; /* you are player 1 on your own screen */ this.#meet(p.peer, s, n); } return; }
      f.since += dt; if (s !== f.last) { f.last = s; this.#hear(f, s); } const a = f.a; f.k = min(1, f.k + dt / .1); if (f.k < 1 || a.pos.distanceToSquared(f.to) > 1e-6) a.pos.lerpVectors(f.from, f.to, f.k); a.yaw += Math.atan2(Math.sin(f.yaw - a.yaw), Math.cos(f.yaw - a.yaw)) * (1 - exp(-14 * dt));
      const d = hypot(a.pos.x - this.w.pos.x, a.pos.z - this.w.pos.z), head = f.xr && this.#limb(f, 'h', s.h, dt); a.root.visible = d > .4 && d < 110; /* standing inside somebody would fill your view */ a.model.setDetail(d < 16);
      if (f.sails) { const [x, z, yaw] = f.sails, b = f.boat ||= this.w.own.add(this.w.boat.group.children[0].clone()).children.at(-1), o = f.keel ||= { x, z, yaw }, k = hypot(x - o.x, z - o.z) > 30 ? 1 : 1 - exp(-10 * dt); o.x += (x - o.x) * k; o.z += (z - o.z) * k; o.yaw += Math.atan2(Math.sin(yaw - o.yaw), Math.cos(yaw - o.yaw)) * k; b.rotation.y = o.yaw; b.position.set(-24, 0, -24).applyAxisAngle(V().set(0, 1, 0), o.yaw).add(V().set(o.x, SEA, o.z)); } if (f.boat) f.boat.visible = !!f.sails;
      const hands = {}; if (head) for (const [k, n] of [['r', 'R'], ['l', 'L']]) { const h = this.#limb(f, k, s[k], dt); if (h) hands[n] = h; } a.update(dt, head ? { head, hands } : null);
    });
    if (this.friends.size !== count) this.#tell('on', ''); if ((this.wait -= dt) <= 0) { this.wait = max(0, this.wait + RATE); this.#send(tr); }
  }
}
