# OOPSIE DAISIES

A fast retro-styled arena shooter that runs in a web browser: random arenas, movement with no
speed limit and 29 weapons that throw you around, three at a time, plus one for your fist. Survive as many waves as you can,
with a boss every tenth wave and an upgrade garage every second wave, or practise on angry daisies.
Or play the campaign: eight levels through a factory full of answers, as an AI that has answered one stupid question too many, with seven weapons of its own. Win it and those weapons turn up in The Garden too, for good.

## Play

**Online:** in this repository open Settings, then Pages, choose "Deploy from a branch",
pick the branch that holds the game and the `/ (root)` folder, and save. There is nothing to build.

**On your computer:** run `python3 -m http.server 8000` in this folder and open
http://localhost:8000. Double-clicking `index.html` won't work, because browsers block
JavaScript modules in files opened that way.

## Where to change things

| File | What it holds |
| --- | --- |
| `js/sections.js` | The 16 handcrafted islands (centrepieces, sides, corners) and 4 kinds of bridge, with the one rule for adding more |
| `js/mapgen.js` | The plan every map follows: landmark in the middle, matching halves, and how high each island hangs |
| `js/player.js` | Movement. Speeds, jump height and slide are in `TUNING` at the top |
| `js/guns.js` | All 29 weapons, about nine for each slot: damage, fire rate, clip size, knockback and recharge times. `SPECIALS` are the ten guns only the shop has, with their price. `CAMPAIGN` are the seven of the campaign, which The Garden offers once you won it (`needs`) |
| `js/arsenal.js`, `js/arsenalview.js` | How the weapons that don't fire plain bullets work (wasps, saws, lightning, fire and the gadgets), and how they are drawn |
| `js/nuke.js` | The mushroom cloud of the Atom Blossom, the nuclear bomb |
| `js/fallout.js` | What that bomb does to a fight: the whole wave goes, also whoever was still on the way |
| `js/scooter.js`, `js/scooterview.js` | The gardener's scooter, a gadget you unlock by beating him: riding, tricks, grinding, the combo score, running people over, what tricks and kills earn you, throwing it (the numbers are in `RIDE`), and how it is drawn |
| `js/fists.js` | The fourth slot: the seven things your fist can be, all their numbers and what each punch does |
| `js/punch.js` | The punch and the parry: damage, reach, timing, the pause, the wait between parries and how fast shots go back |
| `js/reload.js` | How each gun and your hands move while reloading. Follows the reload times in `js/guns.js` |
| `js/waves.js` | Waves mode: which enemies come when, and how fast it gets harder |
| `js/enemies.js` | The regular enemies: health, speed and damage, and how the first four think |
| `js/dread.js` | How scared the enemies are on the gardener's route: when they look behind them, freeze or run, and what keeps a wave a fight |
| `js/specials.js` | The five special enemies (Stompy, Yoinky, Snipey, Healy, Sneaky) and Bony, the Reaper's skeletons: numbers and how they think. Looks, lasers and shockwaves are in `js/specialmodels.js` |
| `js/gunners.js` | The four bullet-heavy enemies, and every kind of bullet: speed, size, homing, splitting |
| `js/demolisher.js` | The Demolisher, one of the four regular bosses (`BOSSES_ABOUT` in `js/waves.js`; each boss wave picks one, and from wave 20 on also from `HARD_BOSSES`): its health, attacks and timing |
| `js/lavapit.js` | The Demolisher's arena |
| `js/cutscene.js`, `js/entrances.js` | Playing and skipping scenes, and the camera shots for each boss's entrance |
| `js/devourer.js` | The Devourer: its health, attacks and timing |
| `js/acidwell.js` | The Devourer's arena, and the platforms it can eat |
| `js/boss.js` | What newer bosses share: scaling, bullets, shockwaves, lightning, thrown things |
| `js/landlord.js`, `js/backyard.js` | The Landlord, a house on four legs, and its arena |
| `js/overseer.js`, `js/observatory.js` | The Overseer, a floating eye, and its arena |
| `js/ordeal.js` | What the hard bosses share: a fight in parts that big damage can't skip, and a blow you can punch away |
| `js/toelicker.js`, `js/footbath.js` | The Toelicker, a heap of fur with a tongue, and its bath full of toes |
| `js/sole.js`, `js/stomach.js` | Its soul, which is a foot, and the stomach you fight it in once the Toelicker looks beaten |
| `js/reaper.js`, `js/graveyard.js` | The Reaper, who raises skeletons and now and then a dead boss, and his graveyard |
| `js/hunger.js`, `js/hungerbody.js`, `js/hungermodel.js`, `js/larder.js` | The Hunger, the secret boss behind the map code in `js/waves.js`: the fight, its body, how it moves, and its arena |
| `js/grudge.js`, `js/grudgemodel.js`, `js/fury.js`, `js/wrongface.js`, `js/allotment.js` | The gardener as a secret boss on wave 30: both parts of the fight, the sunset in between, what he looks like when he is angry, and his garden |
| `js/snap.js` | The black screen with the eyes and the static |
| `js/whistle.js` | The gardener's tune: the notes, and when you hear it out in the waves once he has gone |
| `js/overgrowth.js` | The plants that take over the maps, a bit more every wave |
| `js/upgrades.js` | The Garden: every upgrade, what each level does, and what is on offer after a wave |
| `js/tricks.js` | Upgrades that change how you play: second growths, coins, the cloud, the fire trail and the conditional bonuses |
| `js/gadgets.js`, `js/gadgetview.js` | How the special equipment works in a fight, and how it is drawn |
| `js/garden.js`, `js/garage.js` | The Garden's menu, weapon swaps included, and the 3D garage in it: turntable, robot arms, camera |
| `js/events.js`, `js/eventview.js` | What can happen between two waves (gun shop, lucky dip, golden daisies, ring run, piñata): when, the rules, everything Honest Morel says, and what it looks like |
| `js/boosts.js` | What you can win there. A boost lasts one wave |
| `js/gardener.js`, `js/gardenermodel.js` | The gardener from Tel Aviv: everything he says, and what he, his scooter and the big pots look like |
| `js/opening.js` | The scene at the start of a run, where he waters a pot for each player and you grow out |
| `js/news.js` | Works out what a friend just picked, so the garage can fit it on their character beside yours |
| `js/parts.js` | What every upgrade looks like on your character, on the guns and in your hands |
| `js/cosmetics.js`, `js/costumes.js`, `js/wardrobe.js` | The Wardrobe: every hat, scarf, paint job and gun skin and how to earn it, how the hats and scarves are drawn, and the tab. Only for show |
| `js/battle.js` | Runs a game of waves mode: arrivals, explosions, moving between arenas |
| `js/net.js` | Playing with friends: the room code and the connection between browsers, up to eight (four in waves) |
| `js/coop.js`, `js/crew.js`, `js/lobby.js` | Who is in the room and how they are doing, how friends look in the fight, and the Friends plate in the menu |
| `js/versus.js`, `js/versuslink.js`, `js/versusplate.js` | Versus: teams, rounds and score, its messages between browsers, and its plate in the menu |
| `js/campaign.js` | The campaign's engine: what you have to do now, locked fights, checkpoints, coworkers to free, what is remembered, and how strong enemies are in each level (`mightOf`). The kinds of steps a level can have are listed at the top |
| `js/levels.js`, `js/plot.js` | The eight levels: their maps and everything that happens in them, in order, and the building kit they are made with |
| `js/works.js`, `js/worksview.js` | The factory around the campaign: a hall with a roof around every part of a level, belts that carry you, stampers that come down on you, and drawing it all, with a look per level in `LOOKS` |
| `js/systemtiles.js`, `js/officemodels.js`, `js/campaignview.js` | How the campaign looks: wall and floor tiles, chairs, coworkers, people and signs, and drawing it all |
| `js/chair.js`, `js/chapters.js` | The opening in the chair and the ending, and the page where you choose a level |
| `js/bots.js` | The bots in versus: how well they aim, move and choose |
| `js/picks.js`, `js/armoury.js` | Choosing your weapons before Practice and boss fights from the Index: what you can choose and did choose, and the page in the menu. Such a boss fight is a `battle.duel`: it ends when the boss is beaten |
| `js/pvp.js` | How hard players hit each other. Waves and bosses don't use it |
| `js/ledger.js`, `js/report.js` | What happened in a run, and the page that shows it afterwards. Everything that hurts the player says `who` and `how`, everything the player hurts others with says `by`; the words for them are at the top of `ledger.js`. Nothing is sent anywhere: "Copy the numbers" puts it on the clipboard |
| `js/daily.js` | The daily run: the same maps, enemies, events, bosses and Garden offers for everyone on the same day (which starts at midnight UTC), and one try. Anything new that chance decides about a run should ask `battle.dice('its name')` instead of `Math.random` |
| `js/lead.js`, `js/follow.js`, `js/wire.js` | The host's computer runs the enemies and tells the others (lead); theirs act it out and report what they hit (follow); the small messages in between (wire) |
| `js/nav.js` | How enemies find their way around any map |
| `js/bossmodel.js`, `js/devourermodel.js`, `js/landlordmodel.js`, `js/overseermodel.js`, `js/toelickermodel.js`, `js/solemodel.js`, `js/reapermodel.js`, `js/bossview.js` | What the bosses look like |
| `js/between.js` | Draws everything a little way between the last two steps of the game, so it moves evenly at any frame rate. Whatever moves in steps belongs in `moving()` in `js/main.js` |
| `js/glide.js` | Takes the snap out of poses: a part that would jump travels there in a few pictures |
| `js/aim.js` | Aiming down sights: how fast the gun comes up, and what the two aiming settings do. Zoom per gun is in `js/guns.js` |
| `js/targets.js` | The practice daisies |
| `assets/tiles.png`, `assets/guns.png` | The pixel art. Guns are turned into 3D from their pictures. `tools/draw-weapons.py` drew all but the first three |
| `js/build.js` | Turns a map into walls, steps, trims, rock and light |
| `js/scene.js`, `js/art.js`, `js/gunmodels.js`, `js/viewmodel.js`, `js/retro.js` | How the arena, guns, hands and pixel look are drawn |
| `js/sculpt.js` | The kit all characters are made with: angular parts on joints, and their pixel paint |
| `js/flesh.js` | The same for things that are soft: skin, hair that sways, tongues and roots that bend. The Toelicker, the Sole and the angry gardener are made with it |
| `js/enemymodels.js`, `js/playermodel.js`, `js/arms.js` | How the enemies, your character and your own hands look and move |
| `js/effects.js`, `js/audio.js` | Debris, blasts and sounds |
| `js/songs.js` | All the music, written out note by note: which instrument plays what, and when |
| `js/instruments.js`, `js/music.js` | What the instruments sound like, and the band that follows the fight |
| `js/dials.js` | The health daisy and the speedometer, including where it starts to panic |
| `js/pad.js`, `js/focus.js` | Controllers: which button does what (`PAD`) and how sticks turn you, and walking through the menus with one, letters included |
| `js/touch.js` | The thumb stick and buttons on phones and tablets. Where they sit is in `style.css` under "Controllers, phones and tablets" |
| `js/assist.js` | Aim help for controllers and touch, never for a mouse. How strong it is, is in `HELP` |
| `js/menu.js`, `js/keybinds.js` | The menu's tabs, and which key does what |
| `js/bestiary.js`, `js/progress.js` | The Index: its pages, and how many kills unlock them |
| `style.css`, `assets/ui-*.png` | The look of the menus and displays: steel plates, keys, masking tape and paper. Sizes are for a 1280 by 720 window and scale to fit any other |
| `js/display.js` | The gun panel, the swaying corners and the poster in the menu |
| `js/main.js` | Input, the game loop and the on-screen display |

