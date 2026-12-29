import * as THREE from 'three';
import { FACTIONS, factions } from './faction.js';
import { tex, bakeSky, makeSky, makeOcean, canvasTex, woodMat, shipCard } from './environment.js';
import { buildIsland, ground, collide, canStand, roofAt, surfaceAt, shoreMap, SEA, ARENAS } from './island.js';
import { Avatar } from './avatar.js';
import { EYE, OPTIONS, PRESETS, cleanLook, loadLook, saveLook } from './character.js';
import { Ghosts } from './ghosts.js';
import { Combat, inField } from './combat.js';
import { Progress } from './progress.js';
import { Quests } from './quests.js';
import { Melee } from './melee.js';
import { Menu, Hud, TURN } from './menu.js';
import { gearFor } from './gear.js';
import { pulse } from './input.js';
import { DASH, ENEMIES, ITEMS, QUESTS, RARITY, SHOPS } from './data.js';
import { sfx, music, ambience } from './audio.js';
import { Traces, Weather } from './effects.js';
import { wind } from './nature.js';
import { Net } from './net.js';
// Rookie Island: walking, jumping, sword, your own body, the wardrobe and the islanders. The fighting is in combat.js and melee.js, levels and belongings in progress.js, the menu in menu.js.
const { sin, cos, PI, abs, min, max, hypot } = Math, clamp = THREE.MathUtils.clamp, UP = THREE.Object3D.DEFAULT_UP, wrap = (a) => Math.atan2(sin(a), cos(a)), GREEN = '#46f04a';
const L = (hair, hairColor, face, eyes, skin, clothes, colors, extra, body) => ({ hair, hairColor, face, eyes, skin, top: clothes, colors, bottom: clothes, colors2: colors, extra, body });
const BANDITS = [L(5, 1, 2, 4, 2, 0, 3, 1, 0), L(2, 0, 2, 2, 1, 3, 4, 3, 0)];
const FOLK = [ // name, tag, colour, x, z, facing, stance, look
  ['Quest Giver', '?', '#ffd43a', 26.4, 15.4, 2.1, 'wave', L(2, 1, 1, 1, 1, 1, 4, 0, 0)], ['Fruit Seller', '$', GREEN, -30.2, 21.4, -2.3, 'hip', L(4, 3, 3, 1, 2, 2, 5, 0, 1)], ['Sword Seller', '$', GREEN, -38.8, 32.6, -2.0, 'cross', L(5, 4, 2, 0, 3, 0, 1, 3, 0)],
  ['Boat Seller', '$', GREEN, -26, 93, .1, 'wave', L(1, 0, 0, 5, 3, 3, 4, 1, 1)], ['Boat Seller', '$', GREEN, -12, 115, -.4, 'cross', L(0, 2, 1, 1, 0, 2, 2, 1, 0)], ['Marine Recruiter', '!', '#f4f8ff', -49, 53, -1.2, 'hip', L(2, 3, 1, 0, 0, 1, 2, 0, 0)],
  ...ARENAS.flatMap(F => [0, 1, 2, 3, 4].map(i => ['bandit', '', '', F.x + cos(i * 1.26) * 10, F.z + sin(i * 1.26) * 10, i, 'bandit', BANDITS[i % 2]])),
];
let island, folk; // built once behind the loading bar, then kept for the whole visit
export async function prepareWorld(onProgress) {
  const rest = () => new Promise(r => setTimeout(r)); island = buildIsland(); onProgress?.(.3); await rest(); folk = [];
  for (const [i, [name, tag, color, x, z, yaw, stance, look]] of FOLK.entries()) { const a = new Avatar({ ...look, head: i % 8 }, { ground, sheet: 256 }); a.place(x, ground(x, z, 0), z, yaw); a.home0 = { x, z, yaw }; a.kind = stance; a.stance = stance === 'bandit' ? null : stance; const foe = ENEMIES[name]; a.type = foe && name; a.name = foe ? foe.name : name; a.tag = foe ? label(`${foe.name} [Lv. ${foe.level}]`) : label(name, tag, color); a.root.add(a.tag); folk.push(a); onProgress?.(.3 + .7 * (i + 1) / FOLK.length); await rest(); }
}
function label(name, tag, color) {
  const g = new THREE.Group(), t = canvasTex(512, 256, (c) => { c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = '#101018'; c.fillStyle = color; if (tag) { c.font = '150px "Germania One"'; c.lineWidth = 20; c.strokeText(tag, 256, 130); c.fillText(tag, 256, 130); } c.font = tag ? '700 56px "Barlow Semi Condensed"' : '700 50px Merriweather'; c.lineWidth = tag ? 12 : 9; c.strokeText(name, 256, 220, 500); c.fillStyle = '#fff'; c.fillText(name, 256, 220, 500); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(1.2, .6, 1); s.position.y = 2.22; g.add(s);
  if (tag) { const r = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 48).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .75, depthWrite: false })); r.position.y = .06; g.add(r); g.ring = r; } return g;
}
export class World {
  constructor({ renderer, pointers, rig, camera, fade, onLeave }) {
    const id = this.id = factions.current, f = FACTIONS[id], pir = id === 'pirates'; Object.assign(this, { renderer, pointers, rig, camera, fade, onLeave }); this.t = 0; this.keys = new Set(); const g = this.group = new THREE.Group(); this.own = new THREE.Group(); g.add(this.own, island.group);
    this.skyMap = bakeSky(renderer, 2); this.own.add(this.sky = makeSky(this.skyMap, true), makeOcean(this.skyMap, SEA, 2, shoreMap()), this.hemi = new THREE.HemisphereLight('#c3cffb', '#7d7060', 2.1));
    const moon = this.moon = new THREE.DirectionalLight('#f1ecff', 2.2); moon.position.set(-72, 99, -88); moon.target.position.set(0, 0, 20); moon.castShadow = true; moon.shadow.mapSize.set(4096, 4096); Object.assign(moon.shadow.camera, { left: -118, right: 105, top: 112, bottom: -105, near: 10, far: 330 }); moon.shadow.normalBias = .25; this.own.add(moon, moon.target);
    renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; // the scenery never moves, so its shadows are drawn once
    this.ship = shipCard(f.art + '-ship', 34); this.ship.position.set(-74, SEA - .2, 128); this.ship.rotation.y = 2.6; this.own.add(this.ship);
    for (const a of folk) g.add(a.root);
    this.look = loadLook(); this.me = new Avatar(this.look, { ground, sheet: 512 }); this.double = new Avatar(this.look, { ground: () => .12, sheet: 1024 }); g.add(this.me.root, this.double.root); this.double.place(-1.75, .12, -3.5, PI - .5); this.#stand();
    this.pos = new THREE.Vector3(0, 0, 0); this.vy = 0; this.air = false; this.running = false; this.lift = 0; this.yaw = 0; this.pitch = -.12; this.btn = {};
    this.traces = new Traces(this.own); this.weather = new Weather(this.own, this.sky, this.hemi, moon); this.wet = 0; ambience.start({ shore: island.shore, trees: island.trees, gull: (i) => this.weather.gull(i, this.t) });
    this.progress = new Progress(); this.quests = new Quests(this.progress); this.combat = new Combat(this, folk.filter(a => a.kind === 'bandit')); this.melee = new Melee(this); this.net = new Net(this, (name) => label(name, '', '')); this.menu = new Menu(this); this.hud = new Hud(this); this.dash = this.leap = this.fly = null; this.rest = 0; this.slot = 0; this.ghosts = new Ghosts(this.own); this.#gear('sword'); this.stop = this.progress.on((e, d) => this.#news(e, d)); this.targets = []; this.#sign(f, pir); this.#wardrobe();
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
      g.fillStyle = '#4a3323'; g.font = '600 40px "Barlow Semi Condensed"'; (this.renderer.xr.isPresenting ? ['Menu button: menu     Right grip: sword     A: jump', 'B: next ability     Right trigger: use it     Click right stick: dash'] : ['WASD: walk     Shift: run     Space: jump     M: menu', 'E: sword     F: attack     Z, X, C, V: abilities']).forEach((s, i) => g.fillText(s, 512, 330 + i * 56));
      g.fillStyle = armed ? '#b3261e' : hov ? '#6d4a30' : '#4a3323'; g.beginPath(); g.roundRect(152, 470, 720, 160, 22); g.fill(); g.fillStyle = '#fff6e0'; g.font = '700 62px "Barlow Semi Condensed"'; g.fillText(armed ? 'Select again to confirm' : 'Change faction', 512, 572); t.needsUpdate = true;
    }; draw(); this.redraw = draw; add(new THREE.PlaneGeometry(1.16, .816), new THREE.MeshBasicMaterial({ map: t }), 0, 1.42, .035);
    this.targets.push({ mesh: this.#hit(add, .88, .25, 0, 1.42 + .408 - 550 / 720 * .816), onHover: (on) => { hov = on; if (!on) armed = 0; draw(); }, onClick: () => { if (!armed) { armed = 1; draw(); return; } this.pointers.enabled = false; this.onLeave(); } });
  }
  // a small stand under the double, so every outfit can be seen from the soles up
  #stand() { const g = new THREE.Group(), add = (r0, r1, h, y, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 40), m); o.position.y = y; g.add(o); }; g.position.set(-1.75, 0, -3.5); add(.62, .66, .1, .05, woodMat(.4, .2, '#9a7460')); add(.58, .58, .02, .11, woodMat(.4, .4, '#c49a78')); add(.635, .635, .018, .092, new THREE.MeshLambertMaterial({ color: '#e6b04a' })); this.own.add(g); }
  // wardrobe board: every change shows on the double beside it at once, and on your own body a moment later
  #wardrobe() {
    const TABS = [['Looks', [['Character', null], ['Build', 'body'], ['Face shape', 'head'], ['Hair', 'hair'], ['Hair colour', 'hairColor'], ['Face', 'face'], ['Eyes', 'eyes'], ['Skin', 'skin'], ['Accessory', 'extra'], ['View', 'view']]], ['Tops & Bottoms', [['Top', 'top'], ['Top colour', 'colors'], ['Bottom', 'bottom'], ['Bottom colour', 'colors2'], ['View', 'view']]]];
    const W = 1.3, H = 1.5, cy = 1.3, PX = 1040, PY = 1200, top = 256, rh = 90, VIEWS = ['Front', 'Front right', 'Right side', 'Back right', 'Back', 'Back left', 'Left side', 'Front left'], add = this.#board(-3.05, -2.25, .72, W, H, cy), [g, t] = this.#canvas(PX, PY); let hov = null; this.tab = 0; this.view = 0; this.preset = PRESETS.findIndex(p => Object.keys(OPTIONS).every(k => p[k] === this.look[k]));
    const draw = () => {
      g.fillStyle = '#efdfbd'; g.fillRect(0, 0, PX, PY); g.strokeStyle = '#4a3323'; g.lineWidth = 14; g.strokeRect(20, 20, PX - 40, PY - 40); g.textAlign = 'center'; g.fillStyle = '#4a3323'; g.font = '96px "Germania One"'; g.fillText('Wardrobe', PX / 2, 122);
      TABS.forEach(([name], i) => { const on = this.tab === i; g.fillStyle = on ? '#b3561e' : hov === `tab${i}` ? '#8a6242' : '#6d4a30'; g.beginPath(); g.roundRect(48 + i * 476, 150, 468, 88, 18); g.fill(); g.fillStyle = '#fff6e0'; g.font = '700 48px "Barlow Semi Condensed"'; g.fillText(name, 282 + i * 476, 211); });
      TABS[this.tab][1].forEach(([name, k], r) => { const y = top + r * rh, o = k === 'view' ? VIEWS[this.view] : k && OPTIONS[k][this.look[k]], v = k ? o.name || o : this.preset < 0 ? 'Your own mix' : PRESETS[this.preset].name; g.fillStyle = r % 2 ? '#e4d0a6' : '#ead9b3'; g.fillRect(44, y + 4, PX - 88, rh - 8); g.textAlign = 'left'; g.fillStyle = '#6d4a30'; g.font = '700 40px "Barlow Semi Condensed"'; g.fillText(name, 68, y + (OPTIONS[k] ? 44 : 58)); if (OPTIONS[k]) { g.font = '600 26px "Barlow Semi Condensed"'; g.fillText(`${this.look[k] + 1} of ${OPTIONS[k].length}`, 68, y + 74); }
        for (const s of [0, 1]) { const x = s ? 906 : 370; g.fillStyle = hov === (k || 'preset') + s ? '#b3561e' : '#4a3323'; g.beginPath(); g.roundRect(x, y + 9, 82, rh - 18, 14); g.fill(); g.fillStyle = '#fff6e0'; g.beginPath(); const c = x + 41, d = s ? 1 : -1; g.moveTo(c - d * 13, y + 25); g.lineTo(c + d * 19, y + rh / 2); g.lineTo(c - d * 13, y + rh - 25); g.fill(); }
        g.textAlign = 'center'; const sw = Array.isArray(v) ? v : typeof v === 'string' && v[0] === '#' ? [v] : null; if (sw) sw.forEach((c, i) => { const w = sw.length > 1 ? 72 : 240; g.fillStyle = c; g.strokeStyle = '#4a3323'; g.lineWidth = 4; g.beginPath(); g.roundRect(679 - w * sw.length / 2 + i * w + 3, y + 18, w - 6, rh - 36, 10); g.fill(); g.stroke(); }); else { g.fillStyle = '#2d1d14'; g.font = '700 46px "Barlow Semi Condensed"'; g.fillText(v, 679, y + 61, 430); } }); t.needsUpdate = true;
    }; draw(); add(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: t }), 0, cy, .035); const spot = (px, py, w, h) => this.#hit(add, w / PX * W, h / PY * H, (px / PX - .5) * W, cy + H / 2 - py / PY * H), hover = (key) => (on) => { if (on) hov = key; else if (hov === key) hov = null; draw(); };
    TABS.forEach((_, i) => this.targets.push({ mesh: spot(282 + i * 476, 194, 468, 92), onHover: hover(`tab${i}`), onClick: () => { this.tab = i; draw(); } }));
    TABS.forEach(([, rows], tab) => rows.forEach(([, k], r) => { for (const s of [0, 1]) this.targets.push({ row: k || 'preset', dir: s ? 1 : -1, tab, mesh: spot(s ? 947 : 411, top + (r + .5) * rh, 104, 84), onHover: hover((k || 'preset') + s), onClick: () => { const d = s ? 1 : -1; if (k === 'view') { this.view = (this.view + d + 8) % 8; this.double.yaw = PI - .5 + this.view * PI / 4; draw(); return; } if (k) { const n = OPTIONS[k].length; this.look = { ...this.look, [k]: (this.look[k] + d + n) % n }; this.preset = PRESETS.findIndex(p => Object.keys(OPTIONS).every(q => p[q] === this.look[q])); } else { this.preset = this.preset < 0 ? (d > 0 ? 0 : PRESETS.length - 1) : (this.preset + d + PRESETS.length) % PRESETS.length; this.look = cleanLook(PRESETS[this.preset]); } saveLook(this.look); this.double.setLook(this.look); this.dress = .5; draw(); } }); }));
  }
  // ---- what you wear and what happens to you ----
  #gear(what) { const e = this.progress.s.equipped; for (const a of [this.me, this.double]) { if (what === 'sword') { a.setSword(ITEMS[e.sword]?.model); a.sword.visible = a === this.me && !!e.sword && !!this.ready; } a.wear(gearFor(e, this.look.hair)); } this.combat.held = false; this.ready = true; }
  #news(event, d) {
    const say = (t, c) => this.hud.say(t, c); if (event === 'equip') this.#gear(d); if (event === 'gain') say(`+${d.exp} Exp${d.cash ? `   +$${d.cash}` : ''}`, '#ffd667'); if (event === 'level') { say(`Level ${d.level}! +${d.points} stat points`, '#9df5a4'); sfx.level(); this.combat.refill = true; this.combat.spark(this.pos.clone().setY(this.pos.y + 1), 3.5, '#ffe08a'); }
    if (event === 'unlock') say(`Level ${d.level} Reached! New island unlocked: ${d.island}!`, '#ffd667'); if (event === 'quest') say(`New quest: ${QUESTS[d].name}`); if (event === 'done') { say(`Quest complete: ${QUESTS[d].name}`, '#9df5a4'); sfx.coin(); this.combat.refill = true; } if (event === 'mastery') for (const m of d.moves) say(`${ITEMS[d.id].name} mastery ${d.level}: ${m} unlocked!`, '#ffd667');
  }
  /** skill: the last blow came from fists or a move, which trains that style. */
  killed(type, skill) { if (skill) this.progress.train(ENEMIES[type].exp); for (const id of this.quests.kill(type)) this.hud.say(`Found: ${ITEMS[id].name}`, RARITY[ITEMS[id].rarity]); }
  /** Eats, drinks or drinks up an item. Returns what to tell the player. */
  use(id) { const u = ITEMS[id].use, c = this.combat, p = this.progress; if (!u || c.out) return 'Not now'; if (u.hp && c.hp >= p.maxHp) return 'You are already at full health'; if (u.energy && c.energy >= p.maxEnergy) return 'You are already full of energy'; if (!p.take(id)) return 'None left'; if (u.hp) c.hp = min(p.maxHp, c.hp + u.hp); if (u.energy) c.energy = min(p.maxEnergy, c.energy + u.energy); if (u.boost) p.boost(u.boost); sfx.coin(); return u.boost ? 'You learn twice as fast' : 'That did you good'; }
  #cast(i) { const no = this.melee.cast(i); if (no) { sfx.no(); this.hud.say(no, '#ff9a90'); } }
  // ---- being moved ----
  /** Thrown back by a bandit's fifth punch. */
  shove(x, z, v, t) { if (this.combat.out || this.leap || this.dash?.knock) return; this.dash = { x, z, v, t, knock: true, level: true }; }
  land() { this.fly = null; this.vy = 0; this.me.flip = 0; }
  /** x, y: a stick direction. Seen from your head, but level, so looking up or down never sends you there. */
  #dash(x, y) {
    const c = this.combat, l = hypot(x, y); if (!l || this.rest > 0 || c.out || this.dash || this.leap || this.fly || this.melee.busy || this.menu.open) return; if (!c.spend(DASH.energy * DASH.perk)) { sfx.no(); this.hud.say('Not enough energy', '#ff9a90'); return; }
    const a = new THREE.Euler().setFromQuaternion(this.camera.getWorldQuaternion(new THREE.Quaternion()), 'YXZ').y, d = DASH.distance * DASH.stud * (inField(this.pos, 1.5) ? 1 : DASH.safeZone); this.turned = true; this.rest = DASH.time + DASH.cooldown;
    this.dash = { x: (x * cos(a) + y * sin(a)) / l, z: (-x * sin(a) + y * cos(a)) / l, t: DASH.time, v: d / DASH.time, level: true, color: DASH.color || OPTIONS.skin[this.look.skin], puff: 0 }; sfx.dash(); this.traces.step(this.pos, this.me.yaw, this.air ? '' : surfaceAt(this.pos.x, this.pos.z, this.pos.y), 1); pulse(this.pointers.xr.find(p => p.source?.handedness === 'right'), .4, 60);
  }
  #talk(a) { this.menu.show(SHOPS[a.name] ? 'shop' : 'talk', a); }
  // people within reach can be pointed at; while the menu is open only the menu can
  #aimable() {
    const m = this.menu, list = m.open ? [m.target] : this.targets.filter(t => t.tab === undefined || t.tab === this.tab); if (!m.open) for (const a of folk) if (a.kind !== 'bandit' && (SHOPS[a.name] || Object.values(QUESTS).some(q => q.giver === a.name))) { const near = hypot(a.pos.x - this.pos.x, a.pos.z - this.pos.z) < 3.6; if (near) { a.touch ||= { mesh: new THREE.Mesh(new THREE.BoxGeometry(.8, 1.9, .7).translate(0, .95, 0), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })), onHover: (on) => { a.ask.scale.setScalar(on ? 1.15 : 1); } }; a.touch.onClick = () => this.#talk(a); if (!a.touch.mesh.parent) a.root.add(a.touch.mesh); list.push(a.touch); } a.ask ||= a.root.add(label('Talk', '', '')).children.at(-1); a.ask.position.y = -.98; a.ask.visible = near; }
    else for (const a of folk) if (a.ask) a.ask.visible = false; const key = list.map(t => t.mesh.id).join(); if (key !== this.aimKey) { this.aimKey = key; this.pointers.setTargets(list); }
  }
  start() { this.pointers.beams = false; this.pointers.setTargets(this.targets); this.pointers.enabled = true; this.redraw(); music.play(); }
  /** Standing players get a body of their own size. Seated players are raised to standing height instead. */
  setEyeHeight(y) { this.menu.hide(); this.land(); this.dash = this.leap = null; const seated = y < 1.3; this.me.scale = seated ? 1 : clamp(y / EYE, .84, 1.28); this.lift = seated ? EYE - y : 0; this.pos.set(0, 0, 0); this.vy = 0; this.air = false; this.me.air = false; this.seen = null; this.pointers.xr.forEach(p => { p.grip.scale.setScalar(1); }); }
  /** Beaten: fade out, wake up on the green with full health. */
  defeated() { this.fade.to(1, .9).then(() => { if (this.gone) return; const { rig, pos } = this; if (this.renderer.xr.isPresenting) { rig.position.x -= pos.x; rig.position.z -= pos.z; rig.position.y = this.lift; this.seen = null; } pos.set(0, 0, 0); this.land(); this.dash = this.leap = null; this.air = this.me.air = false; this.yaw = 0; if (!this.renderer.xr.isPresenting) this.me.place(0, 0, 0, 0); this.combat.revive(); this.fade.to(0, 1); }); }
  #draw() { const s = this.me.sword; if (!this.progress.s.equipped.sword) return; s.visible = !s.visible; this.me.swing = null; sfx.swing(.7); }
  #cut() { if (this.renderer.xr.isPresenting || this.combat.out) return; if (this.me.sword.visible ? this.me.attack() : this.me.punch()) setTimeout(() => sfx.swing(), 150); }
  update(dt) {
    this.t += dt; island.update(dt, this.t, this.pos); this.ship.rotation.z = sin(this.t * .6) * .02; this.ship.position.y = SEA - .2 + sin(this.t * .8) * .15; const xr = this.renderer.xr.isPresenting, me = this.me; if (!dt) return;
    if (xr !== this.wasXR) { this.wasXR = xr; me.local = xr; me.b.head.scale.setScalar(xr ? .0001 : 1.1); this.pointers.xr.forEach(p => { p.model.visible = !xr; }); if (!xr) { this.lift = 0; me.scale = 1; } this.seen = null; }
    if (this.dress > 0 && (this.dress -= dt) <= 0) { me.setLook(this.look); if (this.progress.s.equipped.accessory) this.#gear(); }
    // sticks, buttons, keys
    this.rest -= dt; let x = 0, y = 0, turn = 0, jump = false, dash = null; const press = (k, on) => { const was = this.btn[k]; this.btn[k] = on; return on && !was; }, hands = {};
    if (xr) for (const s of this.renderer.xr.getSession()?.inputSources || []) { const p = s.gamepad, a = p?.axes; if (!a || a.length < 4) continue; const b = (i) => p.buttons[i]?.pressed || false; hands[s.handedness] = { grip: p.buttons[1]?.value || 0, trig: p.buttons[0]?.value || 0 }; if (s.handedness === 'left') { x = a[2]; y = a[3]; if (press('run', b(3))) this.running = !this.running; if (press('menu', b(7) || b(12))) this.menu.toggle(); /* 7 is the menu button in the official Quest controller profile, some browsers report 12 */ } else if (s.handedness === 'right') {
      // Tilting the right stick turns; clicking it dashes the way it leans, or the way you walk, or forward.
      const far = hypot(a[2], a[3]); turn = b(3) || abs(a[3]) > abs(a[2]) ? 0 : a[2]; if (press('stick', b(3))) dash = far > .3 ? [a[2], a[3]] : [x, y || -(hypot(x, y) < .15)];
      jump = press('jump', b(4)); if (press('sword', b(1))) this.#draw(); if (press('next', b(5)) && this.melee.style.abilities.length) { this.slot = (this.slot + 1) % 4; sfx.press(); } if (press('fire', b(0)) && !this.menu.open && !this.pointers.xr.some(q => q.source?.handedness === 'right' && q.over)) this.#cast(this.slot); } }
    else { const k = (...c) => c.some(q => this.keys.has(q)) ? 1 : 0; x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'); y = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp'); jump = press('jump', !!k('Space')); this.running = !!k('ShiftLeft', 'ShiftRight'); }
    if (this.combat.out || this.leap || this.fly || this.dash?.knock) { x = y = 0; jump = false; }
    const rig = this.rig, cam = this.camera, head = new THREE.Vector3(), look = new THREE.Vector3(), q = new THREE.Quaternion();
    if (xr) { if (abs(turn) < .4) this.turned = false; else if (!this.turned) { this.turned = true; cam.getWorldPosition(head); const a = -Math.sign(turn) * TURN[this.progress.s.settings.turn] * PI / 180; rig.position.sub(head).applyAxisAngle(UP, a).add(head); rig.rotation.y += a; } rig.updateMatrixWorld(true); if (dash) this.#dash(...dash); }
    const neck = () => { cam.getWorldPosition(head); cam.getWorldQuaternion(q); return look.set(0, 0, .085 * me.scale).applyQuaternion(q).add(head); };
    if (xr) { neck(); if (this.seen) { this.pos.x = look.x; this.pos.z = look.z; } else { this.pos.set(look.x, ground(look.x, look.z, rig.position.y), look.z); me.place(this.pos.x, this.pos.y, this.pos.z, new THREE.Euler().setFromQuaternion(q, 'YXZ').y); this.seen = true; } }
    // walking on the island: slopes, steps, walls and the water's edge
    const from = this.pos.clone(), n = hypot(x, y); if (n < .15) { x = y = 0; if (xr) this.running = false; } else { const sp = (this.running ? 5.2 : 2.3) * this.progress.speed * min(1, n) * dt / n, a = xr ? new THREE.Euler().setFromQuaternion(q, 'YXZ').y : this.yaw; this.pos.x += (x * cos(a) + y * sin(a)) * sp; this.pos.z += (-x * sin(a) + y * cos(a)) * sp; }
    if (this.dash) { // in short steps, so a fast dash never passes through a wall
      const d = this.dash, p = this.pos, time = min(dt, d.t), n = Math.ceil(d.v * time / .15) || 1; for (let i = 0; i < n; i++) { const ax = p.x, az = p.z; p.x += d.x * d.v * time / n; p.z += d.z * d.v * time / n; collide(p); if (!canStand(p.x, p.z, p.y)) { p.x = ax; p.z = az; break; } const g = ground(p.x, p.z, p.y); if (!this.air && p.y - g < .55 || g > p.y) p.y = g; } from.copy(p);
      if (d.color && (d.puff -= dt) <= 0) { d.puff = DASH.time / 3; this.ghosts.spawn(me.model, d.color); for (const h of [.15, .8, 1.4]) this.combat.spark(new THREE.Vector3(p.x - d.x * .5 + (Math.random() - .5) * .5, p.y + h, p.z - d.z * .5 + (Math.random() - .5) * .5), .8, d.color); } if ((d.t -= dt) <= 0) { this.dash = null; if (!d.knock) sfx.brake(); }
    } this.ghosts.update(dt);
    if (this.fly) { // Blast Off: a flip, then slowly forward to where you look
      const f = this.fly, p = this.pos; f.t += dt; if (f.t < .5) { p.y += 3 * dt; me.flip = xr ? 0 : f.t / .5 * 2 * PI; /* your view never flips in a headset */ } else { me.flip = 0; const v = xr ? new THREE.Vector3(0, 0, -1).applyQuaternion(q) : new THREE.Vector3(-sin(this.yaw) * cos(this.pitch), sin(this.pitch), -cos(this.yaw) * cos(this.pitch)); p.addScaledVector(v, 4.5 * dt); if (!xr) me.yaw = this.yaw; }
      const g = ground(p.x, p.z, p.y), roof = roofAt(p.x, p.z); p.y = clamp(p.y, g + .4, g + 14); if (roof && p.y + 1.7 > roof.y0 && p.y < roof.y1) { p.x = from.x; p.z = from.z; } if ((f.puff = (f.puff || 0) - dt) <= 0) { f.puff = .07; this.combat.spark(new THREE.Vector3(p.x + (Math.random() - .5) * .3, p.y - .1, p.z + (Math.random() - .5) * .3), 1.1, Math.random() < .5 ? '#ff8a3a' : '#ffe08a'); }
      const c = this.combat; c.energy = max(0, c.energy - 5 * dt); c.tired = 0; if (!c.energy) { c.empty = true; this.land(); }
    }
    collide(this.pos); const ok = (a, b) => canStand(a, b, this.pos.y); if (!ok(this.pos.x, this.pos.z)) { if (ok(this.pos.x, from.z)) this.pos.z = from.z; else if (ok(from.x, this.pos.z)) this.pos.x = from.x; else { this.pos.x = from.x; this.pos.z = from.z; } }
    const gy = ground(this.pos.x, this.pos.z, this.pos.y); if (jump && !this.air) { this.vy = 4.7; this.air = true; me.jump(); sfx.jump(surfaceAt(this.pos.x, this.pos.z, gy)); } if (!this.air && this.pos.y - gy > .55) { this.air = true; this.vy = 0; me.jump(); }
    if (this.leap) { // up, then down onto the target
      const l = this.leap, k = min(1, (l.t += dt) / l.time), e = THREE.MathUtils.smoothstep(k, .25, 1), h = k < .55 ? sin(k / .55 * PI / 2) : 1 - ((k - .55) / .45) ** 2; this.pos.lerpVectors(l.from, l.to, e); this.pos.y += l.up * h; this.air = true; if (k >= 1) { this.leap = null; this.air = false; this.vy = 0; me.land(7); this.#touchdown(8); l.land(); }
    } else if (this.fly || this.air && this.dash?.level) this.vy = 0; else if (this.air) { this.vy -= 11.5 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= gy && this.vy <= 0) { this.pos.y = gy; this.air = false; me.land(-this.vy); this.#touchdown(-this.vy); this.vy = 0; } } else this.pos.y += (gy - this.pos.y) * (1 - Math.exp(-18 * dt));
    // body
    me.pos.copy(this.pos); let tr = null;
    if (xr) {
      rig.position.x += this.pos.x - look.x; rig.position.z += this.pos.z - look.z; rig.position.y = this.pos.y + this.lift; rig.updateMatrixWorld(true); neck(); const hy = new THREE.Euler().setFromQuaternion(q, 'YXZ').y, off = wrap(hy - me.yaw); if (abs(off) > .45 || me.speed > .3) me.yaw += off * (1 - Math.exp(-7 * dt));
      tr = { head: { p: head, q }, hands: {} }; for (const p of this.pointers.xr) { const hd = p.source?.handedness, h = hands[hd]; if (!h || !p.grip.visible) continue; const R = hd === 'right', held = R && me.sword.visible; tr.hands[R ? 'R' : 'L'] = { p: p.grip.getWorldPosition(new THREE.Vector3()), q: p.grip.getWorldQuaternion(new THREE.Quaternion()), curl: held || me.fist ? 1 : .2 + .75 * max(h.grip, h.trig * .6), point: !held && !me.fist && h.grip > .5 && h.trig < .3 }; }
    } else {
      if (n > .15) { const a = this.yaw + Math.atan2(-x, -y); me.yaw += wrap(a - me.yaw) * (1 - Math.exp(-11 * dt)); } else if (me.swing) me.yaw += wrap(this.yaw - me.yaw) * (1 - Math.exp(-11 * dt));
      rig.position.copy(this.pos); let d = 3.5; const v = new THREE.Vector3(sin(this.yaw) * cos(this.pitch), -sin(this.pitch), cos(this.yaw) * cos(this.pitch)), eye = new THREE.Vector3(); for (let i = 1; i <= 8; i++) { eye.copy(this.pos).addScaledVector(v, i / 8 * 3.5); eye.y += 1.2; const c = collide(eye.clone(), .15); if (eye.y + .2 < ground(eye.x, eye.z, eye.y) || hypot(c.x - eye.x, c.z - eye.z) > .02) { d = max(.9, (i - 1) / 8 * 3.5); break; } } this.dist = min(d, (this.dist ?? d) + dt * 4); cam.position.set(0, 1.62, 0).addScaledVector(v, this.dist); cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    }
    me.update(dt, tr); this.combat.update(dt, xr); this.melee.update(dt, xr); me.fist = !me.sword.visible && !this.menu.open && this.combat.bandits.some(a => !a.gone && !a.downed && hypot(a.pos.x - this.pos.x, a.pos.z - this.pos.z) < 4); if (xr && me.sword.visible && me.trail.speed > 5.5 && !(this.whoosh > this.t)) { this.whoosh = this.t + .32; sfx.swing(min(1.3, me.trail.speed / 9)); }
    this.#walk(me); this.#nature(dt); this.#mirror(dt, tr); this.net.update(dt, tr); for (const f of this.net.friends.values()) this.#walk(f.a); this.#folk(dt); this.#aimable(); this.menu.update(dt); this.hud.update(dt);
  }
  /** Sounds and marks for every foot of any character that has just touched the ground. */
  #walk(a) { for (const f of a.feet) { if (f.down && f.was === false && a.speed > .25) { const s = surfaceAt(f.p.x, f.p.z, f.p.y + .1), k = min(1, a.speed / 5); sfx.step(s, k, a === this.me ? null : { x: f.p.x, y: f.p.y, z: f.p.z }); this.traces.step(f.p, f.yaw, s, k); } f.was = f.down; } }
  #touchdown(v) { const p = this.pos, s = surfaceAt(p.x, p.z, p.y), k = min(1, v / 8); this.wet = SEA - p.y; sfx.land(s, v); if (s === 'shallow' || s === 'deep') sfx.plunge(k); this.traces.step(p, this.me.yaw, s, .4 + k * .6); }
  /** Weather, ripples around you and what you hear. */
  #nature(dt) {
    const p = this.pos, roof = roofAt(p.x, p.z), indoors = !!roof && p.y < roof.y0, deep = this.air ? 0 : max(0, SEA - p.y), eye = this.camera.getWorldPosition(new THREE.Vector3()); this.weather.update(dt, this.t, indoors, p); this.traces.update(dt);
    if (deep > .25 && this.wet <= .25) { sfx.plunge(min(.5, this.me.speed / 8)); this.traces.splash(p.x, p.z, .6); } if (deep > .1 && (this.rip = (this.rip || 0) - dt) < 0) { this.rip = this.me.speed > .3 ? .28 : 1.3; this.traces.ring(p.x, p.z, .5 + deep); } this.wet = deep;
    ambience.update(dt, eye, this.camera.getWorldDirection(new THREE.Vector3()), { indoors, storm: this.weather.storm, gust: wind.k.value * (.75 + .45 * sin(this.t * .43 + p.x * .06 + p.z * .04)), sea: SEA });
  }
  // the double copies you like a mirror while you stand in front of the wardrobe
  #mirror(dt, tr) {
    const d = this.double, me = this.me; d.root.visible = hypot(this.pos.x, this.pos.z) < 30; if (!d.root.visible) return; d.sword.visible = me.sword.visible; d.scale = me.scale; d.model.key.set(-.3, .55, .8, .34); /* its own lamp: the moon stands behind it */ let m = null;
    if (tr && hypot(this.pos.x, this.pos.z) < 7) { const a = -me.yaw, b = d.yaw, pq = new THREE.Quaternion(), flip = ({ p, q, ...o }) => { const v = p.clone().sub(me.pos).applyAxisAngle(UP, a); v.x *= -1; const k = pq.setFromAxisAngle(UP, a).clone().multiply(q); k.y *= -1; k.z *= -1; return { ...o, p: v.applyAxisAngle(UP, b).add(d.pos), q: pq.setFromAxisAngle(UP, b).clone().multiply(k) }; }; m = { head: flip(tr.head), hands: {} }; if (tr.hands.L) m.hands.R = flip(tr.hands.L); if (tr.hands.R) m.hands.L = flip(tr.hands.R); d.sword.visible = false; } d.update(dt, m);
  }
  #folk(dt) {
    for (const a of folk) {
      const dx = this.pos.x - a.pos.x, dz = this.pos.z - a.pos.z, d = hypot(dx, dz); a.root.visible = d < 70 && !a.gone; a.trail.mesh.visible &&= a.root.visible; if (!a.root.visible) { if (a.gone || a.kind === 'bandit' && this.net.prey.some(p => hypot(p.pos.x - a.pos.x, p.pos.z - a.pos.z) < 70)) this.combat.bandit(a, dt); continue; } // a friend may be fighting far from you a.model.setDetail(d < (a.kind === 'bandit' ? 9 : 16)); a.tag.visible = d < 28; if (a.tag.ring) a.tag.ring.scale.setScalar(1 + sin(this.t * 2.4) * .04);
      a.due = (a.due || 0) + dt; if (d > 25 && a.due < .055) continue; const s = min(.1, a.due); a.due = 0; const see = d < 7 ? clamp(wrap(Math.atan2(-dx, -dz) - a.yaw), -1.1, 1.1) : 0; a.lookYaw = (a.lookYaw || 0) + (see - (a.lookYaw || 0)) * (1 - Math.exp(-5 * s));
      if (a.kind === 'bandit') this.combat.bandit(a, s);
      a.update(s); if (d < 16) this.#walk(a);
    }
  }
  dispose() {
    this.gone = true; this.net.leave(); this.stop(); this.ghosts.dispose(); this.menu.dispose(); this.hud.dispose(); this.combat.dispose(); this.pointers.beams = true; music.stop(); ambience.stop(); removeEventListener('keydown', this.kd); removeEventListener('keyup', this.ku); removeEventListener('blur', this.blur); this.renderer.domElement.removeEventListener('pointerdown', this.pd); removeEventListener('pointermove', this.pm); removeEventListener('pointerup', this.pu); this.pointers.setTargets([]); this.pointers.xr.forEach(p => { p.model.visible = true; });
    this.group.remove(island.group); for (const a of folk) { if (a.ask) a.ask.visible = false; a.root.removeFromParent(); a.trail.mesh.removeFromParent(); } this.me.dispose(); this.double.dispose(); this.renderer.shadowMap.enabled = false; this.moon.shadow.map?.dispose(); this.own.traverse(o => { o.geometry?.dispose(); const m = o.material; if (m?.map?.isCanvasTexture) m.map.dispose(); m?.dispose?.(); }); this.skyMap.renderTarget?.dispose(); this.skyMap.dispose();
  }
}
