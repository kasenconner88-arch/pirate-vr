# Pirates vs. Marines VR

A WebXR game for Meta Quest. It is a static site with no build step: host the folder on any HTTPS site and open it in the Meta Quest Browser.

- `src/faction.js` saves the player's faction. The rest of the game should read `factions.current` and use `factions.onChange(fn)`.
- `src/selection.js` is the faction selection screen.
- `src/world.js` is the game in play: walking, swimming, sailing, jumping, sword, wardrobe, islanders. `src/combat.js` is the bandit fight: their moves, hits, health and coming back. `src/island.js` builds Rookie Island, holds what every island is made with, and answers `ground()`, `collide()` and `surfaceAt()` (what the ground is made of). `src/nature.js` grows the trees, grass and flowers; `src/effects.js` has footprints, splashes, the passing storm and the gulls.
- `src/port.js` is the Port, straight ahead of the starter docks (about 25 seconds in the Dinghy), and `src/jungle.js` is Jungle Island, another 20 seconds in the same line. `src/ape.js` sculpts the monkeys, gorillas and their king. `src/boat.js` is the Dinghy: its model, handling and the search for a free spot in the water.
- `src/net.js` is playing together: up to six players share a live room named after a four-number join code (menu, Ally). It uses the `room` capability of the claude.ai page that hosts the game, so it does nothing on any other server. The player who has been there longest runs the bandits; each player's own game decides what hits them and saves their own rewards. Players cannot hurt each other.
- `src/character.js` models the characters from a small `look` object (hair, head shape, face, top, bottom, colours). `src/avatar.js` moves them: feet, arms, sword, hair and cloth. An avatar is driven by plain numbers (position, turn, head, hands), which is what multiplayer would need to send.
- `src/data.js` lists every item, sword, fruit, accessory, enemy, quest and shop. Add a line there to add content. The dash, energy and bandit punch settings are there too.
- `src/progress.js` has levels, stats, money, equipment, buffs and the JSON save; `src/quests.js` the single active quest and kill credit.
- `src/skills.js` holds how every ability looks, moves and sounds. **Every new fruit, sword or ability must follow the standard written at the top of that file**: its own colours, pose, stages (start, shot or burst, hit, end) and recordings. `src/fx.js` is the effect engine they share. `node tools/test.mjs "" skills` fails when an ability misses a part or borrows one from another.
- `src/chests.js` runs the Silver Chests: where they stand is in each island's file, what they pay in `src/data.js`.
- `src/melee.js` turns fast fists into punches and runs the abilities; `src/gear.js` builds what equipped items look like; `src/ghosts.js` is the after-image of a dash.
- `src/menu.js` draws the pop-up menu, the panels in your view and messages.
- `src/input.js` handles controllers and mouse, `src/audio.js` the sounds (footsteps, dashes and the like take a place in the world, so they also work for other people), `src/environment.js` the sky, sea and town.
- `tools/art.js` draws the artwork. After changing it, run `node tools/paint.mjs`.
- `node tools/test.mjs` checks everything in an emulated Quest 3 (run `npm install` first; needs Playwright).
- `node tools/rules.mjs` checks the RPG rules in a second, without a browser.
- `python3 tools/music.py <vsco-2-ce folder> <guitar package folder>` performs `assets/rookie-island.mp3` again, `python3 tools/islands.py <vsco-2-ce folder> <guitar package folder> the-port|jungle-island` the other two. The players are in `tools/band.py`.
- `python3 -I tools/sounds.py <sounds folder> <whooshes folder> <vsco-2-ce folder>` cuts and mixes `assets/foley.mp3` and `assets/ambience.mp3` again.
- Add `?reset` to the address to forget the saved faction.

## Controls

| | Quest | Computer |
|---|---|---|
| Walk / run | Left stick / press it | WASD / Shift |
| Dash | Click the right stick (30 energy) | |
| Turn / look | Right stick | Drag |
| Jump, and once more in the air | A | Space |
| Slots at the bottom: fists, fruit, sword | X for the next one | 1, 2, 3 |
| Draw or sheathe sword (buy one from the Sword Seller first) | X, it is one of the slots | E |
| Attack | Swing the sword, or punch with it sheathed | Click or F |
| Fruit moves | B for the next slot, right trigger to use it | Z, X, C, V (Spin: Z, X, C, F; hold Z for a stronger Razor Wind) |
| Sail (get the free Dinghy from a Boat Seller, then point at it) | Left stick, A to let go | WASD, Space to let go |
| Fruit in your hand | Left hand to your mouth: eat. Menu: store, drop | G |
| Menu | Menu button | M |
| Stats and Items buttons | Only a display, use the menu button | Left side: click |
| Buttons on the boards | Point and pull the trigger | Click |

You have the power of one fruit at a time. Eating uses the fruit up, and eating another replaces the first for good. Up to four accessories can be worn at once.

Whoever has eaten a fruit can never swim again: deep water takes a quarter of their health every second.

## Fighting

- Plain fists never stun: enemies keep walking and swinging, so blows are traded. Every fourth blow (third with a sword) throws the enemy back, and then costs you a short pause.
- Fruits, swords and abilities stun: soft (under 1 second: no new attack), medium (1 to 2: no walking either), hard (longer: frozen).
- Bosses finish their special moves whatever hits them. The Gorilla King slams the ground: leave the circle.
- With an elemental fruit (Ember), the punches of enemies below your level pass through you. Bosses still hit.

The numbers are `M1`, `ENEMIES` and the abilities' `stun` in `src/data.js`.

Stat points: Melee (punches and energy), Defense (health), Sword (cuts), Fruit (fruit moves). Refund gives every point back.

Every enemy in range, bosses too, punches every 0.7 to 1 second and reaches 9 to 12 studs. The Gorilla King is back 2 minutes after a defeat.

Fruit moves with a star unlock by beating enemies with that fruit equipped.

The menu font is Merriweather, the messages and on-screen panels use Source Sans 3 (both SIL Open Font License 1.1).

## Music credits

"Rookie Island", "The Port" and "Jungle Island" are original pieces, played with recordings of real instruments: [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) (CC0) and the nylon guitar from [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) (CC BY 3.0, this credit is required).

## Sound credits

Footsteps, nature, blows, abilities, boat and chests are cut and layered from CC0 recordings: Kenney, OpenGameArt and Freesound sounds collected in [game-sound-effects](https://www.npmjs.com/package/game-sound-effects), and the Wyzowl kit in [@fastmotion/sfx](https://www.npmjs.com/package/@fastmotion/sfx). The level-up chime is played with VSCO 2 instruments. All mixes are original.
