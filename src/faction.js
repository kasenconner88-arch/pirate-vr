// The player's faction: the single source of truth for the rest of the game.
//   factions.current            -> 'pirates' | 'marines' | null
//   factions.choose('pirates')  -> saves and notifies listeners
//   factions.onChange(fn)       -> fn(newFaction, oldFaction); returns an unsubscribe function
//   factions.clear()            -> forgets the choice, so the selection screen shows again
const KEY = 'pirate-vr.player.v1';
export const FACTIONS = {
  pirates: { id: 'pirates', art: 'pirate', title: 'PIRATES', member: 'PIRATE', color: '#ff5a36',
    text: 'Sail the seas, discover powerful abilities, defeat enemies, and become a legendary pirate.' },
  marines: { id: 'marines', art: 'marine', title: 'MARINES', member: 'MARINE', color: '#4fb4ff',
    text: 'Protect the seas, hunt dangerous pirates, defend islands, and rise through the marine ranks.' },
};
class FactionService {
  #now = null; #subs = new Set();
  constructor() {
    try { const f = JSON.parse(localStorage.getItem(KEY))?.faction; if (Object.hasOwn(FACTIONS, f)) this.#now = f; } catch { /* no or damaged save: treat as a new player */ }
  }
  get current() { return this.#now; }
  choose(id) {
    if (!Object.hasOwn(FACTIONS, id)) throw new Error(`Unknown faction: ${id}`);
    return this.#set(id, () => localStorage.setItem(KEY, JSON.stringify({ faction: id, chosenAt: new Date().toISOString() })));
  }
  clear() { return this.#set(null, () => localStorage.removeItem(KEY)); }
  onChange(fn) { this.#subs.add(fn); return () => this.#subs.delete(fn); }
  #set(id, write) {
    const old = this.#now; this.#now = id; let saved = true;
    try { write(); } catch (e) { saved = false; console.warn('Faction could not be saved on this device', e); }
    if (old !== id) this.#subs.forEach(f => f(id, old));
    return saved;
  }
}
export const factions = new FactionService();
