// Everything the RPG is made of. To add a sword, style, accessory, enemy or quest, add a line here: menus, shops, saves and fights read these tables.
export const RARITY = { Common: '#b9c0cc', Uncommon: '#63d471', Rare: '#4fa8ff', Epic: '#b46bff', Legendary: '#ffb52e', Mythical: '#ff5468' };
// What stat points can go into: the name and its colour. Melee: harder punches and more energy. Defense: health. Sword: cuts. Fruit: fruit moves.
export const STATS = { melee: ['Melee', '#f08080'], defense: ['Defense', '#6a8cff'], sword: ['Sword', '#a0ff70'], fruit: ['Fruit', '#c080ff'] };
// Buffs an accessory may give. Percentages add up across everything worn.
export const BUFFS = { hp: ['Health', ''], hpPct: ['Health', '%'], energy: ['Energy', ''], all: ['All damage', '%'], fruit: ['Fruit damage', '%'], sword: ['Sword damage', '%'], speed: ['Move speed', '%'], cooldown: ['Shorter cooldowns', '%'], exp: ['Exp', '%'], cash: ['Money', '%'] };
/* kind: 'item' | 'melee' | 'sword' | 'accessory'
   melee: fist = punch damage, glow = colour of the fists (or null), abilities = four moves or none, keys = their letters when they are not Z, X, C and V, icon = its picture
     mastery on a move: the mastery it needs. You gain mastery by beating enemies with the style itself
     shape: 'cone' (in front, several hits), 'slam' (all around), 'bolt' (flies where you point), 'dash' (rush forward), 'rocket', 'airstrike', 'leap', 'fly', 'blades' (a volley), 'tornado' (rush that cuts again and again), 'slasher' (a burst, then one big blade)
     stun: seconds; under 1 is soft (no new attack), 1 to 2 medium (cannot walk either), over 2 hard (frozen).
     elemental (on a fruit): punches of enemies below your level pass through you. hold: seconds the button can be held; a full hold hits for 1.8 times the damage and stuns 3 times as long. slow: flying speed */
