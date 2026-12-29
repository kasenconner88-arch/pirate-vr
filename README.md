# Pirates vs. Marines VR

A WebXR game for Meta Quest. It is a static site with no build step: host the folder on any HTTPS site and open it in the Meta Quest Browser.

- `src/faction.js` saves the player's faction. The rest of the game should read `factions.current` and use `factions.onChange(fn)`.
- `src/selection.js` is the faction selection screen.
- `src/world.js` is Rookie Island in play: walking, jumping, sword, wardrobe, islanders. `src/combat.js` is the bandit fight: their moves, hits, health and coming back. `src/island.js` builds the island and answers `ground()` and `collide()`.
- `src/character.js` models the characters from a small `look` object (hair, face, outfit, colours). `src/avatar.js` moves them: feet, arms, sword, hair and cloth. An avatar is driven by plain numbers (position, turn, head, hands), which is what multiplayer would need to send.
- `src/input.js` handles controllers and mouse, `src/audio.js` the sounds, `src/environment.js` the sky, sea and town.
- `tools/art.js` draws the artwork. After changing it, run `node tools/paint.mjs`.
- `node tools/test.mjs` checks everything in an emulated Quest 3 (run `npm install` first; needs Playwright).
- `python3 tools/music.py <vsco-2-ce folder> <guitar package folder>` performs `assets/rookie-island.mp3` again.
- Add `?reset` to the address to forget the saved faction.

## Controls

| | Quest | Computer |
|---|---|---|
| Walk / run | Left stick / press it | WASD / Shift |
| Turn / look | Right stick | Drag |
| Jump | A | Space |
| Draw or sheathe sword | Right grip | E |
| Attack | Swing your arm with the sword drawn | F |
| Buttons on the boards | Point and pull the trigger | Click |

## Music credits

"Rookie Island" is an original piece, played with recordings of real instruments: [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) (CC0) and the nylon guitar from [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) (CC BY 3.0, this credit is required).
