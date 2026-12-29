# Pirates vs. Marines VR

A WebXR game for Meta Quest. It is a static site with no build step: host the folder on any HTTPS site and open it in the Meta Quest Browser.

- `src/faction.js` saves the player's faction. The rest of the game should read `factions.current` and use `factions.onChange(fn)`.
- `src/selection.js` is the faction selection screen.
- `src/world.js` is Rookie Island in play: walking, jumping, sword, wardrobe, islanders. `src/combat.js` is the bandit fight: their moves, hits, health and coming back. `src/island.js` builds the island and answers `ground()` and `collide()`.
- `src/character.js` models the characters from a small `look` object (hair, face, top, bottom, colours). `src/avatar.js` moves them: feet, arms, sword, hair and cloth. An avatar is driven by plain numbers (position, turn, head, hands), which is what multiplayer would need to send.
- `src/data.js` lists every item, sword, fruit, accessory, enemy, quest and shop. Add a line there to add content. The dash, energy and bandit punch settings are there too.
- `src/progress.js` has levels, stats, money, equipment, buffs and the JSON save; `src/quests.js` the single active quest and kill credit.
- `src/melee.js` turns fast fists into punches and runs the abilities; `src/gear.js` builds what equipped items look like; `src/ghosts.js` is the after-image of a dash.
- `src/menu.js` draws the pop-up menu, the panels in your view and messages.
- `src/input.js` handles controllers and mouse, `src/audio.js` the sounds, `src/environment.js` the sky, sea and town.
- `tools/art.js` draws the artwork. After changing it, run `node tools/paint.mjs`.
- `node tools/test.mjs` checks everything in an emulated Quest 3 (run `npm install` first; needs Playwright).
- `node tools/rules.mjs` checks the RPG rules in a second, without a browser.
- `python3 tools/music.py <vsco-2-ce folder> <guitar package folder>` performs `assets/rookie-island.mp3` again.
- Add `?reset` to the address to forget the saved faction.

## Controls

| | Quest | Computer |
|---|---|---|
| Walk / run | Left stick / press it | WASD / Shift |
| Dash | Flick the right stick (30 energy) | |
| Turn / look | Hold the left grip and flick the right stick | Drag |
| Jump | A | Space |
| Draw or sheathe sword (buy one from the Sword Seller first) | Right grip | E |
| Attack | Swing the sword, or punch with it sheathed | F |
| Abilities | B for the next slot, right trigger to use it | Z, X, C, V |
| Menu | Menu button, or point at the card at the top left | M, or click the card |
| Health, energy, Exp, quest | Left side of your view | Left side of the screen |
| Buttons on the boards | Point and pull the trigger | Click |

The settings can move the dash to a stick click or a double flick; the right stick then turns by itself. Fruit moves with a star unlock by beating enemies with that fruit equipped.

The menu font is Merriweather (SIL Open Font License 1.1).

## Music credits

"Rookie Island" is an original piece, played with recordings of real instruments: [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) (CC0) and the nylon guitar from [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) (CC BY 3.0, this credit is required).
