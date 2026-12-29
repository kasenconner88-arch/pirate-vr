// Everything the RPG is made of. To add a sword, style, accessory, enemy or quest, add a line here: menus, shops, saves and fights read these tables.
export const RARITY = { Common: '#b9c0cc', Uncommon: '#63d471', Rare: '#4fa8ff', Epic: '#b46bff', Legendary: '#ffb52e' };
export const STATS = { melee: ['Melee', 'More energy, harder punches and abilities'], defense: ['Defense', 'More health'], sword: ['Sword', 'Harder sword cuts'], fruit: ['Fruit', 'For fruit powers, which come later'] };
// Buffs an accessory may give. Percentages add up across everything worn.
export const BUFFS = { hp: ['Health', ''], hpPct: ['Health', '%'], energy: ['Energy', ''], all: ['All damage', '%'], melee: ['Melee damage', '%'], sword: ['Sword damage', '%'], fruit: ['Fruit damage', '%'], speed: ['Move speed', '%'], cooldown: ['Shorter cooldowns', '%'], exp: ['Exp', '%'], cash: ['Money', '%'] };
/* kind: 'item' | 'melee' | 'sword' | 'accessory'
   melee: fist = punch damage, glow = colour of the fists (or null), abilities = four moves, for the slots Z, X, C and V
     shape: 'cone' (in front, several hits), 'slam' (all around), 'bolt' (flies where you point), 'dash' (rush forward) */
export const ITEMS = {
  combat: { kind: 'melee', name: 'Combat', rarity: 'Common', text: 'Bare fists and a sailor\'s stubbornness.', color: '#e9d8b4', glow: null, fist: 10, abilities: [
    { name: 'Quick Barrage', energy: 20, cooldown: 4, power: .8, shape: 'cone', range: 2.3, hits: 4 }, { name: 'Shock Palm', energy: 25, cooldown: 6, power: 2.4, shape: 'bolt', range: 12, size: .55 }, { name: 'Ground Breaker', energy: 40, cooldown: 11, power: 3.2, shape: 'slam', range: 3.8 }, { name: 'Tidal Charge', energy: 30, cooldown: 9, power: 2, shape: 'dash', range: 4 }] },
  ember: { kind: 'melee', name: 'Ember Step', rarity: 'Rare', text: 'A fighting style that sets every blow alight.', color: '#ff8a3a', glow: '#ff6a1f', fist: 16, price: 2500, level: 5, abilities: [
    { name: 'Cinder Flurry', energy: 25, cooldown: 4, power: .85, shape: 'cone', range: 2.6, hits: 5 }, { name: 'Blazing Rush', energy: 30, cooldown: 7, power: 2.4, shape: 'dash', range: 4.5 }, { name: 'Ring of Fire', energy: 50, cooldown: 12, power: 3.6, shape: 'slam', range: 5 }, { name: 'Fire Comet', energy: 45, cooldown: 14, power: 4, shape: 'bolt', range: 16, size: .9 }] },
  cutlass: { kind: 'sword', name: 'Sailor\'s Cutlass', rarity: 'Common', text: 'Plain, sharp and always at your hip.', color: '#e8f2ff', damage: 20, model: {} },
  saltsteel: { kind: 'sword', name: 'Saltsteel Saber', rarity: 'Uncommon', text: 'Forged with sea salt, so it never rusts.', color: '#7fe3d2', damage: 28, price: 1200, model: { blade: '#a9f0e2', guard: '#c9d3e0', grip: '#1f4f63' } },
  nightwave: { kind: 'sword', name: 'Nightwave', rarity: 'Epic', text: 'Its edge glows like the sea after dark.', color: '#b48cff', damage: 42, price: 6000, level: 10, model: { blade: '#cbb0ff', guard: '#3a2b63', grip: '#1c1730', shine: '#5a35c8' } },
  bandana: { kind: 'accessory', name: 'Bandit Bandana', rarity: 'Common', text: 'Still smells of the bandit field.', color: '#c23b3b', wear: 'head', buffs: { hp: 20, exp: 10 } },
  tidecape: { kind: 'accessory', name: 'Tide Cape', rarity: 'Rare', text: 'It pulls you along like a current.', color: '#2f7fd0', wear: 'back', price: 1500, buffs: { hpPct: 10, speed: 8, melee: 10 } },
  pauldron: { kind: 'accessory', name: 'Duelist\'s Pauldron', rarity: 'Epic', text: 'One shoulder of a captain\'s old armour.', color: '#d9a441', wear: 'torso', price: 4000, level: 8, buffs: { sword: 15, energy: 30, cooldown: 10 } },
  apple: { kind: 'item', name: 'Sea Apple', rarity: 'Common', text: 'Crisp and a little salty.', color: '#e0532f', price: 40, use: { hp: 60 } },
  berryjuice: { kind: 'item', name: 'Berry Juice', rarity: 'Common', text: 'Wakes you right up.', color: '#8a4fd0', price: 40, use: { energy: 80 } },
  tonic: { kind: 'item', name: 'Scholar\'s Tonic', rarity: 'Rare', text: 'Everything you do teaches you more.', color: '#ffd24a', price: 600, use: { boost: 600 } },
  cloth: { kind: 'item', name: 'Bandit Cloth', rarity: 'Common', text: 'A material. Crafters will want it one day.', color: '#6d5ab0' },
};
// aggro: how close you get before they attack. drops: [item, chance]
export const ENEMIES = {
  bandit: { name: 'Bandit', level: 5, hp: 175, damage: 8, exp: 12, aggro: 10, drops: [['cloth', .35], ['bandana', .08]] },
  monkey: { name: 'Monkey', level: 14, hp: 300, damage: 14, exp: 30, aggro: 10, drops: [] }, // for the Jungle: fine-tune once that island exists
};
export const QUESTS = {
  bandits: { name: 'Bandit Trouble', giver: 'Quest Giver', level: 1, enemy: 'bandit', count: 5, exp: 300, cash: 350 },
  monkeys: { name: 'Defeat Monkeys', giver: 'Jungle Quest Giver', level: 10, enemy: 'monkey', count: 6, exp: 800, cash: 800 },
};
// Islands that open at a level; the player is told when they get there.
export const UNLOCKS = { 10: 'Jungle' };
export const SHOPS = { 'Sword Seller': ['saltsteel', 'nightwave', 'pauldron'], 'Fruit Seller': ['apple', 'berryjuice', 'tonic'], 'Fighting Teacher': ['ember', 'tidecape'] };
