import * as THREE from 'three';
import { FACTIONS, factions } from './faction.js';
import { tex, bakeSky, makeSky, makeOcean, canvasTex, woodMat, shipCard } from './environment.js';
import { buildIsland, ground, collide, canStand, SEA, ARENA } from './island.js';
import { Avatar } from './avatar.js';
import { EYE, OPTIONS, PRESETS, cleanLook, loadLook, saveLook } from './character.js';
import { Combat } from './combat.js';
import { Progress } from './progress.js';
import { Quests } from './quests.js';
import { Melee } from './melee.js';
import { Menu, Hud, TURN } from './menu.js';
import { gearFor } from './gear.js';
import { ENEMIES, ITEMS, QUESTS, RARITY, SHOPS } from './data.js';
import { sfx, music } from './audio.js';
// Rookie Island: walking, jumping, sword, your own body, the wardrobe and the islanders. The fighting is in combat.js and melee.js, levels and belongings in progress.js, the menu in menu.js.
const { sin, cos, PI, abs, min, max, hypot } = Math, clamp = THREE.MathUtils.clamp, UP = THREE.Object3D.DEFAULT_UP, wrap = (a) => Math.atan2(sin(a), cos(a)), GREEN = '#46f04a';
const L = (hair, hairColor, face, eyes, skin, outfit, colors, extra, body) => ({ hair, hairColor, face, eyes, skin, outfit, colors, extra, body });
const BANDITS = [L(5, 1, 2, 4, 2, 0, 3, 1, 0), L(2, 0, 2, 2, 1, 3, 4, 3, 0)];
const FOLK = [ // name, tag, colour, x, z, facing, stance, look
  ['Quest Giver', '?', '#ffd43a', 26.4, 15.4, 2.1, 'wave', L(2, 1, 1, 1, 1, 1, 4, 0, 0)], ['Fruit Seller', '$', GREEN, -30.2, 21.4, -2.3, 'hip', L(4, 3, 3, 1, 2, 2, 5, 0, 1)], ['Sword Seller', '$', GREEN, -38.8, 32.6, -2.0, 'cross', L(5, 4, 2, 0, 3, 0, 1, 3, 0)],
  ['Boat Seller', '$', GREEN, -26, 93, .1, 'wave', L(1, 0, 0, 5, 3, 3, 4, 1, 1)], ['Boat Seller', '$', GREEN, -12, 115, -.4, 'cross', L(0, 2, 1, 1, 0, 2, 2, 1, 0)], ['Marine Recruiter', '!', '#f4f8ff', -49, 53, -1.2, 'hip', L(2, 3, 1, 0, 0, 1, 2, 0, 0)],
  ['Fighting Teacher', '$', GREEN, 31.5, 5, 1.2, 'cross', L(1, 4, 4, 3, 2, 3, 2, 3, 0)],
  ...[0, 1, 2, 3, 4].map(i => ['bandit', '', '', ARENA.x + cos(i * 1.26) * 10, ARENA.z + sin(i * 1.26) * 10, i, 'bandit', BANDITS[i % 2]]),
];
let island, folk; // built once behind the loading bar, then kept for the whole visit
export async function prepareWorld(onProgress) {
  const rest = () => new Promise(r => setTimeout(r)); island = buildIsland(); onProgress?.(.3); await rest(); folk = [];
  for (const [i, [name, tag, color, x, z, yaw, stance, look]] of FOLK.entries()) { const a = new Avatar(look, { ground, sheet: 256 }); a.place(x, ground(x, z, 0), z, yaw); a.home0 = { x, z, yaw }; a.kind = stance; a.stance = stance === 'bandit' ? null : stance; a.sword.visible = stance === 'bandit'; const foe = ENEMIES[name]; a.type = foe && name; a.name = foe ? foe.name : name; a.tag = foe ? label(`${foe.name} [Lv. ${foe.level}]`) : label(name, tag, color); a.root.add(a.tag); folk.push(a); onProgress?.(.3 + .7 * (i + 1) / FOLK.length); await rest(); }
}
function label(name, tag, color) {
  const g = new THREE.Group(), t = canvasTex(512, 256, (c) => { c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = '#101018'; c.fillStyle = color; if (tag) { c.font = '150px "Germania One"'; c.lineWidth = 20; c.strokeText(tag, 256, 130); c.fillText(tag, 256, 130); } c.font = tag ? '700 56px "Barlow Semi Condensed"' : '700 50px Merriweather'; c.lineWidth = tag ? 12 : 9; c.strokeText(name, 256, 220); c.fillStyle = '#fff'; c.fillText(name, 256, 220); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(1.2, .6, 1); s.position.y = 2.22; g.add(s);
  if (tag) { const r = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 48).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .75, depthWrite: false })); r.position.y = .06; g.add(r); g.ring = r; } return g;
}
export class World {
  constructor({ renderer, pointers, rig, camera, fade, onLeave }) {
    const id = this.id = factions.current, f = FACTIONS[id], pir = id === 'pirates'; Object.assign(this, { renderer, pointers, rig, camera, fade, onLeave }); this.t = 0; this.keys = new Set(); const g = this.group = new THREE.Group(); this.own = new THREE.Group(); g.add(this.own, island.group);
    this.skyMap = bakeSky(renderer, 2); this.own.add(makeSky(this.skyMap), makeOcean(this.skyMap, SEA, 2), new THREE.HemisphereLight('#c3cffb', '#7d7060', 2.1));
    const moon = this.moon = new THREE.DirectionalLight('#f1ecff', 2.2); moon.position.set(-72, 99, -88); moon.target.position.set(0, 0, 20); moon.castShadow = true; moon.shadow.mapSize.set(4096, 4096); Object.assign(moon.shadow.camera, { left: -105, right: 105, top: 105, bottom: -105, near: 10, far: 330 }); moon.shadow.normalBias = .25; this.own.add(moon, moon.target);
    renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; // the scenery never moves, so its shadows are drawn once
    this.ship = shipCard(f.art + '-ship', 34); this.ship.position.set(-74, SEA - .2, 128); this.ship.rotation.y = 2.6; this.own.add(this.ship);
    for (const a of folk) g.add(a.root);
    this.look = loadLook(); this.me = new Avatar(this.look, { ground, sheet: 512 }); this.double = new Avatar(this.look, { ground, sheet: 1024 }); g.add(this.me.root, this.double.root); this.double.place(-1.75, 0, -3.5, PI - .5);
    this.pos = new THREE.Vector3(0, 0, 0); this.vy = 0; this.air = false; this.running = false; this.lift = 0; this.yaw = 0; this.pitch = -.12; this.btn = {};
    this.progress = new Progress(); this.quests = new Quests(this.progress); this.combat = new Combat(this, folk.filter(a => a.kind === 'bandit')); this.melee = new Melee(this); this.menu = new Menu(this); this.hud = new Hud(this); this.dash = null; this.slot = 0; this.#gear('sword'); this.stop = this.progress.on((e, d) => this.#news(e, d)); this.targets = []; this.#sign(f, pir); this.#wardrobe();
    this.kd = (e) => { if (e.metaKey || e.ctrlKey) return; if (e.code === 'Space') e.preventDefault(); if (!e.repeat) { if (e.code === 'KeyE') this.#draw(); if (e.code === 'KeyF') this.#cut(); const i = ['KeyZ', 'KeyX', 'KeyC', 'KeyV'].indexOf(e.code); if (i >= 0) { this.slot = i; this.#cast(i); } if (e.code === 'KeyM') this.menu.toggle(); if (e.code === 'Escape') this.menu.hide(); } this.keys.add(e.code); }; this.ku = (e) => this.keys.delete(e.code); this.blur = () => this.keys.clear(); addEventListener('keydown', this.kd); addEventListener('keyup', this.ku); addEventListener('blur', this.blur);
    let last = null; const el = renderer.domElement; this.pd = (e) => { if (!pointers.mouse.over) last = [e.clientX, e.clientY]; }; this.pm = (e) => { if (!last || renderer.xr.isPresenting) return; this.yaw += (e.clientX - last[0]) * -.005; this.pitch = clamp(this.pitch - (e.clientY - last[1]) * .004, -1.1, .5); last = [e.clientX, e.clientY]; }; this.pu = () => { last = null; }; el.addEventListener('pointerdown', this.pd); addEventListener('pointermove', this.pm); addEventListener('pointerup', this.pu);
  }
  #board(x, z, ry, w, h, cy) { const b = new THREE.Group(), dark = woodMat(.2, 1, '#9a7460'), add = (geo, m, a, c, d) => { const o = new THREE.Mesh(geo, m); o.position.set(a, c, d); b.add(o); return o; }; b.position.set(x, 0, z); b.rotation.y = ry; this.own.add(b); for (const s of [-1, 1]) add(new THREE.BoxGeometry(.08, cy + h / 2 + .1, .08), dark, s * (w / 2 - .05), (cy + h / 2 + .1) / 2, -.05); add(new THREE.BoxGeometry(w + .08, h + .08, .06), dark, 0, cy, 0); return add; }
  #canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return [c.getContext('2d'), t]; }
  #hit(add, w, h, x, y) { return add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), x, y, .05); }
  // notice board: shows the saved faction and offers a (two-step) change
  #sign(f, pir) {
    const add = this.#board(1.75, -2.5, -.6, 1.16, .84, 1.42), [g, t] = this.#canvas(1024, 720); let hov = false, armed = 0;
    const draw = () => {
      g.fillStyle = '#efdfbd'; g.fillRect(0, 0, 1024, 720); g.strokeStyle = pir ? '#8e1428' : '#173f8c'; g.lineWidth = 16; g.strokeRect(22, 22, 980, 676); g.textAlign = 'center'; g.fillStyle = '#4a3323'; g.font = '700 50px "Barlow Semi Condensed"'; g.fillText('Your faction', 512, 100); g.fillStyle = pir ? '#8e1428' : '#173f8c'; g.font = '150px "Germania One"'; g.fillText(f.title, 512, 232);
      g.fillStyle = '#4a3323'; g.font = '600 40px "Barlow Semi Condensed"'; (this.renderer.xr.isPresenting ? ['Menu button: menu     Right grip: sword     A: jump', 'B: next ability     Right trigger: use it     Punch to hit!'] : ['WASD: walk     Shift: run     Space: jump     M: menu', 'E: sword     F: attack     Z, X, C, V: abilities']).forEach((s, i) => g.fillText(s, 512, 330 + i * 56));
      g.fillStyle = armed ? '#b3261e' : hov ? '#6d4a30' : '#4a3323'; g.beginPath(); g.roundRect(152, 470, 720, 160, 22); g.fill(); g.fillStyle = '#fff6e0'; g.font = '700 62px "Barlow Semi Condensed"'; g.fillText(armed ? 'Select again to confirm' : 'Change faction', 512, 572); t.needsUpdate = true;
    }; draw(); this.redraw = draw; add(new THREE.PlaneGeometry(1.16, .816), new THREE.MeshBasicMaterial({ map: t }), 0, 1.42, .035);
    this.targets.push({ mesh: this.#hit(add, .88, .25, 0, 1.42 + .408 - 550 / 720 * .816), onHover: (on) => { hov = on; if (!on) armed = 0; draw(); }, onClick: () => { if (!armed) { armed = 1; draw(); return; } this.pointers.enabled = false; this.onLeave(); } });
  }
  // wardrobe board: every change shows on the double beside it at once, and on your own body a moment later
  #wardrobe() {
    const rows = [['Character', null], ['Build', 'body'], ['Hair', 'hair'], ['Hair colour', 'hairColor'], ['Face', 'face'], ['Eyes', 'eyes'], ['Skin', 'skin'], ['Outfit', 'outfit'], ['Clothes colour', 'colors'], ['Accessory', 'extra']], W = 1.3, H = 1.5, cy = 1.3, PX = 1040, PY = 1200, top = 150, rh = 102, add = this.#board(-3.05, -2.25, .72, W, H, cy), [g, t] = this.#canvas(PX, PY); let hov = -1; this.preset = PRESETS.findIndex(p => Object.keys(OPTIONS).every(k => p[k] === this.look[k]));
    const draw = () => {
      g.fillStyle = '#efdfbd'; g.fillRect(0, 0, PX, PY); g.strokeStyle = '#4a3323'; g.lineWidth = 14; g.strokeRect(20, 20, PX - 40, PY - 40); g.textAlign = 'center'; g.fillStyle = '#4a3323'; g.font = '96px "Germania One"'; g.fillText('Wardrobe', PX / 2, 122);
      rows.forEach(([name, k], r) => { const y = top + r * rh, v = k ? OPTIONS[k][this.look[k]] : this.preset < 0 ? 'Your own mix' : PRESETS[this.preset].name; g.fillStyle = r % 2 ? '#e4d0a6' : '#ead9b3'; g.fillRect(44, y + 4, PX - 88, rh - 8); g.textAlign = 'left'; g.fillStyle = '#6d4a30'; g.font = '700 40px "Barlow Semi Condensed"'; g.fillText(name, 68, y + 64);
        for (const s of [0, 1]) { const x = s ? 906 : 370; g.fillStyle = hov === r * 2 + s ? '#b3561e' : '#4a3323'; g.beginPath(); g.roundRect(x, y + 10, 82, rh - 20, 16); g.fill(); g.fillStyle = '#fff6e0'; g.beginPath(); const c = x + 41, d = s ? 1 : -1; g.moveTo(c - d * 13, y + 28); g.lineTo(c + d * 19, y + rh / 2); g.lineTo(c - d * 13, y + rh - 28); g.fill(); }
        g.textAlign = 'center'; const sw = Array.isArray(v) ? v : typeof v === 'string' && v[0] === '#' ? [v] : null; if (sw) sw.forEach((c, i) => { const w = sw.length > 1 ? 72 : 240; g.fillStyle = c; g.strokeStyle = '#4a3323'; g.lineWidth = 4; g.beginPath(); g.roundRect(679 - w * sw.length / 2 + i * w + 3, y + 22, w - 6, rh - 44, 10); g.fill(); g.stroke(); }); else { g.fillStyle = '#2d1d14'; g.font = '700 46px "Barlow Semi Condensed"'; g.fillText(v, 679, y + 66); } }); t.needsUpdate = true;
    }; draw(); add(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: t }), 0, cy, .035);
    rows.forEach(([, k], r) => { for (const s of [0, 1]) this.targets.push({ row: k || 'preset', dir: s ? 1 : -1, mesh: this.#hit(add, .13, .115, ((s ? 947 : 411) / PX - .5) * W, cy + H / 2 - (top + (r + .5) * rh) / PY * H), onHover: (on) => { if (on) hov = r * 2 + s; else if (hov === r * 2 + s) hov = -1; draw(); }, onClick: () => { const d = s ? 1 : -1; if (k) { const n = OPTIONS[k].length; this.look = { ...this.look, [k]: (this.look[k] + d + n) % n }; this.preset = PRESETS.findIndex(p => Object.keys(OPTIONS).every(q => p[q] === this.look[q])); } else { this.preset = this.preset < 0 ? (d > 0 ? 0 : PRESETS.length - 1) : (this.preset + d + PRESETS.length) % PRESETS.length; this.look = cleanLook(PRESETS[this.preset]); } saveLook(this.look); this.double.setLook(this.look); this.dress = .5; draw(); } }); });
  }
  // ---- what you wear and what happens to you ----
  #gear(what) { const e = this.progress.s.equipped; for (const a of [this.me, this.double]) { if (what === 'sword') { a.setSword(ITEMS[e.sword]?.model); a.sword.visible = a === this.me && !!e.sword && !!this.ready; } a.wear(gearFor(e)); } this.combat.held = false; this.ready = true; }
  #news(event, d) {
    const say = (t, c) => this.hud.say(t, c); if (event === 'equip') this.#gear(d); if (event === 'gain') say(`+${d.exp} Exp${d.cash ? `   +$${d.cash}` : ''}`, '#ffd667'); if (event === 'level') { say(`Level ${d.level}! +${d.points} stat points`, '#9df5a4'); sfx.level(); this.combat.spark(this.pos.clone().setY(this.pos.y + 1), 3.5, '#ffe08a'); }
    if (event === 'unlock') say(`Level ${d.level} Reached! New island unlocked: ${d.island}!`, '#ffd667'); if (event === 'quest') say(`New quest: ${QUESTS[d].name}`); if (event === 'done') { say(`Quest complete: ${QUESTS[d].name}`, '#9df5a4'); sfx.coin(); }
  }
  killed(type) { for (const id of this.quests.kill(type)) this.hud.say(`Found: ${ITEMS[id].name}`, RARITY[ITEMS[id].rarity]); }
  /** Eats, drinks or drinks up an item. Returns what to tell the player. */
  use(id) { const u = ITEMS[id].use, c = this.combat, p = this.progress; if (!u || c.out) return 'Not now'; if (u.hp && c.hp >= p.maxHp) return 'You are already at full health'; if (u.energy && c.energy >= p.maxEnergy) return 'You are already full of energy'; if (!p.take(id)) return 'None left'; if (u.hp) c.hp = min(p.maxHp, c.hp + u.hp); if (u.energy) c.energy = min(p.maxEnergy, c.energy + u.energy); if (u.boost) p.boost(u.boost); sfx.coin(); return u.boost ? 'You learn twice as fast' : 'That did you good'; }
  #cast(i) { const no = this.melee.cast(i); if (no) { sfx.no(); this.hud.say(no, '#ff9a90'); } }
  #talk(a) { this.menu.show(SHOPS[a.name] ? 'shop' : 'talk', a); }
  // people within reach can be pointed at; while the menu is open only the menu can
  #aimable() {
    const m = this.menu, list = m.open ? [m.target] : [...this.targets]; if (!m.open) { if (!this.combat.bandits.some(a => !a.gone && !a.downed && hypot(a.pos.x - this.pos.x, a.pos.z - this.pos.z) < 7)) list.push(...this.hud.targets); /* never in the way of a fight */ for (const a of folk) if (a.kind !== 'bandit' && (SHOPS[a.name] || Object.values(QUESTS).some(q => q.giver === a.name))) { const near = hypot(a.pos.x - this.pos.x, a.pos.z - this.pos.z) < 3.6; if (near) { a.touch ||= { mesh: new THREE.Mesh(new THREE.BoxGeometry(.8, 1.9, .7).translate(0, .95, 0), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })), onHover: (on) => { a.ask.scale.setScalar(on ? 1.15 : 1); } }; a.touch.onClick = () => this.#talk(a); if (!a.touch.mesh.parent) a.root.add(a.touch.mesh); list.push(a.touch); } a.ask ||= a.root.add(label('Talk', '', '')).children.at(-1); a.ask.position.y = -.98; a.ask.visible = near; } }
    else for (const a of folk) if (a.ask) a.ask.visible = false; const key = list.map(t => t.mesh.id).join(); if (key !== this.aimKey) { this.aimKey = key; this.pointers.setTargets(list); }
  }
  start() { this.pointers.beams = false; this.pointers.setTargets(this.targets); this.pointers.enabled = true; this.redraw(); music.play(); }
  /** Standing players get a body of their own size. Seated players are raised to standing height instead. */
  setEyeHeight(y) { this.menu.hide(); const seated = y < 1.3; this.me.scale = seated ? 1 : clamp(y / EYE, .84, 1.28); this.lift = seated ? EYE - y : 0; this.pos.set(0, 0, 0); this.vy = 0; this.air = false; this.me.air = false; this.seen = null; this.pointers.xr.forEach(p => { p.grip.scale.setScalar(1); }); }
  /** Beaten: fade out, wake up on the green with full health. */
  defeated() { this.fade.to(1, .9).then(() => { if (this.gone) return; const { rig, pos } = this; if (this.renderer.xr.isPresenting) { rig.position.x -= pos.x; rig.position.z -= pos.z; rig.position.y = this.lift; this.seen = null; } pos.set(0, 0, 0); this.vy = 0; this.air = this.me.air = false; this.yaw = 0; if (!this.renderer.xr.isPresenting) this.me.place(0, 0, 0, 0); this.combat.revive(); this.fade.to(0, 1); }); }
  #draw() { const s = this.me.sword; if (!this.progress.s.equipped.sword) { sfx.no(); this.hud.say('No sword equipped. Open your inventory.', '#ff9a90'); return; } s.visible = !s.visible; this.me.swing = null; sfx.swing(.7); }
  #cut() { if (this.renderer.xr.isPresenting || this.combat.out) return; if (this.me.sword.visible ? this.me.attack() : this.me.punch()) setTimeout(() => sfx.swing(), 150); }
  update(dt) {
    this.t += dt; island.update(dt, this.t); this.ship.rotation.z = sin(this.t * .6) * .02; this.ship.position.y = SEA - .2 + sin(this.t * .8) * .15; const xr = this.renderer.xr.isPresenting, me = this.me; if (!dt) return;
    if (xr !== this.wasXR) { this.wasXR = xr; me.local = xr; me.b.head.scale.setScalar(xr ? .0001 : 1.1); this.pointers.xr.forEach(p => { p.model.visible = !xr; }); if (!xr) { this.lift = 0; me.scale = 1; } this.seen = null; }
    if (this.dress > 0 && (this.dress -= dt) <= 0) { me.setLook(this.look); }
    // sticks, buttons, keys
    let x = 0, y = 0, turn = 0, jump = false; const press = (k, on) => { const was = this.btn[k]; this.btn[k] = on; return on && !was; }, hands = {};
    if (xr) for (const s of this.renderer.xr.getSession()?.inputSources || []) { const p = s.gamepad, a = p?.axes; if (!a || a.length < 4) continue; const b = (i) => p.buttons[i]?.pressed || false; hands[s.handedness] = { grip: p.buttons[1]?.value || 0, trig: p.buttons[0]?.value || 0 }; if (s.handedness === 'left') { x = a[2]; y = a[3]; if (press('run', b(3))) this.running = !this.running; if (press('menu', b(7) || b(12))) this.menu.toggle(); /* 7 is the menu button in the official Quest controller profile, some browsers report 12 */ } else if (s.handedness === 'right') { turn = a[2]; jump = press('jump', b(4)); if (press('sword', b(1))) this.#draw(); if (press('next', b(5))) { this.slot = (this.slot + 1) % 4; sfx.press(); } if (press('fire', b(0)) && !this.menu.open && !this.pointers.xr.some(q => q.source?.handedness === 'right' && q.over)) this.#cast(this.slot); } }
    else { const k = (...c) => c.some(q => this.keys.has(q)) ? 1 : 0; x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'); y = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp'); jump = press('jump', !!k('Space')); this.running = !!k('ShiftLeft', 'ShiftRight'); }
    if (this.combat.out) { x = y = 0; jump = false; }
    const rig = this.rig, cam = this.camera, head = new THREE.Vector3(), look = new THREE.Vector3(), q = new THREE.Quaternion();
    if (xr) { if (abs(turn) < .4) this.turned = false; else if (!this.turned) { this.turned = true; cam.getWorldPosition(head); const a = -Math.sign(turn) * TURN[this.progress.s.settings.turn] * PI / 180; rig.position.sub(head).applyAxisAngle(UP, a).add(head); rig.rotation.y += a; } rig.updateMatrixWorld(true); }
    const neck = () => { cam.getWorldPosition(head); cam.getWorldQuaternion(q); return look.set(0, 0, .085 * me.scale).applyQuaternion(q).add(head); };
    if (xr) { neck(); if (this.seen) { this.pos.x = look.x; this.pos.z = look.z; } else { this.pos.set(look.x, ground(look.x, look.z, rig.position.y), look.z); me.place(this.pos.x, this.pos.y, this.pos.z, new THREE.Euler().setFromQuaternion(q, 'YXZ').y); this.seen = true; } }
    // walking on the island: slopes, steps, walls and the water's edge
    const from = this.pos.clone(), n = hypot(x, y); if (n < .15) { x = y = 0; if (xr) this.running = false; } else { const sp = (this.running ? 5.2 : 2.3) * this.progress.speed * min(1, n) * dt / n, a = xr ? new THREE.Euler().setFromQuaternion(q, 'YXZ').y : this.yaw; this.pos.x += (x * cos(a) + y * sin(a)) * sp; this.pos.z += (-x * sin(a) + y * cos(a)) * sp; }
    if (this.dash) { const d = this.dash; this.pos.x += d.x * d.v * dt; this.pos.z += d.z * d.v * dt; if ((d.t -= dt) <= 0) this.dash = null; }
    collide(this.pos); const ok = (a, b) => canStand(a, b, this.pos.y); if (!ok(this.pos.x, this.pos.z)) { if (ok(this.pos.x, from.z)) this.pos.z = from.z; else if (ok(from.x, this.pos.z)) this.pos.x = from.x; else { this.pos.x = from.x; this.pos.z = from.z; } }
    const gy = ground(this.pos.x, this.pos.z, this.pos.y); if (jump && !this.air) { this.vy = 4.7; this.air = true; me.jump(); sfx.jump(); } if (!this.air && this.pos.y - gy > .55) { this.air = true; this.vy = 0; me.jump(); }
    if (this.air) { this.vy -= 11.5 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= gy && this.vy <= 0) { this.pos.y = gy; this.air = false; me.land(-this.vy); sfx.land(); this.vy = 0; } } else this.pos.y += (gy - this.pos.y) * (1 - Math.exp(-18 * dt));
    // body
    const old = me.phase; me.pos.copy(this.pos); let tr = null;
    if (xr) {
      rig.position.x += this.pos.x - look.x; rig.position.z += this.pos.z - look.z; rig.position.y = this.pos.y + this.lift; rig.updateMatrixWorld(true); neck(); const hy = new THREE.Euler().setFromQuaternion(q, 'YXZ').y, off = wrap(hy - me.yaw); if (abs(off) > .45 || me.speed > .3) me.yaw += off * (1 - Math.exp(-7 * dt));
      tr = { head: { p: head, q }, hands: {} }; for (const p of this.pointers.xr) { const hd = p.source?.handedness, h = hands[hd]; if (!h || !p.grip.visible) continue; const R = hd === 'right', held = R && me.sword.visible; tr.hands[R ? 'R' : 'L'] = { p: p.grip.getWorldPosition(new THREE.Vector3()), q: p.grip.getWorldQuaternion(new THREE.Quaternion()), curl: held || me.fist ? 1 : .2 + .75 * max(h.grip, h.trig * .6), point: !held && !me.fist && h.grip > .5 && h.trig < .3 }; }
    } else {
      if (n > .15) { const a = this.yaw + Math.atan2(-x, -y); me.yaw += wrap(a - me.yaw) * (1 - Math.exp(-11 * dt)); } else if (me.swing) me.yaw += wrap(this.yaw - me.yaw) * (1 - Math.exp(-11 * dt));
      rig.position.copy(this.pos); let d = 3.5; const v = new THREE.Vector3(sin(this.yaw) * cos(this.pitch), -sin(this.pitch), cos(this.yaw) * cos(this.pitch)), eye = new THREE.Vector3(); for (let i = 1; i <= 8; i++) { eye.copy(this.pos).addScaledVector(v, i / 8 * 3.5); eye.y += 1.2; const c = collide(eye.clone(), .15); if (eye.y + .2 < ground(eye.x, eye.z, eye.y) || hypot(c.x - eye.x, c.z - eye.z) > .02) { d = max(.9, (i - 1) / 8 * 3.5); break; } } this.dist = min(d, (this.dist ?? d) + dt * 4); cam.position.set(0, 1.62, 0).addScaledVector(v, this.dist); cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    }
    me.update(dt, tr); this.combat.update(dt, xr); this.melee.update(dt, xr); me.fist = !me.sword.visible && !this.menu.open && this.combat.bandits.some(a => !a.gone && !a.downed && hypot(a.pos.x - this.pos.x, a.pos.z - this.pos.z) < 4); if (!this.air && me.speed > .4 && floor2(old) !== floor2(me.phase)) sfx.step(me.run > .5); if (xr && me.sword.visible && me.trail.speed > 5.5 && !(this.whoosh > this.t)) { this.whoosh = this.t + .32; sfx.swing(min(1.3, me.trail.speed / 9)); }
    this.#mirror(dt, tr); this.#folk(dt); this.#aimable(); this.menu.update(dt); this.hud.update(dt);
  }
  // the double copies you like a mirror while you stand in front of the wardrobe
  #mirror(dt, tr) {
    const d = this.double, me = this.me; d.root.visible = hypot(this.pos.x, this.pos.z) < 30; if (!d.root.visible) return; d.sword.visible = me.sword.visible; d.scale = me.scale; let m = null;
    if (tr && hypot(this.pos.x, this.pos.z) < 7) { const a = -me.yaw, b = d.yaw, pq = new THREE.Quaternion(), flip = ({ p, q, ...o }) => { const v = p.clone().sub(me.pos).applyAxisAngle(UP, a); v.x *= -1; const k = pq.setFromAxisAngle(UP, a).clone().multiply(q); k.y *= -1; k.z *= -1; return { ...o, p: v.applyAxisAngle(UP, b).add(d.pos), q: pq.setFromAxisAngle(UP, b).clone().multiply(k) }; }; m = { head: flip(tr.head), hands: {} }; if (tr.hands.L) m.hands.R = flip(tr.hands.L); if (tr.hands.R) m.hands.L = flip(tr.hands.R); d.sword.visible = false; } d.update(dt, m);
  }
  #folk(dt) {
    for (const a of folk) {
      const dx = this.pos.x - a.pos.x, dz = this.pos.z - a.pos.z, d = hypot(dx, dz); a.root.visible = d < 70 && !a.gone; a.trail.mesh.visible &&= a.root.visible; if (!a.root.visible) { if (a.gone) this.combat.bandit(a, dt, d); continue; } a.model.setDetail(d < (a.kind === 'bandit' ? 9 : 16)); a.tag.visible = d < 28; if (a.tag.ring) a.tag.ring.scale.setScalar(1 + sin(this.t * 2.4) * .04);
      a.due = (a.due || 0) + dt; if (d > 25 && a.due < .055) continue; const s = min(.1, a.due); a.due = 0; const see = d < 7 ? clamp(wrap(Math.atan2(-dx, -dz) - a.yaw), -1.1, 1.1) : 0; a.lookYaw = (a.lookYaw || 0) + (see - (a.lookYaw || 0)) * (1 - Math.exp(-5 * s));
      if (a.kind === 'bandit') this.combat.bandit(a, s, d);
      a.update(s);
    }
  }
  dispose() {
    this.gone = true; this.stop(); this.menu.dispose(); this.hud.dispose(); this.combat.dispose(); this.pointers.beams = true; music.stop(); removeEventListener('keydown', this.kd); removeEventListener('keyup', this.ku); removeEventListener('blur', this.blur); this.renderer.domElement.removeEventListener('pointerdown', this.pd); removeEventListener('pointermove', this.pm); removeEventListener('pointerup', this.pu); this.pointers.setTargets([]); this.pointers.xr.forEach(p => { p.model.visible = true; });
    this.group.remove(island.group); for (const a of folk) { if (a.ask) a.ask.visible = false; a.root.removeFromParent(); a.trail.mesh.removeFromParent(); } this.me.dispose(); this.double.dispose(); this.renderer.shadowMap.enabled = false; this.moon.shadow.map?.dispose(); this.own.traverse(o => { o.geometry?.dispose(); const m = o.material; if (m?.map?.isCanvasTexture) m.map.dispose(); m?.dispose?.(); }); this.skyMap.renderTarget?.dispose(); this.skyMap.dispose();
  }
}
const floor2 = (p) => Math.floor(p * 2);