export const ITEMS = {
  combat: { kind: 'melee', name: 'Combat', rarity: 'Common', text: 'Bare fists and a sailor\'s stubbornness.', color: '#e9d8b4', glow: null, fist: 10, abilities: [] },
  ember: { kind: 'melee', icon: 'ember', name: 'Ember Fruit', elemental: true, rarity: 'Rare', text: 'A fruit that sets every blow alight.', color: '#ff8a3a', glow: '#ff6a1f', fist: 16, price: 2500, abilities: [
    { name: 'Cinder Flurry', energy: 25, cooldown: 4, power: .85, shape: 'cone', range: 2.6, hits: 5, stun: .5 }, { name: 'Blazing Rush', energy: 30, cooldown: 7, power: 2.4, shape: 'dash', range: 4.5, stun: .9, push: 5 }, { name: 'Ring of Fire', energy: 50, cooldown: 12, power: 3.6, shape: 'slam', range: 5, stun: 1.4, push: 6 }, { name: 'Fire Comet', energy: 45, cooldown: 14, power: 4, shape: 'bolt', range: 16, size: .9, stun: 1.2, push: 5 }] },
  rocket: { kind: 'melee', icon: 'rocket', name: 'Rocket', rarity: 'Common', text: 'A fruit with a short fuse.', color: '#ff9a4a', glow: null, fist: 12, price: 5000, abilities: [
    { name: 'Missile Fist', energy: 20, cooldown: 7.5, power: 2.6, shape: 'rocket', range: 22, size: 2, push: 9, stun: .9, mastery: 1 }, { name: 'Air Strike', energy: 35, cooldown: 10.5, power: 1.5, hits: 5, shape: 'airstrike', range: 14, size: 2, push: 4, stun: .6, mastery: 20 }, { name: 'Rocket Crash', energy: 40, cooldown: 14.25, power: 4, shape: 'leap', range: 14, size: 4, push: 7, stun: 1.8, mastery: 50 }, { name: 'Blast Off', energy: 25, cooldown: 7.5, power: 0, shape: 'fly', mastery: 75 }] },
  spin: { kind: 'melee', icon: 'spin', name: 'Spin', rarity: 'Common', text: 'A fruit that never stands still.', color: '#9ff0dc', glow: null, fist: 11, price: 7500, keys: 'ZXCF', abilities: [
    { name: 'Razor Wind', energy: 15, cooldown: 7.5, power: .75, hits: 5, shape: 'blades', range: 18, size: .7, push: 1, stun: .8, hold: 1.5, mastery: 1 }, { name: 'Tornado Assault', energy: 25, cooldown: 11, power: .8, hits: 5, shape: 'tornado', range: 11, size: 1.9, push: 2, stun: 1.2, mastery: 50 }, { name: 'Air Slasher', energy: 35, cooldown: 14.25, power: .7, hits: 6, last: 2.8, shape: 'slasher', range: 11, size: .75, push: 5, stun: .6, mastery: 90 }, { name: 'Helicopter Flight', energy: 50, cooldown: 7.5, power: 0, shape: 'fly', slow: 3.2, mastery: 25 }] },
  cutlass: { kind: 'sword', name: 'Sailor\'s Cutlass', rarity: 'Common', text: 'Plain, sharp and always at your hip.', color: '#e8f2ff', damage: 20, price: 1000, model: {} },
  bandana: { kind: 'accessory', name: 'Bandit Bandana', rarity: 'Common', text: 'Still smells of the bandit field.', color: '#c23b3b', wear: 'head', buffs: { hp: 20, exp: 10 } },
  tidecape: { kind: 'accessory', name: 'Tide Cape', rarity: 'Rare', text: 'It pulls you along like a current.', color: '#2f7fd0', wear: 'back', price: 1500, buffs: { hpPct: 10, speed: 8, fruit: 10 } },
  // pauldron, apple, berryjuice and tonic are no longer sold; players who already own them keep them
  pauldron: { kind: 'accessory', name: 'Duelist\'s Pauldron', rarity: 'Epic', text: 'One shoulder of a captain\'s old armour.', color: '#d9a441', wear: 'torso', price: 4000, level: 8, buffs: { sword: 15, energy: 30, cooldown: 10 } },
  apple: { kind: 'item', name: 'Sea Apple', rarity: 'Common', text: 'Crisp and a little salty.', color: '#e0532f', price: 40, use: { hp: 60 } },
  berryjuice: { kind: 'item', name: 'Berry Juice', rarity: 'Common', text: 'Wakes you right up.', color: '#8a4fd0', price: 40, use: { energy: 80 } },
  tonic: { kind: 'item', name: 'Scholar\'s Tonic', rarity: 'Rare', text: 'Everything you do teaches you more.', color: '#ffd24a', price: 600, use: { boost: 600 } },
  cloth: { kind: 'item', name: 'Bandit Cloth', rarity: 'Common', text: 'A material. Crafters will want it one day.', color: '#6d5ab0' },
};
/** The fruits themselves, as things you can hold: 'fruit-rocket' and so on. Eating one uses it up and gives you its power; there is only ever one power. */
export const FRUITS = Object.keys(ITEMS).filter(id => ITEMS[id].kind === 'melee' && ITEMS[id].price); for (const id of FRUITS) { const { name, icon, rarity, color, price } = ITEMS[id]; ITEMS[`fruit-${id}`] = { kind: 'item', fruit: id, icon, name: name.replace(/( Fruit)?$/, ' Fruit'), rarity, color, price, text: 'A real one. Take it out to eat it or give it away.' }; }
/* How enemies punch. Everyone, bosses too, swings once every .7 to 1 second: windup + cooldown, also after the finisher (tools/rules.mjs checks it).
   Seconds: windup before the blow, window in which it can land, cooldown after punches 1 to 4, finisher after punch 5, reset: a pause this long starts the combo again.
   reach: metres, 9 to 12 studs in front of them. close: how near they step for it. knockback: metres per second you are thrown by punch 5 only, for knockTime seconds. */
