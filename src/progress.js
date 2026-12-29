import { ITEMS, STATS, QUESTS, UNLOCKS } from './data.js';
// The player's level, stats, money, belongings and settings. Pure rules and one JSON save: nothing here draws or knows about VR.
const KEY = 'pirate-vr.progress.v2', { floor, max, min, round } = Math;
export const POINTS = 3, SLOTS = { melee: 'melee', sword: 'sword', accessory: 'accessory' };
/** Exp needed to leave a level. Four bandit quests reach level 10. Pacing: 25 is the first level, 15 and 3.2 make later ones slower. */
export const required = (level) => { const n = level - 1; return round(25 + 15 * n + 3.2 * n * n); };
const fresh = () => ({ level: 1, exp: 0, cash: 0, points: 0, stats: { melee: 0, defense: 0, sword: 0, fruit: 0 }, items: { combat: 1, cutlass: 1 }, equipped: { melee: 'combat', sword: 'cutlass', accessory: null }, quest: null, boostUntil: 0, settings: { music: 2, sounds: 3, turn: 1, punch: 1 } });
const whole = (v, d = 0, top = 1e15) => Number.isFinite(v) ? min(top, max(0, floor(v))) : d;
/** Turns anything read from storage into a valid state, so a damaged or older save never breaks the game. */
export function clean(raw) {
  const s = fresh(), r = raw && typeof raw === 'object' ? raw : {}; s.level = max(1, whole(r.level, 1, 4000)); s.exp = min(required(s.level) - 1, whole(r.exp)); s.cash = whole(r.cash); s.points = whole(r.points); s.boostUntil = whole(r.boostUntil);
  for (const k in STATS) s.stats[k] = whole(r.stats?.[k]); for (const k in s.settings) s.settings[k] = whole(r.settings?.[k], s.settings[k], 3);
  for (const id in ITEMS) { const n = whole(r.items?.[id], 0, ITEMS[id].kind === 'item' ? 9999 : 1); if (n) s.items[id] = n; }
  for (const k in SLOTS) { const id = r.equipped?.[k]; if (id === null && k !== 'melee') s.equipped[k] = null; else if (typeof id === 'string' && Object.hasOwn(ITEMS, id) && ITEMS[id].kind === k && s.items[id]) s.equipped[k] = id; }
  if (typeof r.quest?.id === 'string' && Object.hasOwn(QUESTS, r.quest.id)) s.quest = { id: r.quest.id, count: whole(r.quest.count, 0, QUESTS[r.quest.id].count - 1) }; return s;
}
export class Progress {
  constructor() { try { localStorage.removeItem('pirate-vr.progress.v1'); } catch { /* nothing to clear */ } /* the old, faster levels: everyone starts again */ let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* start fresh */ } this.s = clean(raw); this.heard = []; }
  /** fn(event, detail): 'change' after every change, plus 'level' { level, points }, 'unlock' (island), 'gain', 'equip', 'quest', 'done'. */
  on(fn) { this.heard.push(fn); return () => { this.heard = this.heard.filter(f => f !== fn); }; }
  tell(event, detail) { for (const f of this.heard) f(event, detail); }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch { /* private mode: play on without saving */ } this.tell('change'); }
  // ---- buffs and derived numbers ----
  buff(k) { return ITEMS[this.s.equipped.accessory]?.buffs[k] || 0; }
  get maxHp() { const own = 100 + 5 * this.s.stats.defense; return own + this.buff('hp') + round(own * this.buff('hpPct') / 100); }
  get maxEnergy() { return 100 + 5 * this.s.stats.melee + this.buff('energy'); }
  get speed() { return 1 + this.buff('speed') / 100; }
  /** kind: 'melee' | 'sword' | 'fruit'. Every stat point adds 4 %. */
  damage(kind, base) { return base * (1 + .04 * this.s.stats[kind]) * (1 + (this.buff(kind) + this.buff('all')) / 100); }
  cooldown(seconds) { return seconds * (1 - min(60, this.buff('cooldown')) / 100); }
  get boosted() { return this.s.boostUntil > Date.now(); }
  // ---- growing ----
  gain(exp, cash = 0) {
    const s = this.s, e = round(exp * (this.boosted ? 2 : 1) * (1 + this.buff('exp') / 100)), c = round(cash * (1 + this.buff('cash') / 100)), from = s.level; s.exp += e; s.cash += c;
    while (s.exp >= required(s.level)) { s.exp -= required(s.level); s.level++; s.points += POINTS; } this.tell('gain', { exp: e, cash: c }); if (s.level > from) this.tell('level', { level: s.level, points: (s.level - from) * POINTS }); for (const l in UNLOCKS) if (from < l && s.level >= l) this.tell('unlock', { level: l, island: UNLOCKS[l] }); this.save(); return e;
  }
  spend(stat, n = 1) { n = min(n, this.s.points); if (!Object.hasOwn(STATS, stat) || !(n > 0)) return false; this.s.points -= n; this.s.stats[stat] += n; this.save(); return true; }
  boost(seconds) { this.s.boostUntil = max(Date.now(), this.s.boostUntil) + seconds * 1000; this.save(); }
  // ---- belongings ----
  has(id) { return this.s.items[id] || 0; }
  add(id, n = 1) { this.s.items[id] = ITEMS[id].kind === 'item' ? this.has(id) + n : 1; this.save(); }
  take(id) { if (!this.has(id)) return false; if (!--this.s.items[id]) delete this.s.items[id]; this.save(); return true; }
  /** Returns null when bought, or the reason why not. */
  buy(id) { const d = ITEMS[id], s = this.s; if (d.kind !== 'item' && this.has(id)) return 'You already own this'; if (s.level < (d.level || 1)) return `Reach level ${d.level} first`; if (s.cash < d.price) return 'Not enough money'; s.cash -= d.price; this.add(id); return null; }
  /** Equips an item, or takes it off when it is already on. A fighting style can only be swapped for another. */
  toggle(id) { const k = SLOTS[ITEMS[id]?.kind], e = this.s.equipped; if (!k || !this.has(id) || k === 'melee' && e[k] === id) return false; e[k] = e[k] === id ? null : id; this.tell('equip', k); this.save(); return true; }
}
