import * as THREE from 'three';
import { RARITY, STATS, BUFFS, ITEMS, QUESTS, ENEMIES, SHOPS } from './data.js';
import { required } from './progress.js';
import { PUNCH } from './melee.js';
import { pulse } from './input.js';
import { sfx, setVolume } from './audio.js';
// The pop-up menu, the panels always in view and the pop-up messages. All of it is drawn on canvases that hang in the world, so a pointer, a fingertip or a mouse can press it.
const { min, max, floor, ceil, PI, sin, cos } = Math, F = 'Merriweather, Georgia, serif', INK = '#0b0a10', num = (n) => Math.round(n).toLocaleString('en-US'), short = (n) => n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e5 ? `${(n / 1e3).toFixed(0)}k` : num(n);
const RED = ['#e4504c', '#a11f2a'], GOLD = ['#f7c04a', '#cf7d22'], BLUE = ['#58c4f0', '#2b6fc0'], VIOLET = ['#cdbcf2', '#8c7ac4'], DARK = ['#3b3a48', '#23222d'], GREEN = ['#62cf6c', '#2c8646'], TEAL = ['#4fd0e0', '#2167b4'];
export const VOLUME = [0, .16, .38, .7], SOUND = [0, .3, .5, .75], TURN = [15, 30, 45, 60], LEVELS = ['Off', 'Low', 'Medium', 'High'];
const PLAIN = '"Barlow Semi Condensed", sans-serif';
let tile; const diamonds = () => { if (tile) return tile; const c = document.createElement('canvas'); c.width = c.height = 44; const g = c.getContext('2d'); g.fillStyle = 'rgba(255,255,255,.075)'; g.beginPath(); g.moveTo(22, 0); g.lineTo(44, 22); g.lineTo(22, 44); g.lineTo(0, 22); g.fill(); g.fillStyle = 'rgba(255,255,255,.2)'; for (const [x, y] of [[0, 0], [44, 0], [0, 44], [44, 44]]) { g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 1.6 : 7; g.lineTo(x + sin(i * PI / 4) * r, y + cos(i * PI / 4) * r); } g.fill(); } return tile = c; };
/** A canvas with the menu's look: fat black outlines, glossy colours, diamond pattern. */
class Sheet {
  constructor(W, H, width, k = 1) { const c = document.createElement('canvas'); c.width = W * k; c.height = H * k; this.W = W; this.H = H; this.g = c.getContext('2d'); this.g.scale(k, k); this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8; this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width * H / W), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); this.mesh.renderOrder = 30; this.mesh.frustumCulled = false; this.hot = []; }
  clear() { this.g.clearRect(0, 0, this.W, this.H); this.hot = []; }
  text(s, x, y, size, { a = 'left', c = '#fff', w = 1e4, line = .2 } = {}) { const g = this.g; g.font = `700 ${size}px ${F}`; const l = g.measureText(s).width; if (l > w) { size *= w / l; g.font = `700 ${size}px ${F}`; } g.textAlign = a; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = size * line; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); }
  wrap(s, x, y, size, w, o) { const g = this.g; let l = ''; for (const q of s.split(' ')) { g.font = `700 ${size}px ${F}`; if (l && g.measureText(`${l} ${q}`).width > w) { this.text(l, x, y, size, o); y += size * 1.4; l = q; } else l = l ? `${l} ${q}` : q; } this.text(l, x, y, size, o); return y + size * 1.4; }
  box(x, y, w, h, [c1, c2] = DARK, { r = 22, k = 1, edge = 'rgba(255,255,255,.5)', back = 'rgba(28,27,36,.93)' } = {}) {
    const g = this.g, R = (d, q) => { g.beginPath(); g.roundRect(x - d, y - d, w + d * 2, h + d * 2, q); }; g.fillStyle = INK; R(7, r + 6); g.fill(); g.save(); R(0, r); g.clip(); if (k < 1) { g.fillStyle = back; g.fillRect(x, y, w, h); }
    const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, c1); q.addColorStop(1, c2); g.fillStyle = q; if (k > 0) g.fillRect(x, y, w * k, h); g.fillStyle = g.createPattern(diamonds(), 'repeat'); g.fillRect(x, y, w, h); const s = g.createLinearGradient(0, y, 0, y + h * .5); s.addColorStop(0, 'rgba(255,255,255,.24)'); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(x, y, w, h * .5); g.restore(); g.strokeStyle = edge; g.lineWidth = 4; R(-3, r - 3); g.stroke();
  }
  button(id, x, y, w, h, label, color, fn, { size = 40, off = false, ...o } = {}) { const on = this.over === id && !off; this.box(x, y, w, h, off ? ['#55545f', '#3a3944'] : color, { ...o, edge: on ? '#fff' : o.edge }); if (on) { this.g.strokeStyle = '#fff'; this.g.lineWidth = 8; this.g.beginPath(); this.g.roundRect(x - 2, y - 2, w + 4, h + 4, 24); this.g.stroke(); } if (label) this.text(label, x + w / 2, y + h / 2 + size * .36, size, { a: 'center', w: w - 20, c: off ? '#b9b8c4' : '#fff' }); this.hot.push({ id, x, y, w, h, fn: off ? () => sfx.no() : fn }); }
  coin(x, y, r) { const g = this.g; for (const [q, c] of [[r + 4, INK], [r, '#ffb52e'], [r * .78, '#e58a1c'], [r * .66, '#ffd667']]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); } g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(x - r * .25, y - r * .3, r * .2, r * .1, -.7, 0, 7); g.fill(); }
  /** Icons, drawn in a 100-unit square. */
  icon(name, x, y, s, c = '#e9e9f2') {
    const g = this.g; g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.lineJoin = g.lineCap = 'round'; const P = (d, f = c, lw = 7) => { const p = new Path2D(d); if (lw) { g.strokeStyle = INK; g.lineWidth = lw * 2; g.stroke(p); } g.fillStyle = f; g.fill(p); }, L = (d, col, lw) => { const p = new Path2D(d); g.strokeStyle = INK; g.lineWidth = lw + 12; g.stroke(p); g.strokeStyle = col; g.lineWidth = lw; g.stroke(p); };
    if (name === 'stats') { P('M12 66h18v22h-18zM36 50h18v38h-18zM60 32h18v56h-18z'); L('M14 50L40 32L58 34L84 12', c, 7); }
    if (name === 'inv') { P('M34 24a16 16 0 0 1 32 0v8h-10v-6a6 6 0 0 0-12 0v6h-10zM18 44q0-18 18-18h28q18 0 18 18v44h-64z'); P('M28 60h44v22h-44z', '#c3c5d6', 5); P('M44 56h12v12h-12z', '#fff', 4); }
    if (name === 'ally') { P('M50 14a17 17 0 1 1-.1 0zM22 88q0-34 28-34t28 34z'); P('M22 32a12 12 0 1 1-.1 0zM4 84q0-24 18-24q8 0 11 5q-10 8-11 19z', '#d3d4e2', 5); P('M78 32a12 12 0 1 1-.1 0zM96 84q0-24-18-24q-8 0-11 5q10 8 11 19z', '#d3d4e2', 5); }
    if (name === 'gear') { let d = ''; for (let i = 0; i < 32; i++) { const a = i * PI / 16, r = i % 4 < 2 ? 42 : 31; d += `${i ? 'L' : 'M'}${(50 + sin(a) * r).toFixed(1)} ${(50 + cos(a) * r).toFixed(1)}`; } P(`${d}Z`); P('M50 35a15 15 0 1 1-.1 0z', '#77739a', 5); }
    if (name === 'sword') { P('M88 8L92 30Q70 62 42 74L32 64Q58 42 88 8Z'); L('M24 56L50 82', '#e6b04a', 9); L('M32 74L14 92', '#6b3c26', 11); }
    if (name === 'melee') { P('M24 42q0-16 12-14q3-10 13-7q6-8 14 0q12-2 12 12v24q0 27-25 27q-26 0-26-26z'); g.strokeStyle = INK; g.lineWidth = 4; for (const q of [37, 50, 63]) g.stroke(new Path2D(`M${q} 32v16`)); P('M22 48q20-8 30 6q-8 14-24 10z', c, 4); }
    if (name === 'head') { P('M10 40Q50 8 90 40L86 60Q50 36 14 60Z'); P('M84 50L98 74L86 72L80 88L74 58Z', c, 6); }
    if (name === 'back') { P('M30 12Q50 24 70 12L88 84Q74 94 62 84Q50 96 38 84Q26 94 12 84Z'); } if (name === 'torso') { P('M12 62Q14 18 52 16Q86 18 90 62Q50 40 12 62Z'); P('M18 78Q50 54 84 78L80 90Q50 70 22 90Z'); }
    if (name === 'apple') { P('M50 32q14-12 28-2q14 14 2 40q-12 24-30 16q-18 8-30-16q-12-26 2-40q14-10 28 2z'); L('M50 30q0-12 8-18', '#6b4a2c', 6); } if (name === 'berryjuice' || name === 'tonic') { P('M40 10h20v20q20 10 20 32v18q0 10-10 10h-40q-10 0-10-10v-18q0-22 20-32z', '#dfe9f5'); P('M27 58h46v20q0 6-6 6h-34q-6 0-6-6z', c, 0); } if (name === 'cloth') P('M14 26l60-12l14 56l-58 18z');
    if (name === 'rocket') { P('M22 78L78 78L82 92L18 92Z', '#7b7f88', 4); P('M24 48L6 80L26 70ZM76 48L94 80L74 70Z', '#6c7079', 4); P('M24 34Q50 22 78 34L76 80Q50 86 26 80Z', '#9a9ea8', 5); P('M46 28Q44 16 50 10Q60 4 72 10Q66 24 52 22L54 30Z', '#45c832', 4); P('M38 50Q46 48 46 58Q38 60 38 50ZM66 46Q58 46 58 56Q66 56 66 46ZM47 64Q53 60 58 64Q54 74 52 72Q48 72 47 64Z', '#fff', 0); }
    if (name === 'ember') { P('M50 30Q88 34 82 66Q76 92 50 92Q24 92 18 66Q12 34 50 30Z', '#e2562a', 6); P('M50 86Q28 82 34 62Q38 52 46 44Q46 56 54 56Q58 50 56 42Q72 58 66 72Q62 84 50 86Z', '#ffc23d', 0); P('M48 30Q44 18 52 10L58 14Q54 22 56 30ZM56 16Q66 4 80 10Q74 24 58 20Z', '#45c832', 4); }
    if (name === 'star') P('M50 4L63 37L98 39L71 61L80 95L50 76L20 95L29 61L2 39L37 37Z', '#ffc93a', 5);
    g.restore();
  }
  /** Plain bold text with a hard drop shadow, as in the fruit list. */
  plain(s, x, y, size, { a = 'left', c = '#fff', w = 1e4 } = {}) { const g = this.g; g.font = `700 ${size}px ${PLAIN}`; g.textAlign = a; g.fillStyle = '#000'; g.fillText(s, x, y + size * .07, w); g.lineWidth = size * .06; g.strokeStyle = '#000'; g.strokeText(s, x, y, w); g.fillStyle = c; g.fillText(s, x, y, w); }
  item(id, x, y, s) { const d = ITEMS[id]; this.icon(d.icon ? d.icon : d.kind === 'accessory' ? d.wear : d.kind === 'item' ? id : d.kind, x, y, s, d.color); }
  done() { this.tex.needsUpdate = true; }
  at(uv) { const x = uv.x * this.W, y = (1 - uv.y) * this.H; return this.hot.findLast(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.tex.dispose(); }
}
/** Level, health, energy, exp and money: always at the top left of your view, and with four buttons the first menu page. */
function playerCard(o, w, open) {
  const p = w.progress, s = p.s, c = w.combat, X = 40, W = 1120, line = (y, h, label, val, col, k) => { o.box(X, y, W, h, col, { k: max(0, min(1, k)) }); o.text(label, X + 32, y + h / 2 + 18, 50); o.text(val, X + W - 32, y + h / 2 + 18, 50, { a: 'right' }); };
  o.text(`Lv. ${num(s.level)}`, X + 6, 72, 54); o.text(`Title: ${w.id === 'pirates' ? 'Pirate' : 'Marine'}`, X + W - 6, 72, 54, { a: 'right', c: '#ffcf70' });
  line(104, 122, 'Health:', `${num(c.hp)}/${num(p.maxHp)}`, RED, c.hp / p.maxHp); line(250, 96, 'Energy:', `${num(c.energy)}/${num(p.maxEnergy)}`, TEAL, c.energy / p.maxEnergy); line(370, 122, p.boosted ? 'Exp (2x):' : 'Exp:', `${short(s.exp)}/${short(required(s.level))}`, GOLD, s.exp / required(s.level));
  o.box(X, 518, 548, 96, ['#6a5139', '#3a2c22']); o.coin(X + 56, 566, 38); o.text(`$${num(s.cash)}`, X + 116, 584, 48, { c: '#ffd9a0', w: 410 }); o.box(X + 572, 518, 548, 96, ['#454b60', '#262a38']); o.text(`Stat points: ${num(s.points)}`, X + 846, 584, 44, { a: 'center', c: s.points ? '#9df5a4' : '#b9d4ff', w: 500 });
  if (open) [['stats', 'Stats', RED, 'stats'], ['inv', 'Inv.', BLUE, 'inv'], ['ally', 'Ally', GOLD, 'ally'], ['settings', 'Settings', VIOLET, 'gear']].forEach(([id, label, col, ic], i) => { const x = X + i * 286; o.button(id, x, 640, 262, 190, '', col, () => open(id), { r: 30 }); o.icon(ic, x + 63, 650, 136); o.text(label, x + 131, 838, 52, { a: 'center' }); });
}
const TABS = [['item', 'Items'], ['melee', 'Fruits'], ['sword', 'Swords'], ['accessory', 'Accessories']];
export class Menu extends Sheet {
  constructor(world) { super(1200, 1000, .9); this.w = world; this.p = world.progress; this.open = false; this.tab = 'sword'; this.pick = null; this.scroll = 0; this.amount = 1; this.mesh.visible = false; world.rig.add(this.mesh); this.target = { mesh: this.mesh, onClick: (p) => this.click(p) }; this.stop = this.p.on((e) => { if (e === 'change' && this.open) this.draw(); }); this.volume(); }
  volume() { const s = this.p.s.settings; setVolume(VOLUME[s.music], SOUND[s.sounds]); }
  /** page: 'home' | 'stats' | 'inv' | 'ally' | 'settings' | 'talk' | 'shop'. npc: who you are talking to. */
  show(page = 'home', npc = null) { const was = this.open; this.page = page; this.npc = npc; this.open = this.mesh.visible = true; this.note = ''; this.scroll = 0; if (npc) this.pick = null; if (!was) this.place(); this.draw(); sfx.press(); }
  hide() { this.open = this.mesh.visible = false; this.over = null; }
  toggle() { this.open ? (this.hide(), sfx.press()) : this.show(); }
  place() { // in front of your face, and it walks along with you
    const { camera, renderer } = this.w, m = this.mesh; if (renderer.xr.isPresenting) { const y = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y; m.scale.setScalar(1); m.position.set(camera.position.x - sin(y) * 1.2, camera.position.y - .12, camera.position.z - cos(y) * 1.2); m.rotation.set(-.1, y, 0, 'YXZ'); }
    else { const h = 2 * Math.tan(camera.fov * PI / 360) * .8; m.scale.setScalar(min(1, h * .92 / .75, h * camera.aspect * .94 / .9)); m.position.set(0, 0, -.8).applyQuaternion(camera.quaternion).add(camera.position); m.quaternion.copy(camera.quaternion); }
  }
  click(p) { const b = p.uv && this.at(p.uv); if (b) this.press(b.id); }
  press(id) { const b = this.hot.find(h => h.id === id); if (!b) return false; sfx.press(); b.fn(); if (this.open) this.draw(); return true; }
  update(dt) {
    if (!this.open) return; const xr = this.w.renderer.xr.isPresenting; if (!xr) this.place(); if (this.npc && Math.hypot(this.npc.pos.x - this.w.pos.x, this.npc.pos.z - this.w.pos.z) > 6) { this.hide(); return; }
    let over = null, who = null; for (const p of xr ? this.w.pointers.xr : [this.w.pointers.mouse]) if (p.over === this.target && p.uv) { const b = this.at(p.uv); if (b) { over = b.id; who = p; } }
    this.rest = (this.rest || 0) - dt; if (xr) for (const p of this.w.pointers.xr) { if (!p.source || !p.grip.visible) continue; const q = this.mesh.worldToLocal(p.node.localToWorld(new THREE.Vector3(0, 0, -.06))), inside = Math.abs(q.x) < .45 && Math.abs(q.y) < .375, uv = { x: q.x / .9 + .5, y: q.y / .75 + .5 }; // a fingertip pushed through a button presses it
      if (inside && q.z < .07) { const b = this.at(uv); if (b) { over = b.id; who = p; } if (p.poke > 0 && q.z <= 0 && b && this.rest <= 0) { this.rest = .3; pulse(p, .8, 40); this.press(b.id); } } p.poke = q.z; }
    if (over !== this.over) { this.over = over; if (over) { pulse(who, .2, 15); } this.draw(); }
  }
  // ---- pages ----
  draw() { this.clear(); this[this.page](); this.done(); }
  #head(title, back = 'home') { this.box(24, 24, 1152, 952, ['#34323f', '#1b1a23'], { r: 34, edge: 'rgba(255,255,255,.25)' }); if (back) this.button('back', 50, 48, 150, 78, 'Back', DARK, () => { this.page = back; this.note = ''; }, { size: 36 }); this.text(title, 600, 108, 60, { a: 'center', w: 640 }); this.button('close', 1066, 48, 84, 78, '', RED, () => this.hide()); const g = this.g; g.lineCap = 'round'; for (const [c, w] of [[INK, 22], ['#fff', 10]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(1092, 71); g.lineTo(1124, 103); g.moveTo(1124, 71); g.lineTo(1092, 103); g.stroke(); } if (this.note) this.text(this.note, 600, 950, 34, { a: 'center', c: '#ffd667', w: 1080 }); }
  home() {
    const { w } = this, q = w.quests.active, X = 40, W = 1120; playerCard(this, w, (id) => { this.page = id; this.scroll = 0; this.note = ''; });
    this.box(X, 868, W, 110, DARK); if (q) { this.text(`${q.name}: ${q.done}/${q.count} ${ENEMIES[q.enemy].name}s`, X + 28, 914, 36, { w: 820 }); this.text(`Reward: ${num(q.exp)} Exp, $${num(q.cash)}`, X + 28, 960, 30, { c: '#ffd9a0', w: 820 }); this.button('cancel', X + W - 230, 882, 208, 82, 'Cancel', RED, () => w.quests.cancel(), { size: 36 }); } else this.text('No quest. Talk to the Quest Giver by the bandit field.', X + W / 2, 936, 34, { a: 'center', c: '#d7d6e2', w: W - 60 });
  }
  stats() {
    const { p } = this, s = p.s; this.#head('Stats'); this.text(`Points to spend: ${num(s.points)}`, 70, 200, 44, { c: s.points ? '#9df5a4' : '#d7d6e2' }); [1, 5, 25, 0].forEach((n, i) => this.button(`x${n || 'all'}`, 660 + i * 124, 150, 108, 72, n ? `x${n}` : 'All', this.amount === n ? GREEN : DARK, () => { this.amount = n; }, { size: 34 }));
    Object.entries(STATS).forEach(([k, [name, text]], i) => { const y = 250 + i * 166, n = this.amount || s.points; this.box(56, y, 1088, 142, [RED, BLUE, TEAL, VIOLET][[1, 0, 2, 3][i]].map(c => `${c}88`), { k: 1 }); this.text(name, 92, y + 64, 50); this.text(k === 'defense' ? `${text} (now ${num(p.maxHp)})` : k === 'melee' ? `${text} (energy ${num(p.maxEnergy)})` : text, 92, y + 114, 28, { c: '#e3e2ee', w: 760 }); this.text(num(s.stats[k]), 960, y + 90, 54, { a: 'right' }); this.button(`+${k}`, 996, y + 22, 124, 98, '+', GREEN, () => p.spend(k, n), { size: 70, off: !s.points }); });
  }
  /** Lines that describe an item exactly, with your own stats and buffs counted in. */
  facts(id) {
    const d = ITEMS[id], p = this.p, dmg = (k, b) => Math.round(p.damage(k, b)); if (d.kind === 'sword') return [`Damage per cut: ${dmg('sword', d.damage)}`]; if (d.kind === 'accessory') return Object.entries(d.buffs).map(([k, v]) => `+${v}${BUFFS[k][1]} ${BUFFS[k][0]}`);
    const have = p.mastery(id); if (d.kind === 'melee') return [`Punch damage: ${dmg('melee', d.fist)}   Mastery ${have}`, ...d.abilities.flatMap((a, i) => [`${KEYS[i]}  ${a.name}${a.mastery > have ? ` (mastery ${a.mastery})` : ''}`, `   ${a.power ? `${a.hits ? `${a.hits} x ` : ''}${dmg('melee', d.fist * a.power)} dmg` : 'Flight'}, ${a.energy} energy, ${+p.cooldown(a.cooldown).toFixed(1)} s`])]; const u = d.use; return [`You have ${num(p.has(id))}`, u?.hp ? `Restores ${u.hp} health` : u?.energy ? `Restores ${u.energy} energy` : u?.boost ? `Doubles Exp for ${u.boost / 60} minutes` : 'Keep it for later'];
  }
  #card(id, action) { // the panel on the right
    this.box(752, 236, 392, 690, ['#4a4759', '#292733']); if (!id) { this.wrap('Pick something on the left to see what it does.', 780, 330, 32, 340, { c: '#d7d6e2' }); return; } const d = ITEMS[id]; this.item(id, 878, 252, 140); this.text(d.name, 948, 436, 40, { a: 'center', w: 360 }); this.text(d.rarity, 948, 476, 30, { a: 'center', c: RARITY[d.rarity] }); let y = this.wrap(d.text, 776, 520, 25, 344, { c: '#d7d6e2' }) + 8; for (const f of this.facts(id)) { this.text(f, 776, y, 27, { w: 348, c: f[0] === '+' ? '#9df5a4' : '#fff' }); y += 37; } action?.(d);
  }
  #grid(ids, badge) { const n = 4, rows = ceil(ids.length / n), top = min(this.scroll, max(0, rows - 4)); this.scroll = top; ids.slice(top * n, top * n + 16).forEach((id, i) => { const x = 56 + (i % n) * 168, y = 236 + floor(i / n) * 174, d = ITEMS[id]; this.button(`item:${id}`, x, y, 150, 156, '', this.pick === id ? ['#77738f', '#4b485e'] : DARK, () => { this.pick = id; this.note = ''; }, { edge: RARITY[d.rarity] }); this.item(id, x + 27, y + 14, 96); badge(id, x, y); }); if (rows > 4) { this.button('up', 56, 936 - 12, 316, 44, 'Up', DARK, () => { this.scroll = max(0, top - 1); }, { size: 28, off: !top }); this.button('down', 392, 924, 316, 44, 'Down', DARK, () => { this.scroll = top + 1; }, { size: 28, off: top >= rows - 4 }); } if (!ids.length) this.text('Nothing here yet', 390, 420, 36, { a: 'center', c: '#d7d6e2' }); }
  inv() {
    const { p, w } = this, e = p.s.equipped; this.#head('Inventory'); TABS.forEach(([k, label], i) => this.button(`tab:${k}`, 56 + i * 276, 146, 260, 70, label, this.tab === k ? BLUE : DARK, () => { this.tab = k; this.pick = null; this.scroll = 0; }, { size: 34 })); const ids = Object.keys(ITEMS).filter(id => ITEMS[id].kind === this.tab && p.has(id)); if (!ids.includes(this.pick)) this.pick = null;
    this.#grid(ids, (id, x, y) => { if (e[this.tab] === id) { this.g.fillStyle = INK; this.g.beginPath(); this.g.roundRect(x - 4, y + 116, 158, 42, 10); this.g.fill(); this.text('EQUIPPED', x + 75, y + 146, 25, { a: 'center', c: '#9df5a4', w: 142 }); } else if (this.tab === 'item') this.text(`x${num(p.has(id))}`, x + 140, y + 144, 32, { a: 'right' }); });
    this.#card(this.pick, (d) => { const id = this.pick, on = e[d.kind] === id; if (d.kind === 'item') { if (d.use) this.button('use', 782, 838, 332, 72, 'Use', GREEN, () => { this.note = w.use(id) || ''; }); } else this.button('equip', 782, 838, 332, 72, on ? (d.kind === 'melee' ? 'Equipped' : 'Unequip') : 'Equip', on ? RED : GREEN, () => p.toggle(id), { off: on && d.kind === 'melee' }); });
  }
  /** Playing together: make a game and share its code, or type in a friend's code. */
  ally() {
    const { net } = this.w, soft = { a: 'center', c: '#d7d6e2' }; this.note = net.note; this.#head('Play together'); this.typed ??= '';
    if (net.state === 'joining') { this.text(`Joining ${net.code}`, 600, 460, 60, { a: 'center' }); this.button('leave', 430, 560, 340, 110, 'Stop', RED, () => net.leave(), { size: 44 }); return; }
    if (net.state === 'on') {
      this.text('Your join code', 600, 230, 40, soft); this.text(net.code.split('').join(' '), 600, 390, 150, { a: 'center', c: '#ffd667' }); const n = net.friends.size; this.text(n ? `${n + 1} players: you, ${[...net.friends.values()].map(f => `Player ${f.n}`).join(', ')}` : 'Only you so far', 600, 510, 44, { a: 'center', w: 1040, c: n ? '#9df5a4' : '#fff' });
      this.text(n ? 'You fight the same bandits. Everyone who hits one gets the reward.' : 'Tell a friend the code. They type it in here, in the Ally menu.', 600, 590, 34, { ...soft, w: 1040 }); if (!n) this.text('Joined a friend and see nobody? Check the code.', 600, 644, 34, { ...soft, w: 1040 }); this.button('leave', 430, 740, 340, 110, 'Leave game', RED, () => net.leave(), { size: 44 }); return;
    }
    this.text('Start a game', 310, 230, 44, { a: 'center' }); this.button('create', 90, 270, 440, 130, 'Get a code', GREEN, () => net.create(), { size: 50 }); this.wrap('You get a code of four numbers to tell your friends.', 90, 470, 32, 440, { c: '#d7d6e2' });
    this.text('Join a friend', 860, 230, 44, { a: 'center' }); this.box(640, 262, 440, 110, ['#23222d', '#15141b']); this.text(this.typed.padEnd(4, '-').split('').join(' '), 860, 346, 84, { a: 'center', c: '#ffd667' });
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0', 'Join'].forEach((k, i) => { const go = k === 'Join', full = this.typed.length === 4; this.button(`key:${k}`, 640 + (i % 3) * 150, 396 + floor(i / 3) * 128, 140, 116, k, go ? GREEN : k === 'Clear' ? RED : DARK, () => { if (go) net.join(this.typed); else if (k === 'Clear') this.typed = ''; else if (!full) this.typed += k; }, { size: k.length > 1 ? 38 : 56, off: go && !full }); });
  }
  settings() {
    const { p, w } = this, s = p.s.settings; this.#head('Settings'); [['music', 'Music', LEVELS], ['sounds', 'Sounds', LEVELS], ['turn', 'Turn step', TURN.map(t => `${t}°`)], ['punch', 'Punch strength', PUNCH.map(x => x[0])]].forEach(([k, label, opts], i) => { const y = 170 + i * 170; this.box(56, y, 1088, 122, DARK); this.text(label, 92, y + 76, 44, { w: 330 }); opts.forEach((o, n) => this.button(`${k}:${n}`, 440 + n * 174, y + 20, 160, 82, o, s[k] === n ? GREEN : ['#5b5969', '#3a3846'], () => { s[k] = n; this.volume(); p.save(); }, { size: 32 })); }); this.text('Punch strength is how fast a fist must move to count as a hit.', 600, 896, 26, { a: 'center', c: '#d7d6e2' }); this.text('Guitar samples: tonejs-instruments by N. Brosowsky, CC BY 3.0', 600, 954, 24, { a: 'center', c: '#b9b8c4' });
  }
  talk() {
    const { p, w } = this, q = w.quests.active; this.#head(this.npc.name, null); this.wrap(q ? 'One job at a time. Taking another drops the one you have.' : 'There is trouble on this island. Will you help?', 70, 196, 34, 1060, { c: '#ffe9c4' });
    Object.entries(QUESTS).filter(([, d]) => d.giver === this.npc.name).forEach(([id, d], i) => { const y = 260 + i * 230, on = q?.id === id, low = p.s.level < d.level; this.box(56, y, 1088, 204, on ? ['#3f7f52', '#24472f'] : DARK); this.text(d.name, 90, y + 62, 46, { w: 700 }); this.text(on ? `${q.done}/${d.count} ${ENEMIES[d.enemy].name}s defeated` : `Defeat ${d.count} ${ENEMIES[d.enemy].name}s`, 90, y + 114, 34, { w: 700 }); this.text(`${num(d.exp)} Exp   $${num(d.cash)}${d.level > 1 ? `   from level ${d.level}` : ''}`, 90, y + 164, 32, { c: low ? '#ff9a90' : '#ffd9a0', w: 700 }); this.button(on ? 'cancel' : `accept:${id}`, 850, y + 56, 264, 92, on ? 'Cancel' : 'Accept', on ? RED : low ? ['#6b6a76', '#45444f'] : GREEN, () => { if (on) w.quests.cancel(); else { const no = w.quests.accept(id); if (no) sfx.no(); this.note = no || 'Good luck out there!'; } }); });
  }
  shop() { const { p } = this; if (SHOPS[this.npc.name].some(id => ITEMS[id].kind === 'melee')) { this.#stall(); return; } this.#head(this.npc.name, null); this.coin(92, 180, 32); this.text(`$${num(p.s.cash)}`, 142, 196, 46, { c: '#ffd9a0' }); const ids = SHOPS[this.npc.name]; if (!ids.includes(this.pick)) this.pick = ids[0]; this.#grid(ids, (id, x, y) => this.text(ITEMS[id].kind !== 'item' && p.has(id) ? 'Owned' : `$${num(ITEMS[id].price)}`, x + 75, y + 146, 27, { a: 'center', c: '#ffd9a0', w: 140 })); this.#card(this.pick, (d) => { const own = d.kind !== 'item' && p.has(this.pick), low = p.s.level < (d.level || 1); this.button('buy', 782, 838, 332, 72, own ? 'Owned' : low ? `Level ${d.level}` : `Buy $${num(d.price)}`, GREEN, () => { this.note = p.buy(this.pick) || `${d.name} is yours. Find it in your inventory.`; if (!this.note.includes('yours')) sfx.no(); else sfx.coin(); }, { off: own || low || p.s.cash < d.price, size: 36 }); }); }
  /** The fruit list: click a row, then again to buy. */
  #stall() {
    const { p } = this, g = this.g, Y = '#ffd21f', ids = SHOPS[this.npc.name], H = 158, line = (x, y, w, h) => { g.strokeStyle = Y; g.lineWidth = 5; g.strokeRect(x, y, w, h); }; g.fillStyle = '#242424'; g.fillRect(20, 20, 1160, 960); g.fillStyle = '#000'; g.fillRect(20, 20, 1160, 92); g.fillRect(20, 912, 1160, 68);
    this.plain('Fruits', 46, 86, 62); this.plain(`$${num(p.s.cash)}`, 960, 82, 46, { a: 'right', c: '#2bff2b', w: 380 }); g.fillStyle = Y; g.fillRect(1000, 34, 164, 64); g.fillStyle = '#ffee58'; g.fillRect(1000, 34, 164, 30); this.text('Back', 1082, 80, 36, { a: 'center' }); if (this.over === 'close') { g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(1000, 34, 164, 64); } this.hot.push({ id: 'close', x: 990, y: 24, w: 184, h: 84, fn: () => this.hide() });
    ids.forEach((id, i) => {
      const d = ITEMS[id], y = 118 + i * H, own = d.kind !== 'item' && p.has(id), q = g.createLinearGradient(20, 0, 1130, 0), on = this.pick === id; q.addColorStop(0, on ? '#b09a2c' : '#8a7a38'); q.addColorStop(.6, on ? '#8f8a74' : '#74716a'); g.fillStyle = q; g.fillRect(23, y, 1110, H - 8); line(23, y, 1110, H - 8); if (this.over === `buy:${id}`) { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(23, y, 1110, H - 8); }
      g.fillStyle = '#5b5b5d'; g.strokeStyle = '#b9b9bb'; g.lineWidth = 5; g.beginPath(); g.roundRect(42, y + 12, 126, 126, 10); g.fill(); g.stroke(); this.item(id, 53, y + 23, 104); this.plain(d.name, 194, y + 66, 62, { w: 560 });
      if (own) { g.fillStyle = '#000'; g.beginPath(); g.ellipse(268, y + 104, 92, 24, -.03, 0, 7); g.fill(); this.plain('(Owned)', 268, y + 116, 38, { a: 'center', c: '#ff2e2e' }); } else this.plain(`$${num(d.price)}`, 194, y + 120, 46, { c: '#2bff2b' });
      d.abilities?.forEach((a, k) => { const by = y + 10 + k * 33; g.fillStyle = 'rgba(190,190,190,.35)'; g.fillRect(970, by, 130, 27); g.fillStyle = '#2d2d2f'; g.beginPath(); g.roundRect(934, by, 29, 27, 5); g.fill(); this.plain(KEYS[k], 948, by + 22, 23, { a: 'center' }); this.icon('star', 984, by + 2, 23); this.plain(`${a.mastery || 1}`, 1058, by + 22, 24, { a: 'center' }); });
      this.hot.push({ id: `buy:${id}`, x: 23, y, w: 1110, h: H - 8, fn: () => { if (own) { this.note = `You already own ${d.name}. Equip it in your inventory.`; sfx.no(); } else if (this.pick !== id) { this.pick = id; this.note = `Press again to buy ${d.name} for $${num(d.price)}.`; } else { const no = p.buy(id); if (no) sfx.no(); else { sfx.coin(); this.pick = null; } this.note = no || `${d.name} is yours. Find it in your inventory.`; } } });
    }); line(20, 20, 1160, 960); line(20, 112, 1160, 0); line(20, 912, 1160, 0); this.plain(this.note || 'Purchased fruits go to the Fruits tab of your inventory.', 44, 960, 38, { w: 1110 });
  }
  dispose() { this.stop(); super.dispose(); }
}
export const KEYS = ['Z', 'X', 'C', 'V'];
/** What is always in view: your card at the top left, the quest at the middle left, the ability slots at the lower right, and short messages. */
export class Hud {
  constructor(world) {
    this.w = world; const make = (W, H, w, k) => { const o = new Sheet(W, H, w, k); o.mesh.renderOrder = 50; o.mesh.material.depthTest = false; world.camera.add(o.mesh); return o; };
    this.card = make(1200, 634, .36, .5); this.quest = make(660, 260, .3); this.slots = make(480, 280, .23); this.said = make(1100, 150, .62); this.said.mesh.renderOrder = 945; this.said.mesh.visible = false; this.slots.mesh.material.opacity = this.card.mesh.material.opacity = this.quest.mesh.material.opacity = .8; this.queue = [];
  }
  /** Shows a short message in front of you; messages wait for each other. */
  say(text, color = '#fff') { if (this.queue.at(-1)?.[0] !== text) this.queue.push([text, color]); if (this.queue.length > 5) this.queue.splice(1, 1); }
  #place() { // in a headset well inside the view, on a screen along its edges
    const { renderer, camera, menu, quests } = this.w, xr = renderer.xr.isPresenting, on = !menu.open, h = Math.tan(camera.fov * PI / 360), w = h * camera.aspect, k = min(1.15, w * .9 / .36), D = 1.6, set = (o, x, y, s, X, Y) => { const m = o.mesh, H = m.geometry.parameters; xr ? (m.position.set(x * D, y * D, -D), m.scale.setScalar(D * (o === this.said ? .85 : 1.05)), m.rotation.set(Math.atan2(y, Math.hypot(x, 1)), Math.atan2(-x, 1), 0, 'YXZ')) : (m.position.set(X * (w - H.width * s / 2 - .02), Y === 0 ? 0 : Y * (h - H.height * s / 2 - .02), -1), m.scale.setScalar(s), m.rotation.set(0, 0, 0)); };
    set(this.card, -.27, .22, k, -1, 1); set(this.quest, -.27, -.05, k, -1, 0); set(this.slots, .25, -.27, k, 1, -1); set(this.said, .3, .2, min(1, w * 1.8 / .62), 0, 0); if (!xr) this.said.mesh.position.y = h * .3; this.card.mesh.visible = on; this.slots.mesh.visible = on && !!this.w.melee.style.abilities.length; this.quest.mesh.visible = on && !!quests.active;
  }
  /** Redraws a panel only when what it shows has changed, and at most four times a second for the big one. */
  #fresh(o, dt, every, key, draw) { o.age = (o.age ?? 9) + dt; if (!o.mesh.visible || o.key === key || o.age < every) return; o.key = key; o.age = 0; o.clear(); draw(); o.done(); }
  update(dt) {
    this.#place(); const { progress: p, combat: c, quests, melee, slot } = this.w, s = p.s, have = p.mastery(s.equipped.melee), q = quests.active, list = melee.style.abilities, left = list.map(a => ceil(melee.left(a)));
    this.#fresh(this.card, dt, .25, [s.level, s.exp, s.cash, s.points, ceil(c.hp), p.maxHp, ceil(c.energy / 4), p.maxEnergy, p.boosted].join(), () => playerCard(this.card, this.w));
    if (q) this.#fresh(this.quest, dt, 0, [q.id, q.done].join(), () => this.#quest(q)); if (list.length) this.#fresh(this.slots, dt, .05, [left, slot, melee.style.name, have, list.map(a => c.energy >= a.energy)].join(), () => this.#slots(list, left, slot, c, have));
    const o = this.said, m = o.mesh; if (this.queue.length) { if (!m.visible) { const [t, col] = this.queue[0]; o.clear(); o.text(t, 550, 98, 60, { a: 'center', c: col, w: 1060 }); o.done(); m.visible = true; this.life = 0; } this.life += dt; m.material.opacity = min(1, this.life * 6, max(0, (2.3 - this.life) * 3)); if (this.life > 2.3 / (1 + .4 * (this.queue.length - 1))) { this.queue.shift(); m.visible = false; } }
  }
  #quest(q) {
    const o = this.quest, g = o.g, put = (t, y) => { g.font = `600 42px ${PLAIN}`; g.fillStyle = '#f4f7ee'; g.textAlign = 'left'; g.fillText(t, 16, y); }; g.fillStyle = 'rgba(14,30,10,.62)'; g.fillRect(0, 46, 660, 214); g.fillStyle = 'rgba(8,20,6,.8)'; g.fillRect(0, 0, 660, 46);
    g.font = `700 34px ${PLAIN}`; g.textAlign = 'left'; g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = '#000'; g.strokeText('QUEST', 16, 35); g.fillStyle = '#fff'; g.fillText('QUEST', 16, 35);
    put(`Defeat ${q.count} ${ENEMIES[q.enemy].name}s (${q.done}/${q.count})`, 96); put('Reward:', 144); put(`$${num(q.cash)}`, 192); put(`${num(q.exp)} EXP`, 240);
  }
  #slots(list, left, slot, c, have) {
    const o = this.slots, g = o.g; o.text(list[slot].name, 240, 40, 30, { a: 'center', w: 440 });
    list.forEach((a, i) => { const x = 8 + (i % 2) * 236, y = 64 + floor(i / 2) * 106, on = i === slot, shut = a.mastery > have, ok = !shut && !left[i] && c.energy >= a.energy; g.fillStyle = on ? 'rgba(126,124,150,.8)' : 'rgba(58,56,72,.7)'; g.beginPath(); g.roundRect(x, y, 228, 90, 14); g.fill(); g.strokeStyle = on ? 'rgba(255,255,255,.9)' : 'rgba(140,138,156,.75)'; g.lineWidth = 7; g.beginPath(); g.roundRect(x + 4, y + 4, 220, 82, 11); g.stroke(); if (left[i]) { g.fillStyle = 'rgba(8,8,14,.45)'; g.fillRect(x + 8, y + 8, 212 * min(1, left[i] / a.cooldown), 74); }
      const q = g.createLinearGradient(0, y + 30, 0, y + 62); q.addColorStop(.5, ok ? '#fff' : '#a5a4b0'); q.addColorStop(.52, ok ? '#c9c8d2' : '#86858f'); if (shut) { o.icon('star', x + 132, y + 28, 32); o.text(`${a.mastery}`, x + 172, y + 57, 30, { c: '#cfced8' }); } o.text(left[i] ? `${left[i]}` : KEYS[i], x + (shut ? 70 : 114), y + 60, 40, { a: 'center', c: q, line: .3 }); });
  }
  dispose() { for (const o of [this.card, this.quest, this.slots, this.said]) o.dispose(); }
}
