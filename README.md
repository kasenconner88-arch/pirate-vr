# Pirates vs. Marines VR

A WebXR game for Meta Quest. It is a static site with no build step: host the folder on any HTTPS site and open it in the Meta Quest Browser.

- `src/faction.js` saves the player's faction. The rest of the game should read `factions.current` and use `factions.onChange(fn)`.
- `src/selection.js` is the faction selection screen, `src/world.js` the starter port it fades into.
- `src/input.js` handles controllers and mouse, `src/audio.js` the sounds, `src/environment.js` the sky, sea and town.
- `tools/art.js` draws the artwork. After changing it, run `node tools/paint.mjs`.
- `node tools/test.mjs` checks everything in an emulated Quest 3 (run `npm install` first; needs Playwright).
- Add `?reset` to the address to forget the saved faction.