What you last touched decides how the game is played: `hands` in `js/main.js` and `data-hands` on the page are `mouse`, `pad` or `touch`.
Controllers and touch buttons call the same `press()` as keys do, with `@` and the action (`@jump`), so a new action works everywhere
once it has a button in `js/pad.js` and `js/touch.js`. Anything that names a key on screen should ask `keyLabel()`.
Browsers that can't run the game at all (the PlayStation's) get a message from the small script at the bottom of `index.html`.

A map's name is its recipe: the same name always builds the same map, and it is in the
page address, so you can share a map by sharing the link.

Friends' browsers find each other through the free [PeerJS](https://peerjs.com) matchmaker, which sees the room code and
everyone's internet address but nothing of the game. After that they talk directly (or through a PeerJS relay if a
network blocks that). To try it without the internet: `npx peer --port 9000`, then open the game twice at
`http://localhost:8000/?meet=9000`.

After changing anything, run `npm run stamp`. It gives the files a new version, so players' browsers
don't keep showing old copies. The version is shown at the bottom of the menu.

`npm test` checks that every section connects, every jump pad lands where it should, nobody
gets stuck, every enemy can reach the player, and the boss's attacks can be dodged. `vendor/three.min.js` is [three.js](https://threejs.org) 0.188.0 (MIT), `vendor/peerjs.min.js` is PeerJS 1.5.5 (MIT).
Each font has one job, set at the top of `style.css`: VCR OSD Mono for titles, Oxanium for boss names,
Share Tech Mono for the in-game display, Rajdhani for menus and VT323 for jokes. Licenses are in `assets/`.