const BRAWL = { hits: 5, windup: .4, window: .14, cooldown: .45, finisher: .6, reset: 2.6, reach: 2.5, close: 1.35, knockback: 9, knockTime: .3 }, SMASH = { ...BRAWL, windup: .45, cooldown: .5, finisher: .55, reach: 2.9, close: 1.65 }, CRUSH = { ...SMASH, window: .18, reach: 3.35, close: 2.45, knockback: 12 };
// aggro: how close you get before they attack. drops: [item, chance]. scale: size. ape: which body, hunch: how far it leans on its arms. boss: its respawn is counted down on a sign, blows cannot stop its attacks, and slam is its special move. respawn: seconds, 12 without
/* The rhythm of your own blows. string: this many blows make a combo, the last one throws back (sword: 3). shove: metres per second. lag: seconds before you can strike again after the last blow. reset: a pause this long starts a new combo. stun: how long a fruit's punches and swords hold an enemy; plain fists never do. */
export const M1 = { string: 4, sword: 3, shove: 8.5, lag: .75, reset: 1.1, stun: .42 };
export const ENEMIES = {
  bandit: { name: 'Bandit', level: 5, hp: 175, damage: 8, exp: 12, aggro: 10, combo: BRAWL, drops: [['cloth', .35], ['bandana', .08]] },
  monkey: { name: 'Monkey', level: 14, hp: 170, damage: 6.5, exp: 40, aggro: 9, combo: BRAWL, drops: [], ape: 'monkey', hunch: .32, scale: .84 },
  gorilla: { name: 'Gorilla', level: 20, hp: 220, damage: 9.8, exp: 80, aggro: 9, combo: SMASH, drops: [], ape: 'gorilla', hunch: .5, scale: 1.2 },
  gorillaKing: { name: 'The Gorilla King', level: 25, hp: 1000, damage: 27.7, exp: 600, aggro: 12, combo: CRUSH, drops: [], ape: 'king', hunch: .46, scale: 1.95, boss: true, respawn: 120, slam: { every: 9, reach: 5.5, windup: 1.08, damage: 27.7, stun: .8 } },
};
export const QUESTS = {
  bandits: { name: 'Bandit Trouble', giver: 'Quest Giver', level: 1, enemy: 'bandit', count: 5, exp: 300, cash: 350 },
  monkeys: { name: 'Monkeys', giver: 'Adventurer', level: 10, enemy: 'monkey', count: 6, exp: 2300, cash: 800 },
  gorillas: { name: 'Gorillas', giver: 'Adventurer', level: 15, enemy: 'gorilla', count: 8, exp: 4500, cash: 1200 },
  gorillaKing: { name: 'The Gorilla King (Boss)', giver: 'Adventurer', level: 20, enemy: 'gorillaKing', count: 1, exp: 9500, cash: 2000 },
};
// Islands that open at a level; the player is told when they get there.
export const ISLES = { rookie: { name: 'Rookie Island', sea: 1, music: 'rookie-island' }, port: { name: 'The Port', sea: 1, music: 'the-port' }, jungle: { name: 'Jungle Island', sea: 1, music: 'jungle-island' } }, UNLOCKS = { 10: 'Jungle Island' };
/** Silver Chests: Beli inside, and how many seconds until the chest is back. */
export const CHEST = { min: 250, max: 1695, wait: 180 };
/** Deep water: whoever has eaten a fruit loses this share of full health per second. */
export const DROWN = .25;
export const SHOPS = { 'Sword Seller': ['cutlass', 'tidecape'], 'Fruit Seller': ['fruit-rocket', 'fruit-spin', 'fruit-ember'] };
/* The Fruit Gambler. price: base + step for every level above the first, up to level top. wait: hours between two rolls, one clock for all seas. weights: how often each rarity comes up compared with the others; a rarity without fruits is left out. */
export const ROLL = { level: 50, base: 25000, step: 150, top: 3000, wait: 2, weights: { Common: 80, Uncommon: 40, Rare: 12, Epic: 6, Legendary: 3, Mythical: 1 } };
export const TITLES = { 132: { name: 'Risk Taker', how: 'Roll a fruit at the Fruit Gambler' }, 133: { name: 'Luck of the Draw', how: 'Roll a fruit worth $1,000,000 in the Second or Third Sea' } };
/* The dash: click the right stick. distance is in studs, stud turns them into metres. perk: multiply the energy cost (a fruit or race may halve it). safeZone: shorter dashes away from the bandit field. color: null = your skin tone. */
export const DASH = { energy: 30, perk: 1, distance: 24, stud: .28, time: .22, cooldown: .35, safeZone: .8, color: null };
// Energy: seconds before it refills, then the share of your maximum per second. In the air it refills at half speed.
export const ENERGY = { delay: 1.25, perSecond: .035, air: .5 };
