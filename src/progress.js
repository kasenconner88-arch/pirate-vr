import { ITEMS, STATS, QUESTS, UNLOCKS, ISLES, FRUITS, ROLL, TITLES, CHEST } from './data.js';
// The player's level, stats, money, belongings and settings. Pure rules and one JSON save: nothing here draws or knows about VR.
const KEY = 'pirate-vr.progress.v2', { floor, max, min, round } = Math;
export const POINTS = 3, SLOTS = { melee: 'melee', sword: 'sword', accessory: 'accessory' };
/** Exp needed to leave a level. Four bandit quests reach level 10. Pacing: 25 is the first level, 15 and 3.2 make later ones slower. */
export const required = (level) => { const n = level - 1; return round(25 + 15 * n + 3.2 * n * n); };
/** Mastery exp needed to leave a mastery level: about 20 bandits to reach 20, 90 to reach 50, 180 to reach 75. */
export const masteryNeed = (level) => 6 + .6 * level;
const fresh = () => ({ v: 3, level: 1, exp: 0, cash: 0, points: 0, stats: { melee: 0, defense: 0, sword: 0 }, items: { combat: 1 }, mastery: {}, equipped: { melee: 'combat', sword: null, accessory: null }, quest: null, boostUntil: 0, isle: 'rookie', rollAt: 0, chests: {}, titles: {}, title: null, settings: { music: 2, sounds: 3, turn: 1, punch: 1 } });
const whole = (v, d = 0, top = 1e15) => Number.isFinite(v) ? min(top, max(0, floor(v))) : d;
/** Turns anything read from storage into a valid state, so a damaged or older save never breaks the game. */
export function clean(raw) {
  const s = fresh(), r = raw && typeof raw === 'object' ? raw : {}; s.level = max(1, whole(r.level, 1, 4000)); s.exp = min(required(s.level) - 1, whole(r.exp)); s.cash = whole(r.cash); s.points = whole(r.points); s.boostUntil = whole(r.boostUntil); s.rollAt = min(whole(r.rollAt), Date.now() + ROLL.wait * 36e5); /* a wrong clock never locks you out for longer than one wait */
  for (const [k, t] of Object.entries(r.chests && typeof r.chests === 'object' ? r.chests : {}).slice(0, 40)) if (/^[a-z]+\d$/.test(k)) s.chests[k] = min(whole(t), Date.now() + CHEST.wait * 1000);
  if (typeof r.isle === 'string' && Object.hasOwn(ISLES, r.isle)) s.isle = r.isle; for (const t in TITLES) if (r.titles?.[t]) s.titles[t] = 1; if (s.titles[r.title]) s.title = String(r.title);
  for (const k in STATS) s.stats[k] = whole(r.stats?.[k]); s.stats.melee += whole(r.stats?.fruit); /* Fruit was a stat of its own once */ for (const k in s.settings) s.settings[k] = whole(r.settings?.[k], s.settings[k], 3);
  for (const id in ITEMS) { const n = whole(r.items?.[id], 0, ITEMS[id].kind === 'item' ? 9999 : 1); if (n) s.items[id] = n; if (ITEMS[id].kind === 'melee' && r.mastery?.[id]) s.mastery[id] = whole(r.mastery[id]); }
  if (r.v !== 3) { delete s.items.cutlass; for (const [id, paid] of [['saltsteel', 1200], ['nightwave', 6000]]) if (r.items?.[id]) s.cash += paid; } // the cutlass is sold now, and swords that left the game are paid back
  for (const k in SLOTS) { const id = r.equipped?.[k]; if (id === null && k !== 'melee') s.equipped[k] = null; else if (typeof id === 'string' && Object.hasOwn(ITEMS, id) && ITEMS[id].kind === k && s.items[id]) s.equipped[k] = id; }
  if (typeof r.quest?.id === 'string' && Object.hasOwn(QUESTS, r.quest.id)) s.quest = { id: r.quest.id, count: whole(r.quest.count, 0, QUESTS[r.quest.id].count - 1) }; return s;
}
/** Each fruit and its chance at the Fruit Gambler: rarities by weight, fruits of one rarity equally. */
export function odds() { const by = {}; for (const id of FRUITS) (by[ITEMS[id].rarity] ||= []).push(id); const all = Object.keys(by).reduce((n, r) => n + ROLL.weights[r], 0); return FRUITS.map(id => [id, ROLL.weights[ITEMS[id].rarity] / all / by[ITEMS[id].rarity].length]).sort((a, b) => b[1] - a[1]); }
export class Progress {
  constructor() { try { localStorage.removeItem('pirate-vr.progress.v1'); } catch { /* nothing to clear */ } /* the old, faster levels: everyone starts again */ let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* start fresh */ } this.s = clean(raw); this.heard = []; }
  /** fn(event, detail): 'change' after every change, plus 'level' { level, points }, 'mastery' { id, level, moves }, 'unlock' (island), 'gain', 'equip', 'quest', 'done'. */
  on(fn) { this.heard.push(fn); return () => { this.heard = this.heard.filter(f => f !== fn); }; }
  tell(event, detail) { for (const f of this.heard) f(event, detail); }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch { /* private mode: play on without saving */ } this.tell('change'); }
  // ---- buffs and derived numbers ----
  buff(k) { return ITEMS[this.s.equipped.accessory]?.buffs[k] || 0; }
  get maxHp() { const own = 100 + 5 * this.s.stats.defense; return own + this.buff('hp') + round(own * this.buff('hpPct') / 100); }
  get maxEnergy() { return 100 + 5 * this.s.stats.melee + this.buff('energy'); }
  get speed() { return 1 + this.buff('speed') / 100; }
  /** kind: 'melee' | 'sword'. Every stat point adds 4 %. */
  damage(kind, base) { return base * (1 + .04 * this.s.stats[kind]) * (1 + (this.buff(kind) + this.buff('all')) / 100); }
  cooldown(seconds) { return seconds * (1 - min(60, this.buff('cooldown')) / 100); }
  get boosted() { return this.s.boostUntil > Date.now(); }
  // ---- growing ----
  gain(exp, cash = 0) {
    const s = this.s, e = round(exp * (this.boosted ? 2 : 1) * (1 + this.buff('exp') / 100)), c = round(cash * (1 + this.buff('cash') / 100)), from = s.level; s.exp += e; s.cash += c;
    while (s.exp >= required(s.level)) { s.exp -= required(s.level); s.level++; s.points += POINTS; } this.tell('gain', { exp: e, cash: c, twice: this.boosted }); if (s.level > from) this.tell('level', { level: s.level, points: (s.level - from) * POINTS }); for (const l in UNLOCKS) if (from < l && s.level >= l) this.tell('unlock', { level: l, island: UNLOCKS[l] }); this.save(); return e;
  }
  mastery(id) { let exp = this.s.mastery[id] || 0, level = 1; while (level < 100 && exp >= masteryNeed(level)) exp -= masteryNeed(level++); return level; }
  /** Practice with the style you are wearing. */
  train(exp) { const id = this.s.equipped.melee, was = this.mastery(id); this.s.mastery[id] = (this.s.mastery[id] || 0) + exp; const now = this.mastery(id); if (now > was) this.tell('mastery', { id, level: now, moves: ITEMS[id].abilities.filter(a => a.mastery > was && a.mastery <= now).map(a => a.name) }); this.save(); }
  spend(stat, n = 1) { n = min(n, this.s.points); if (!Object.hasOwn(STATS, stat) || !(n > 0)) return false; this.s.points -= n; this.s.stats[stat] += n; this.save(); return true; }
  boost(seconds) { this.s.boostUntil = max(Date.now(), this.s.boostUntil) + seconds * 1000; this.save(); }
  // ---- the Fruit Gambler ----
  get rollPrice() { return ROLL.base + ROLL.step * (min(ROLL.top, this.s.level) - 1); }
  /** Pays for one roll. Returns { id } of the fruit, or { no } with the reason why not. */
  roll(sea = 1, luck = Math.random, now = Date.now()) {
    const s = this.s, price = this.rollPrice; if (s.level < ROLL.level) return { no: `Come back at level ${ROLL.level}` }; if (now < s.rollAt) return { no: 'Not yet. One roll every two hours' }; if (s.cash < price) return { no: 'Not enough money' };
    s.cash -= price; s.rollAt = now + ROLL.wait * 36e5; let x = luck(), id; for (const [k, chance] of odds()) { id = k; if ((x -= chance) < 0) break; } this.save(); this.award(132); if (sea > 1 && ITEMS[id].price >= 1e6) this.award(133); return { id };
  }
  /** Whoever has eaten a fruit can never swim again, whether its power is switched on or not. */
  get cursed() { return FRUITS.some(id => this.has(id)); }
  award(t) { if (this.s.titles[t]) return; this.s.titles[t] = 1; this.s.title = String(t); this.tell('title', t); this.save(); }
  // ---- belongings ----
  has(id) { return this.s.items[id] || 0; }
  add(id, n = 1) { this.s.items[id] = ITEMS[id].kind === 'item' ? this.has(id) + n : 1; this.save(); }
  take(id) { if (!this.has(id)) return false; if (!--this.s.items[id]) delete this.s.items[id]; this.save(); return true; }
  /** Returns null when bought, or the reason why not. */
  buy(id) { const d = ITEMS[id], s = this.s; if (d.kind !== 'item' && this.has(id)) return 'You already own this'; if (s.level < (d.level || 1)) return `Reach level ${d.level} first`; if (s.cash < d.price) return 'Not enough money'; s.cash -= d.price; this.add(id); return null; }
  /** Equips an item, or takes it off when it is already on. A fighting style can only be swapped for another. */
  toggle(id) { const k = SLOTS[ITEMS[id]?.kind], e = this.s.equipped; if (!k || !this.has(id) || k === 'melee' && e[k] === id) return false; e[k] = e[k] === id ? null : id; this.tell('equip', k); this.save(); return true; }
}
