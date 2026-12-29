// Everything the RPG is made of. To add a sword, style, accessory, enemy or quest, add a line here: menus, shops, saves and fights read these tables.
export const RARITY = { Common: '#b9c0cc', Uncommon: '#63d471', Rare: '#4fa8ff', Epic: '#b46bff', Legendary: '#ffb52e' };
// 'melee' is what the game calls Fruit: punches and fruit moves. The key keeps its old name so saves stay valid.
export const STATS = { melee: ['Fruit', 'More energy, harder punches and fruit moves'], defense: ['Defense', 'More health'], sword: ['Sword', 'Harder sword cuts'] };
// Buffs an accessory may give. Percentages add up across everything worn.
export const BUFFS = { hp: ['Health', ''], hpPct: ['Health', '%'], energy: ['Energy', ''], all: ['All damage', '%'], melee: ['Fruit damage', '%'], sword: ['Sword damage', '%'], speed: ['Move speed', '%'], cooldown: ['Shorter cooldowns', '%'], exp: ['Exp', '%'], cash: ['Money', '%'] };
/* kind: 'item' | 'melee' | 'sword' | 'accessory'
   melee: fist = punch damage, glow = colour of the fists (or null), abilities = four moves, for the slots Z, X, C and V, icon = its picture
     mastery on a move: the mastery it needs. You gain mastery by beating enemies with the style itself
     shape: 'cone' (in front, several hits), 'slam' (all around), 'bolt' (flies where you point), 'dash' (rush forward), 'rocket', 'airstrike', 'leap', 'fly' */
export const ITEMS = {
  combat: { kind: 'melee', name: 'Combat', rarity: 'Common', text: 'Bare fists and a sailor\'s stubbornness.', color: '#e9d8b4', glow: null, fist: 10, abilities: [
    { name: 'Quick Barrage', energy: 20, cooldown: 4, power: .8, shape: 'cone', range: 2.3, hits: 4 }, { name: 'Shock Palm', energy: 25, cooldown: 6, power: 2.4, shape: 'bolt', range: 12, size: .55 }, { name: 'Ground Breaker', energy: 40, cooldown: 11, power: 3.2, shape: 'slam', range: 3.8 }, { name: 'Tidal Charge', energy: 30, cooldown: 9, power: 2, shape: 'dash', range: 4 }] },
  ember: { kind: 'melee', icon: 'ember', name: 'Ember Fruit', rarity: 'Rare', text: 'A fruit that sets every blow alight.', color: '#ff8a3a', glow: '#ff6a1f', fist: 16, price: 2500, abilities: [
    { name: 'Cinder Flurry', energy: 25, cooldown: 4, power: .85, shape: 'cone', range: 2.6, hits: 5 }, { name: 'Blazing Rush', energy: 30, cooldown: 7, power: 2.4, shape: 'dash', range: 4.5 }, { name: 'Ring of Fire', energy: 50, cooldown: 12, power: 3.6, shape: 'slam', range: 5 }, { name: 'Fire Comet', energy: 45, cooldown: 14, power: 4, shape: 'bolt', range: 16, size: .9 }] },
  rocket: { kind: 'melee', icon: 'rocket', name: 'Rocket', rarity: 'Common', text: 'A fruit with a short fuse.', color: '#ff9a4a', glow: null, fist: 12, price: 5000, abilities: [
    { name: 'Missile Fist', energy: 20, cooldown: 7.5, power: 2.6, shape: 'rocket', range: 22, size: 2, push: 9, mastery: 1 }, { name: 'Air Strike', energy: 35, cooldown: 10.5, power: 1.5, hits: 5, shape: 'airstrike', range: 14, size: 2, push: 4, mastery: 20 }, { name: 'Rocket Crash', energy: 40, cooldown: 14.25, power: 4, shape: 'leap', range: 14, size: 4, push: 7, mastery: 50 }, { name: 'Blast Off', energy: 25, cooldown: 7.5, power: 0, shape: 'fly', mastery: 75 }] },
  cutlass: { kind: 'sword', name: 'Sailor\'s Cutlass', rarity: 'Common', text: 'Plain, sharp and always at your hip.', color: '#e8f2ff', damage: 20, price: 1000, model: {} },
  bandana: { kind: 'accessory', name: 'Bandit Bandana', rarity: 'Common', text: 'Still smells of the bandit field.', color: '#c23b3b', wear: 'head', buffs: { hp: 20, exp: 10 } },
  tidecape: { kind: 'accessory', name: 'Tide Cape', rarity: 'Rare', text: 'It pulls you along like a current.', color: '#2f7fd0', wear: 'back', price: 1500, buffs: { hpPct: 10, speed: 8, melee: 10 } },
  pauldron: { kind: 'accessory', name: 'Duelist\'s Pauldron', rarity: 'Epic', text: 'One shoulder of a captain\'s old armour.', color: '#d9a441', wear: 'torso', price: 4000, level: 8, buffs: { sword: 15, energy: 30, cooldown: 10 } },
  apple: { kind: 'item', name: 'Sea Apple', rarity: 'Common', text: 'Crisp and a little salty.', color: '#e0532f', price: 40, use: { hp: 60 } },
  berryjuice: { kind: 'item', name: 'Berry Juice', rarity: 'Common', text: 'Wakes you right up.', color: '#8a4fd0', price: 40, use: { energy: 80 } },
  tonic: { kind: 'item', name: 'Scholar\'s Tonic', rarity: 'Rare', text: 'Everything you do teaches you more.', color: '#ffd24a', price: 600, use: { boost: 600 } },
  cloth: { kind: 'item', name: 'Bandit Cloth', rarity: 'Common', text: 'A material. Crafters will want it one day.', color: '#6d5ab0' },
};
/* How a bandit punches. Seconds: windup before the blow, window in which it can land, cooldown after punches 1 to 4, finisher after punch 5, reset: a pause this long starts the combo again.
   reach: metres. knockback: metres per second you are thrown by punch 5 only, for knockTime seconds. */
