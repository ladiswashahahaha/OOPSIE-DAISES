# OOPSIE DAISIES

A silly first-person arena shooter that runs in a web browser. This is the first test map:
random arenas, fast movement and three guns, with grumpy daisies to shoot at.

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
| `js/guns.js` | Damage, fire rate, clip size and spread for each gun |
| `js/targets.js` | The daisies |
| `js/scene.js`, `js/effects.js`, `js/audio.js` | Looks and sounds |
| `js/main.js` | Input, the game loop and the on-screen display |

A map's name is its recipe: the same name always builds the same map, and it is in the
page address, so you can share a map by sharing the link.

`npm test` checks that every section connects, every jump pad lands where it should, and
nobody gets stuck. `vendor/three.min.js` is [three.js](https://threejs.org) 0.188.0 (MIT).
