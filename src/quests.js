import { ENEMIES, ITEMS, QUESTS } from './data.js';
// One quest at a time. Enemies carry a type and remember who hurt them, so kills count whoever respawns when.
/** '6 Monkeys', but '1 The Gorilla King' is just his name. */
export const foes = (q) => q.count > 1 ? `${q.count} ${ENEMIES[q.enemy].name}s` : ENEMIES[q.enemy].name;
export class Quests {
  constructor(progress) { this.p = progress; }
  get active() { const q = this.p.s.quest; return q && { ...QUESTS[q.id], id: q.id, done: q.count }; }
  /** Returns null when accepted, or the reason why not. A new quest replaces the old one. */
  accept(id) { if (this.p.s.level < QUESTS[id].level) return `Requires Level ${QUESTS[id].level}!`; this.p.s.quest = { id, count: 0 }; this.p.tell('quest', id); this.p.save(); return null; }
  cancel() { this.p.s.quest = null; this.p.save(); }
  /** Call once per defeated enemy that this player damaged. */
  kill(type, luck = Math.random) {
    const p = this.p, e = ENEMIES[type], q = p.s.quest, got = []; for (const [id, chance] of e.drops) if (luck() < chance && (ITEMS[id].kind === 'item' || !p.has(id))) { p.add(id); got.push(id); }
    p.gain(e.exp); if (q && QUESTS[q.id].enemy === type && ++q.count >= QUESTS[q.id].count) { const d = QUESTS[q.id]; p.s.quest = null; p.gain(d.exp, d.cash); p.tell('done', q.id); } else p.save(); return got;
  }
}