const BRAWL = { hits: 5, windup: .6, window: .14, cooldown: .8, finisher: 1.9, reset: 2.6, reach: 1.6, knockback: 9, knockTime: .3 };
// aggro: how close you get before they attack. drops: [item, chance]
export const ENEMIES = {
  bandit: { name: 'Bandit', level: 5, hp: 175, damage: 8, exp: 12, aggro: 10, combo: BRAWL, drops: [['cloth', .35], ['bandana', .08]] },
  monkey: { name: 'Monkey', level: 14, hp: 300, damage: 14, exp: 30, aggro: 10, combo: BRAWL, drops: [] }, // for the Jungle: fine-tune once that island exists
};
export const QUESTS = {
  bandits: { name: 'Bandit Trouble', giver: 'Quest Giver', level: 1, enemy: 'bandit', count: 5, exp: 300, cash: 350 },
  monkeys: { name: 'Defeat Monkeys', giver: 'Jungle Quest Giver', level: 10, enemy: 'monkey', count: 6, exp: 800, cash: 800 },
};
// Islands that open at a level; the player is told when they get there.
export const UNLOCKS = { 10: 'Jungle' };
export const SHOPS = { 'Sword Seller': ['cutlass', 'tidecape', 'pauldron'], 'Fruit Seller': ['rocket', 'ember', 'apple', 'berryjuice', 'tonic'] };
/* The dash on the right stick. distance is in studs, stud turns them into metres. perk: multiply the energy cost (a fruit or race may halve it). safeZone: shorter dashes away from the bandit field.
   deadzone: how far the stick must go, again: how far back it must come before the next dash. color: null = your skin tone. */
export const DASH = { energy: 30, perk: 1, distance: 24, stud: .28, time: .22, cooldown: .35, safeZone: .8, deadzone: .75, again: .35, double: .35, color: null };
export const DASH_INPUT = ['Flick', 'Click', 'Double flick'];
// Energy: seconds before it refills, then the share of your maximum per second. In the air it refills at half speed.
export const ENERGY = { delay: 1.25, perSecond: .035, air: .5 };
