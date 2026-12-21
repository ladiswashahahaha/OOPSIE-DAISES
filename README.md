# OOPSIE DAISIES

A fast retro-styled arena shooter that runs in a web browser. This is the first test map:
random arenas, movement with no speed limit, three guns that throw you around, and angry
daisies to shoot at.

## Play

**Online:** in this repository open Settings, then Pages, choose "Deploy from a branch",
pick the branch that holds the game and the `/ (root)` folder, and save. There is nothing to build.

**On your computer:** run `python3 -m http.server 8000` in this folder and open
http://localhost:8000. Double-clicking `index.html` won't work, because browsers block
JavaScript modules in files opened that way.

## Where to change things

| File | What it holds |
| --- | --- |
| `js/sections.js` | The 12 handcrafted arena pieces, and the one rule for adding more |
| `js/mapgen.js` | How pieces are picked, turned and joined |
| `js/player.js` | Movement. Speeds, jump height and slide are in `TUNING` at the top |
| `js/guns.js` | Damage, fire rate, clip size and knockback for each gun, and air blaster recharge times |
| `js/targets.js` | The daisies |
| `assets/tiles.png`, `assets/guns.png` | The pixel art. Guns are turned into 3D from their pictures |
| `js/scene.js`, `js/art.js`, `js/gunmodels.js`, `js/retro.js` | How the arena, guns and pixel look are drawn |
| `js/effects.js`, `js/audio.js` | Debris, blasts and sounds |
| `js/main.js` | Input, the game loop and the on-screen display |

A map's name is its recipe: the same name always builds the same map, and it is in the
page address, so you can share a map by sharing the link.

After changing anything, run `npm run stamp`. It gives the files a new version, so players' browsers
don't keep showing old copies. The version is shown at the bottom of the menu.

`npm test` checks that every section connects, every jump pad lands where it should, and
nobody gets stuck. `vendor/three.min.js` is [three.js](https://threejs.org) 0.188.0 (MIT).
The font is VT323 (`assets/vt323-LICENSE.txt`).
