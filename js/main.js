// Ties everything together: input, the game loop, shooting and the on-screen display.
import * as THREE from 'three';
import { generateMap } from './mapgen.js';
import { eatSlab } from './acidwell.js';
import { randomSeedName } from './rng.js';
import { raycast } from './world.js';
import { createPlayer, stepPlayer, pushPlayer, boostPlayer, eyeHeight } from './player.js';
import { createBackdrop, buildArena, drawMinimap, LAVA_LEVEL } from './scene.js';
import { CAMPAIGN, GUNS, START, WEAPONS, weapon } from './guns.js';
import { Armoury } from './armoury.js';
import { Picks } from './picks.js';
import { Arsenal } from './arsenal.js';
import { NukeView } from './nuke.js';
import { ArsenalView } from './arsenalview.js';
import { PIXEL } from './gunmodels.js';
import { BOSS_EVERY, BOSSES_ABOUT, GARDEN_EVERY, STATIC_FROM, growth, waveTrack, SUMMONS, summons } from './waves.js';
import { ViewModel } from './viewmodel.js';
import { PlayerFigure } from './playermodel.js';
import { loadArt } from './art.js';
import { RetroScreen } from './retro.js';
import { Targets, buildDaisy } from './targets.js';
import { Effects } from './effects.js';
import { Battle, BOSSES, SPLASH } from './battle.js';
import { RULES as RULES_EVENTS, onStall, STALL } from './events.js';
import { BOOSTS } from './boosts.js';
import { checkForUpdate } from './update.js';
import { Daily, untilNext } from './daily.js';
import { Coop, REVIVE, COLOURS, TOGETHER } from './coop.js';
import { Versus, TEAMS, RULES } from './versus.js';
import { VersusPlate } from './versusplate.js';
import { Crew, showFist, teamFigure } from './crew.js';
import { Lobby } from './lobby.js';
import { Bestiary, ENTRIES, GOALS } from './bestiary.js';
import { Progress } from './progress.js';
import { Closet } from './cosmetics.js';
import { Wardrobe } from './wardrobe.js';
import { Ledger, shareText } from './ledger.js';
import { Report } from './report.js';
import { Controls, makeTabs } from './menu.js';
import { actionFor } from './keybinds.js';
import { Aim } from './aim.js';
import { Assist, HELP } from './assist.js';
import { Pad, PAD, PAUSE, buttonName, turnSpeed } from './pad.js';
import { Focus, Keypad } from './focus.js';
import { Touch } from './touch.js';
import { Between } from './between.js';
import { Fist, swingPose, PUNCH, PARRY } from './punch.js';
import { Knuckles } from './fists.js';
import { RIDE, Scooter } from './scooter.js';
import { RideView } from './scooterview.js';
import { Dials } from './dials.js';
import { GunPanel, Poster, Sway } from './display.js';
import { Build, catchUp } from './upgrades.js';
import { Gadgets } from './gadgets.js';
import { GadgetView } from './gadgetview.js';
import { Outfit, Bolts, dressHands } from './parts.js';
import { Garden } from './garden.js';
import { Snap } from './snap.js';
import { Whistle, nearness } from './whistle.js';
import { Overgrowth } from './overgrowth.js';
import { Opening } from './opening.js';
import { Tale, Record, START_GUNS, nextOf } from './campaign.js';
import { LEVELS } from './levels.js';
import { CampaignView } from './campaignview.js';
import { Chapters, summary } from './chapters.js';
import { Chair } from './chair.js';
import { play, prepareSounds, wakeAudio, setVolume, setMusic, setMusicVolume } from './audio.js';
import { cueFor, prepareMusic } from './music.js';

checkForUpdate();
document.addEventListener('visibilitychange', () => { if (!document.hidden && !playing && !gardening && !coop.role && !daily.running) checkForUpdate(); }); // a daily run can't be started again
addEventListener('beforeunload', (e) => { if (daily.running && daily.tried) e.preventDefault(); }); // so ask first

const STEP = 1 / 120;
const FALL_DAMAGE = 35; // waves mode: a fall hurts and puts you back, instead of ending the run
const fallCost = () => (mode === 'versus' ? RULES.fall : FALL_DAMAGE);
const LAVA_DAMAGE = 15, LAVA_BOUNCE = 17; // the boss arena's shallow lava burns and throws you back up
const TARGET_COUNT = 16;
const $ = (id) => document.getElementById(id);

// ---------- Settings, remembered between visits ----------
const settings = { sensitivity: 1, fov: 100, volume: 0.5, music: 0.4, pixels: 2.5, hudsee: 1, adsspeed: 1, zoomonly: false, looksens: 1, aimhelp: true, rumble: true, autofire: false };
try { Object.assign(settings, JSON.parse(localStorage.getItem('oopsie-settings-2'))); } catch { /* storage may be blocked */ }
settings.pixels = Math.max(Number($('pixels').min), settings.pixels); // the pixel look can't be switched off
/** Fills the bar up to the daisy and writes the value next to the name. */
function showSlider(slider) {
  const { min, max, step, value, dataset: { unit } } = slider;
  slider.style.setProperty('--at', (value - min) / (max - min));
  const text = unit === '%' ? `${Math.round(value * 100)}%` : `${Number(value).toFixed((step.split('.')[1] ?? '').length)}${unit === 'px' ? ' px' : unit}`;
  slider.parentElement.querySelector('output').textContent = text;
  slider.setAttribute('aria-valuetext', text);
}
for (const name of Object.keys(settings)) {
  const input = $(name), box = input.type === 'checkbox';
  if (box) input.checked = settings[name]; else { input.value = settings[name]; showSlider(input); }
  input.addEventListener('input', () => {
    settings[name] = box ? input.checked : Number(input.value);
    if (!box) showSlider(input);
    applySettings();
    try { localStorage.setItem('oopsie-settings-2', JSON.stringify(settings)); } catch { /* fine */ }
  });
}

// ---------- What you play with ----------
// 'mouse' (and keyboard), 'pad' (a controller) or 'touch'. Whatever you touched last counts, and the display, the
// names of the buttons and the Options follow it. Only a mouse has to be handed over by the browser before you can play.
const XBOX = /Xbox/i.test(navigator.userAgent);
let hands = XBOX ? 'pad' : matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches ? 'touch' : 'mouse';
document.body.dataset.hands = hands;
let tired = 1; // how much coarser the picture is than it could be, on a phone that can't keep up
const pad = new Pad(() => navigator.getGamepads?.() ?? []);

// ---------- Graphics ----------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' });
} catch (error) {
  $('play').firstElementChild.textContent = "Can't start";
  $('notice').textContent = '3D graphics are switched off in this browser. Try Chrome, Edge or Firefox with hardware acceleration on.';
  throw error;
}
renderer.autoClear = false;
renderer.shadowMap.enabled = true;
$('view').addEventListener('webglcontextrestored', () => { backdrop.sun.shadow.needsUpdate = true; }); // phones throw the graphics away when you look at something else
const scene = new THREE.Scene();
const screen = new RetroScreen(renderer);
const camera = new THREE.PerspectiveCamera(95, 1, 0.08, 900);
camera.rotation.order = 'YXZ';
const art = await loadArt().catch((error) => {
  $('play').firstElementChild.textContent = "Can't start";
  $('notice').textContent = "The artwork didn't load. Refresh the page to try again.";
  throw error;
});
const backdrop = createBackdrop(scene, art.tiles);
const effects = new Effects(scene), overgrowth = new Overgrowth(scene);
const targets = new Targets(scene, TARGET_COUNT);
const battle = new Battle(scene, art.tiles, effects, {
  player: () => player,
  hurt: hurtPlayer,
  heal() { health = Math.max(health, build.stats.maxHealth); burning = 0; },
  dice: (what, wave) => daily.dice(what, wave), fixed: () => !!daily.running, reached: (wave) => daily.reach(wave),
  drink(amount) { if (!helpless() && health > 0) health = Math.max(health, Math.min(build.stats.maxHealth, health + amount)); },
  cleared(wave) { waveCleared(wave); if (status === 'down' || status === 'out') getUp(REVIVE.wakeWith, status === 'out'); if (status === 'late') return; if (wave % GARDEN_EVERY === 0) gardenWait = (wave % BOSS_EVERY ? 1.1 : 2.8); }, // time to see the last one fall
  shake(amount) { shake = Math.max(shake, amount); },
  play: (name, at) => play(name, at && at !== player ? Math.min(1, 14 / (6 + Math.hypot(at.x - player.x, at.z - player.z))) : 1),
  announce: (text) => announce(text),
  title: showTitle,
  struck: (target, damage, crit, at, quiet = false, by = 'parry') => hurtTarget(target, damage, crit, at, quiet, by),
  nuked: (left) => ledger.dealt('nuke', left, true),
  fade(on) { $('fade').classList.remove('slow'); $('fade').classList.toggle('on', on); },
  defeated,
  enter(next) { enterMap(next); placePlayer(); burning = 0; battle.arrive(next); },
  // The gardener, when you won't leave him alone.
  temper(level) { if (garden.inside && garden.mood() !== 'gone') garden.gardener.mind(level); },
  whistle() { whistle.start(nearness(battle.wave)); },
  twist: () => snap.twist(),
  snapped(yours) { if (status === 'late') return; garden.held = true; garden.gardener.hush(); snap.start(yours); },
  // The rest is for the nightmare (see nightmare.js).
  blackout(on) { $('fade').classList.add('slow'); $('fade').classList.toggle('blackout', on); },
  white(on) { $('white').classList.toggle('on', on); },
  eyes: () => ({ x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: camera.rotation.y, pitch: camera.rotation.x }),
  rise() { if (status !== 'down' && status !== 'out') return; if (player.y < fallLimit) backToFooting(); status = 'up'; health = Math.max(1, build.stats.maxHealth * REVIVE.wakeWith); revive = 0; },
  // And this is for scenes (see cutscene.js).
  free: () => !helpless() && !gardening,
  stand({ x, y, z, yaw: turn, pitch: tilt = 0 }) {
    scooter.drop();
    Object.assign(player, { x, y, z, vx: 0, vy: 0, vz: 0, grounded: true, sliding: false, support: null, flight: null }); Object.assign(previous, { x, y, z });
    yaw = turn; pitch = tilt; burning = 0; arsenal.hook = arsenal.dash = null;
  },
  ready() { health = build.stats.maxHealth; burning = 0; loadGuns(); },
  wake(left) { health = left; burning = 0; sinceHurt = 0; loadGuns(); },
  reward: takeScarf,
  // And this is for what happens between waves (see events.js).
  sheet: art.guns,
  boost(id) { build.boost(id); applyBuild(); },
  forget(id) { if (build.forget(id)) applyBuild(); },
  bitten(amount, at) { hurtPlayer(amount, at, { shove: 16, raw: true }); },
  deal: takeSpecial,
  rematchOver(won) { if (coop.running) coop.finish(won); else fightEnd(won); },
});

// Your gun is drawn on top in its own little scene, so it never pokes into walls.
const handScene = new THREE.Scene();
const handCamera = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
const handSun = new THREE.DirectionalLight('#fff3d6', 2.2);
handSun.position.set(1, 2, 1.5);
handScene.add(new THREE.HemisphereLight('#e6e0ff', '#ff8a60', 2.4), handSun);
const viewModel = new ViewModel(handScene, art.guns, play);
const { hand } = viewModel;
const muzzleFlash = new THREE.Mesh(new THREE.IcosahedronGeometry(0.055, 0), new THREE.MeshBasicMaterial({ color: '#fff3a0' }));
hand.add(muzzleFlash);

// Your character: seen lying there when you're knocked out, and on show in the menu.
const figure = new PlayerFigure(art.guns);
figure.root.visible = false;
scene.add(figure.root);
const portrait = { scene: new THREE.Scene(), figure: new PlayerFigure(art.guns), stand: new THREE.PerspectiveCamera(30, 1, 0.1, 20), fallen: new THREE.PerspectiveCamera(36, 1, 0.1, 20), dark: new THREE.Color('#2a0b12'), body: createPlayer({ x: 0, y: 0, z: 0 }) };
{
  const light = new THREE.DirectionalLight('#ffe2c4', 3.6);
  light.position.set(-2, 3, 3);
  portrait.scene.add(new THREE.HemisphereLight('#c9bcff', '#ff5a30', 2.4), light, portrait.figure.root);
  portrait.stand.position.set(0, 1.5, 4.1); // in the menu: from the knees up, standing in the arena
  portrait.stand.lookAt(0, 1.32, 0);
  portrait.fallen.position.set(0.4, 1.6, 3);
}

// ---------- The Garden: upgrades between waves ----------
let build = new Build(), guns = build.stats.guns; // guns: the weapon in each slot, with this run's mods on
let gardening = false, gardenWait = 0;
const gadgets = new Gadgets({
  foes: () => foes, solids: () => map.solids, player: () => player, yaw: () => yaw,
  eye() { lookAlong(); return from; }, aim: () => aim,
  strike(target, damage, at, quiet = false, by) { if (target.alive !== false) hurtTarget(target, damage, false, { x: at.x, y: at.y, z: at.z }, quiet, by); },
  sound: (name, at) => battle.game.play(name, at),
  burst: (at, colours, count, speed) => effects.burst(at, colours, count, speed),
  boom(at, radius, look) { ring(at, radius, look); shake = Math.max(shake, 0.2); },
  beam(a, b) { effects.tracer(new THREE.Vector3(a.x, a.y, a.z), new THREE.Vector3(b.x, b.y, b.z)); coop.link?.tell('streak', [a, b]); },
  afflict(e, what, n) { if (foes.afflict) { foes.afflict(e, what, n); return true; } if (!battle.link?.guest) return false; battle.link.afflict(e, what, n); return true; },
  heal(amount) { if (!helpless() && health > 0) health = Math.max(health, Math.min(fullest(), health + amount)); },
  health: () => ({ now: health, max: build.stats.maxHealth }),
  charge(n) { const g = guns[2]; ammo[2] = Math.min(g.clip, ammo[2] + (g.nuke ? n * 0.02 : n)); }, // a nuclear bomb still has to be earned
  load(slot, n) { const g = guns[slot]; if (g.air || ammo[slot] >= g.clip) return; ammo[slot] = Math.min(g.clip, ammo[slot] + n); play('ready'); },
});
/** As healthy as you can get: a Second Stomach has room for more. */
const fullest = () => build.stats.maxHealth + (build.stats.traits.over ?? 0);
const gadgetView = new GadgetView(scene);
/** Rings where something of yours went off, on your friends' screens too. */
function ring(at, radius, look) { gadgetView.boom(at, radius, look); coop.link?.tell('gear', [at, radius, look]); }
// The weapons that do more than fire bullets.
const arsenal = new Arsenal({
  foes: () => foes, solids: () => map.solids, player: () => player, floor: () => fallLimit - 6, gadgets, guest: () => !!battle.link?.guest,
  strike(target, damage, at, crit, quiet, by) { if (target.alive !== false) hurtTarget(target, damage, crit, { x: at.x, y: at.y, z: at.z }, quiet, by); },
  nudge: (e, x, y, z) => nudge(e, x, y, z),
  shove(e, dir, force) { if (foes.shove) foes.shove(e, dir, force); else boostPlayer(e.body, dir, force); },
  sound: (name, at) => battle.game.play(name, at),
  burst: (at, colours, count, speed, bits) => effects.burst(at, colours, count, speed, bits),
  boom(at, radius, look) { gadgetView.boom(at, radius, look); shake = Math.max(shake, 0.3); },
  warp: (e, at) => foes.warp?.(e, at), health: () => health,
  place(at, was = 0) { // you are suddenly somewhere else
    Object.assign(player, { x: at.x, y: at.y, z: at.z, grounded: false, support: null, flight: null }); Object.assign(previous, { x: at.x, y: at.y, z: at.z });
    stepSmooth = 0;
    if (was) { player.vx = player.vy = player.vz = 0; health = Math.max(health, Math.min(was, build.stats.maxHealth)); burning = 0; }
  },
  caught(g) { // a banana is back
    if (guns[g.slot].id !== g.id) return;
    ammo[g.slot] = Math.min(guns[g.slot].clip, ammo[g.slot] + 1); play('catch');
    if (gun === g.slot) reloadTime = 0;
  },
  streak: (a, b, colour) => effects.tracer(new THREE.Vector3(a.x, a.y, a.z), new THREE.Vector3(b.x, b.y, b.z), colour),
  look: () => { const c = Math.cos(pitch); return { from: { x: player.x, y: player.y + eyeHeight(player), z: player.z }, dir: { x: -Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c } }; },
  nuke(at, left) { goNuclear(at, left); if (!left) { nuked = time; earned(closet.add('nukes')); } }, scorch(at) { if (foes !== battle) return false; battle.scorch(at); return true; },
  landed(g, at, hit) { if (g.pop && ++podCount % g.pop.every === 0) popPod(new THREE.Vector3(at.x, at.y, at.z), g.pop, hit, g.id); },
});
const arsenalView = new ArsenalView(scene), nukeView = new NukeView(scene), loaded = []; // loaded: the weapons that were last filled up
const wardrobe = [new Outfit(figure), new Outfit(portrait.figure), new Bolts(viewModel.guns)], dressArms = dressHands(viewModel.arms);
/** Too far. Everything stops, he looks at you, and then he isn't there any more. */
const whistle = new Whistle((pitch, long, loud) => play(`whistle${growth(battle.wave) > 0.35 ? 'Far' : ''}${long ? 'Long' : ''}`, loud, pitch));
const snap = new Snap($, { play: (name) => play(name), done() { garden.settle(); garden.held = false; } });
const garden = new Garden({ mood: () => (battle.grudge ? 'gone' : battle.made ? 'sorry' : battle.touchy ? 'touchy' : 'fine'), poked: () => battle.poke(), broken: () => battle.grudge && battle.wave >= STATIC_FROM,
   tiles: art.tiles, sheet: art.guns, play, draw: drawPicture, leave: () => takeOver(), has: owns, picked: () => coop.dress(), company: () => ({ style: closet.style, own: ownColour(), you: coop.running ? coop.you.id : 0, mates: coop.running ? crew.inGarden(coop.members, garden.been) : [] }), $ });
const opening = new Opening(art.tiles, art.guns, play, (on) => battle.game.fade(on));
/** Puts everything in `build` to work. Call it whenever the build changes. */
function applyBuild() {
  guns = build.stats.guns;
  gadgets.equip(build.stats);
  viewModel.equip(build.loadout);
  arsenalView.prepare([...guns, ...(build.stats.fist.gulp ? [{ shot: 'gulp' }] : [])]); if (guns[2].nuke) nukeView.prepare();
  for (const w of wardrobe) w.set(build.levels, build.loadout);
  showKeys();
  dressArms(build.level('arms'));
  battle.echoes = build.stats.echoes;
  shapeBody();
  if (player) picks.meet(build.loadout);
}
function shapeBody() { if (player) { const { tuning, airJumps, wallJumps, traits } = build.stats; Object.assign(player, { tuning, airJumps, wallJumps, glides: !!traits.glide, dives: !!traits.dive }); } }
/** Fresh magazines all round. */
function loadGuns() {
  clearArsenal();
  guns.forEach((g, i) => { ammo[i] = !g.nuke ? g.clip : loaded[i] === g.id ? Math.min(g.clip, ammo[i]) : 0; loaded[i] = g.id; }); // a nuclear bomb has to earn it
  reloadTime = 0; spun = drawn = 0;
}
/** Everything that was flying about is gone. A bomb that never went off goes back in the gun. */
function clearArsenal() { if (arsenal.armed) ammo[2] = Math.min(guns[2].clip, ammo[2] + 1); arsenal.reset(); nukeView.clear(); }
/** Morel's price is max health, for the rest of the run. Returns whether you could pay. */
function takeSpecial(id, price) {
  if (build.stats.maxHealth - price < RULES_EVENTS.leastHealth) return false;
  build.pay(price); build.swap(id); applyBuild();
  health = Math.min(health, build.stats.maxHealth);
  const { slot } = weapon[id];
  if (slot === 3) { play('confirm'); coop.dress(); return true; }
  ammo[slot] = guns[slot].clip; loaded[slot] = id;
  if (gun === slot) { reloadTime = 0; swapTime = 0.06; } else swapGun(slot);
  play('confirm'); coop.dress();
  if (!price) toast('Yours: ', guns[slot].name, '.'); // Morel says it himself
  return true;
}
/** What you get for beating The Oopsie, for the rest of the run. The Garden never has it. */
function takeScarf() {
  if (!build.take('scarf')) return;
  applyBuild();
  play('page');
  toast('You kept its scarf: ', 'Torn Scarf', '. Parried shots come back as three.');
}

// ---------- Playing with friends ----------
// How you are doing: 'up', 'down' (a friend can get you up), 'out' until the next wave, in the 'garden', or 'late',
// when the host has started but you haven't clicked yet. Alone it is always 'up'.
let status = 'up', bleed = 0, revive = 0;
/** A scene is playing, and you just watch. */
const holding = () => battle.dream.holds || battle.scene.holds;
/** The host has started and the opening scene is playing, but this browser hasn't given us the mouse yet. */
const peeking = () => status === 'late' && !!battle.scene.room;
/** Knocked out, or anywhere else you can't do a thing. */
const helpless = () => outTime > 0 || status !== 'up';
const coop = new Coop({
  version: document.querySelector('meta[name="version"]').content, battle, fights: BOSSES, gadgets,
  versus: null, // set below
  body: () => player, footing: () => battle.footing, status: () => status, state: report,
  look: () => ({ levels: build.levels, loadout: build.loadout, style: closet.style }),
  start(m) { armoury.close(); if (m.versus) startVersus(m.versus); else startWaves(m.wave, false, m); },
  arms: () => planned(),
  matchOver,
  over(wave, kills, won) { if (typeof won === 'boolean') { fightEnd(won); return; } const run = shutBooks('died', { wave, team: kills }), silent = stared(); leaveRun(`You reached wave ${wave}`, `${kills} ${kills === 1 ? 'enemy' : 'enemies'} destroyed together. ${coop.role === 'host' ? 'Press Start for another go.' : 'The host can start another go.'}`); if (!silent) showReport(run); },
  left(text, ran) { if (ran) leaveRun(mode === 'versus' ? 'The match is over' : 'The run is over', text); },
  changed() { lobby?.fill(); versusPlate?.fill(); whoIsReady(); showMenuButtons(); applyStyle(); },
  dressed: (m) => crew.dress(m),
  gone(m) { if (!versus.on) crew.remove(m); if (coop.running) toast('', m.name, ' left.'); },
});
const crew = new Crew(scene, { sheet: art.guns, effects, battle, gadgets, player: () => player, solids: () => map.solids, floor: () => fallLimit - 6, guest: () => !!battle.link?.guest, ring: (...a) => gadgetView.boom(...a), nuke: goNuclear,
  versus: () => versus.on, foes: (friendly) => (versus.on ? (friendly ? versus.friendly : versus.hostile) : battle),
  look: (id) => { const f = versus.on && versus.players.get(id); return f ? { own: TEAMS[f.team].colour, petal: TEAMS[f.team].petal } : { own: COLOURS[id] ?? COLOURS[0] }; },
  hostile: (id) => (versus.on ? versus.isRival(id) : null) }, $);
/** Versus mode. The match itself is in versus.js. */
const versus = coop.game.versus = new Versus({
  you: () => coop.you, people: () => (coop.running ? coop.everyone : [coop.you]), member: (id) => coop.members.get(id),
  newSeed: randomSeedName,
  enter(seed) { if (map.seed !== seed) enterMap(generateMap(String(seed))); versus.floor = fallLimit; return map; },
  teamed() { crew.keep(versus.others); applyStyle(); for (const m of versus.others.values()) { crew.of(m); crew.dress(m); } },
  dressed: (m) => crew.dress(m),
  spawn() { // a new round: everything as good as new, except what you have grown
    if (gardening) hurryUp();
    if (status !== 'late') status = 'up';
    gadgets.reset(); applyBuild(); spawn(); loadGuns();
  },
  sitOut() { if (status !== 'late') status = 'out'; },
  garden: (played) => { if (status === 'late') { versus.youAreBack(); return; } openGarden(`${played} rounds played`); },
  finish(score) { if (coop.running) coop.finishMatch(score); else matchOver(score); },
  suffer(what, args, by) {
    if (what === 'warp') { const [x, y, z] = args; Object.assign(player, { x, y, z, grounded: false, support: null, flight: null }); Object.assign(previous, { x, y, z }); arsenal.hook = arsenal.dash = null; play('swap'); }
    else if (what === 'shove') boostPlayer(player, args[0], args[1]); else if (what === 'push') pushPlayer(player, ...args); else hurtPlayer(args[0], by?.body ?? player);
  },
  fell(f, killer) {
    if (f !== versus.you) { effects.burst({ x: f.body.x, y: f.body.y + 1, z: f.body.z }, [...GORE, TEAMS[f.team].petal, TEAMS[f.team].petal], 46, 10, 1.8); battle.game.play('pop', f.body); }
    if (killer !== versus.you || f === versus.you) return;
    gadgets.killed(f.body); play('pop'); earned(closet.add('duels'));
    $('hitmark').animate([{ opacity: 1, transform: 'scale(1.7)' }, { opacity: 0, transform: 'scale(.8)' }], 320);
  },
  show(by, name, args) { battle.by = by; try { battle.acts[name](...args); } finally { battle.by = 0; } },
  full: () => build.stats.maxHealth,
  scored(wins, streak) { earned(closet.add('rounds')); if (wins % RULES.set === 0) earned(closet.add('wins')); if (streak % RULES.set === 0) earned(closet.add('flawless')); },
  title: showTitle, announce: (text) => announce(text), sound: (name) => play(name),
});
const lobby = new Lobby(coop, {
  $, storage: (() => { try { return localStorage; } catch { return null; } })(),
  start: () => launch(begin.waves),
  leave() { const ran = coop.running; coop.close(); if (ran) leaveRun('You left the room', 'Your friends will miss you.'); lobby.fill(); },
});
const versusPlate = new VersusPlate(coop, lobby, { $, storage: (() => { try { return localStorage; } catch { return null; } })(), start: () => launch(begin.versus) });
addEventListener('pagehide', () => { shutBooks('quit'); coop.close(); });
// What friends do, on your screen.
Object.assign(battle.acts, {
  fired: (slot, from, dir, ends) => crew.fired(battle.by, slot, from, dir, ends),
  gear: (at, radius, look) => gadgetView.boom(at, radius, look),
  streak: (a, b) => effects.tracer(new THREE.Vector3(a.x, a.y, a.z), new THREE.Vector3(b.x, b.y, b.z)),
});
/** The others won't wait any longer: out of The Garden, with what you have. */
function hurryUp() { garden.quit(); applyBuild(); gardening = false; coop.dress(); setPlaying(false); }
/** What the others need to know about you, many times a second. */
function report() {
  const r = (n) => Math.round(n * 100) / 100, p = player, h = arsenal.hook;
  return { x: r(p.x), y: r(p.y), z: r(p.z), vx: r(p.vx), vy: r(p.vy), vz: r(p.vz), yaw: r(yaw), pitch: r(pitch), f: (p.grounded ? 1 : 0) + (p.sliding ? 2 : 0) + (p.height < 1.5 ? 4 : 0), g: gun, h: Math.ceil(health), m: build.stats.maxHealth, r: r(revive), b: r(bleed), o: gardening && garden.ready ? 1 : 0, c: battle.scene.room ? 1 : 0, s: status, e: scooter.on ? [...scooter.pose, scooter.wild].map(r) : null, k: h && status === 'up' ? [r(h.at.x), r(h.at.y), r(h.at.z)] : null };
}
/** Tells friends you fired. ends: where the bullets went. */
function shareShot(ends = []) { coop.link?.tell('fired', [gun, from, aim, ends]); }
function goDown(text) {
  if (status === 'down') return;
  ledger.down();
  status = 'down'; bleed = REVIVE.bleed; revive = 0; health = 0; burning = 0; oopsies++;
  arsenal.hook = arsenal.dash = null; arsenal.trail = []; reloadTime = 0; scooter.drop();
  if (player.y < fallLimit) backToFooting();
  play('oopsie'); announce(text);
}
/** The last safe spot you stood on. */
function backToFooting() { Object.assign(player, { ...battle.footing, vx: 0, vy: 0, vz: 0, grounded: false, support: null }); Object.assign(previous, battle.footing); }
/** share: how much of your health you get. moved: start somewhere else on the map. */
function getUp(share, moved = false) {
  status = 'up'; health = Math.max(1, build.stats.maxHealth * share); burning = 0; sinceHurt = 0; revive = 0;
  if (moved) placePlayer();
  gadgets.grace = REVIVE.grace;
  if (!battle.scene.holds) play('springBack');
}
/** While you can't do a thing. The world goes on without you. */
function lie(dt) {
  Object.assign(previous, { x: player.x, y: player.y, z: player.z });
  firePressed = false;
  if (status !== 'down') return;
  stepPlayer(player, { forward: 0, right: 0, jump: false, slide: false, yaw }, dt, map);
  player.events.length = 0;
  if (player.y < fallLimit) backToFooting();
  const helped = [...coop.members.values()].some((m) => m.up && Math.hypot(m.body.x - player.x, m.body.y - player.y, m.body.z - player.z) < REVIVE.reach);
  if (helped) revive += dt / REVIVE.time; else { revive = Math.max(0, revive - dt); bleed -= dt; }
  if (revive >= 1) { getUp(REVIVE.health / build.stats.maxHealth); announce('BACK UP!'); } else if (bleed <= 0) { status = 'out'; revive = 0; }
}
/** Keeps the fight going for everyone while the host looks at another tab: browsers stop drawing then, but a worker's clock ticks on. */
const ticker = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 33)'], { type: 'text/javascript' })));
ticker.onmessage = () => { if (document.hidden && coop.running) tick(performance.now()); };

/** loadout: the weapons you start with, if you got to choose. */
function newBuild(loadout = START) { build = new Build(); for (const id of loadout) build.swap(id); gardenWait = 0; gadgets.reset(); arsenal.reset(); gadgetView.clear(); applyBuild(); }
function openGarden(wave) {
  stepOff();
  gardening = true;
  if (coop.running) status = 'garden';
  earned(closet.add('gardens'));
  setPlaying(false);
  document.exitPointerLock?.();
  garden.open(build, wave, daily.running ? { random: daily.dice('garden', wave), has: () => false } : {}); // what only some have unlocked wouldn't be fair
}
function closeGarden() {
  garden.close(() => {
    applyBuild();
    health = build.stats.maxHealth; burning = 0;
    loadGuns();
    battle.timer = Math.max(battle.timer, 2.5);
    gardening = false;
    if (coop.running) { status = 'up'; gadgets.grace = REVIVE.grace; coop.dress(); }
    if (versus.on) { placePlayer(); versus.youAreBack(); }
    // If the mouse was let go of while the shutter moved, the menu is there to resume from.
    setPlaying(document.pointerLockElement === document.body || !garden.needsMouse || (hands !== 'mouse' && !document.hidden));
    garden.needsMouse = true;
  });
}

// ---------- The Index: what you've beaten ----------
let storage = null;
try { storage = localStorage; } catch { /* storage may be blocked */ }
const daily = new Daily(storage, location.origin + location.pathname);
const progress = new Progress(GOALS, storage), record = new Record(storage);
/** What you unlocked for good: something in the Index, or the guns of the campaign once you won it. */
function owns(kind) { return kind === 'campaign' ? record.done : progress.unlocked(kind); }
const ledger = new Ledger(storage, (kind) => BOSSES[kind]?.name);
const bestiary = new Bestiary(art.tiles, progress, drawPicture, (kind) => {
  if (coop.members.size >= TOGETHER) { $('notice').textContent = 'That takes four at most. Versus has room for all of you.'; return; }
  if (coop.role === 'guest') { $('notice').textContent = 'Only the host can start a fight. Ask nicely.'; return; }
  prepare(kind);
}, $);
// ---------- Choosing your weapons, for Practice and for a boss fight from the Index ----------
const picks = new Picks(storage, (kind) => owns(kind));
const armoury = new Armoury(picks, { sheet: art.guns, play, $,
  closed() { if (coop.role === 'host' && coop.plan) coop.plans(null); else if (coop.plan) coop.set(false); } });
/** kind: the boss you are about to fight, or nothing for Practice. */
function prepare(kind) {
  if (!kind) { armoury.show({ title: 'Practice', go: 'Start practice', start: () => launch(begin.practice) }); return; }
  if (coop.role === 'host') coop.plans(kind);
  armoury.show({ title: ENTRIES.find((e) => e.kind === kind).name, boss: true, go: 'Fight!', start: () => launch(kind === 'oopsie' ? begin.oopsie : () => begin.boss(kind)) });
  whoIsReady();
}
/** The host is getting a boss fight ready, or changed their mind. */
function planned() {
  const entry = ENTRIES.find((e) => e.kind === coop.plan);
  if (!entry) { armoury.close(); return; }
  if (playing) { toast('The host picks a boss fight. ', hands === 'touch' ? 'Pause' : `Press ${hands === 'pad' ? buttonName(PAUSE, pad.brand) : 'Esc'}`, ' to choose your weapons.'); return; }
  let ready = false;
  armoury.show({ title: entry.name, boss: true, go: "I'm ready", note: 'The host starts the fight.',
    start() { ready = !ready; coop.set(ready); armoury.note(ready ? 'Ready!' : "I'm ready", ready ? 'Waiting for the host. You can still change your mind.' : 'The host starts the fight.'); } });
}
function whoIsReady() {
  if (coop.role !== 'host' || !coop.plan || !armoury.open) return;
  const slow = [...coop.members.values()].filter((m) => !m.set).map((m) => m.name);
  armoury.note('Fight!', !coop.members.size ? '' : slow.length ? `Still choosing: ${slow.join(', ')}` : 'Everyone is ready.');
}
// ---------- The campaign ----------
// campaign.js runs the levels, levels.js has them, campaignview.js shows them. This is what they need from the game.
let bitten = 0;                       // flee: what the dark has cost you since the last time you felt it
let clank = 1;                        // seconds until the next noise from somewhere in the factory
const stash = new Map();              // the campaign guns on your back, with their rounds
const tale = new Tale(battle, {
  player: () => player, facing: () => yaw,
  enter(next) { taleView.furnish(next); enterMap(next); placePlayer(); burning = 0; battle.arrive(next); },
  stand(at) { battle.game.stand({ yaw, ...at }); outTime = 0; fist.reset(); knuckles.reset(); freeze = 0; bitten = 0; },
  play: (name, at) => battle.game.play(name, at), title: showTitle, announce: (text) => announce(text),
  give(id) {
    if (tale.guns.length === 1) handy = weapon[id].slot; // your first
    wield(id); play('confirm'); earnGun(id);
  },
  fresh() { stash.clear(); suit(); health = build.stats.maxHealth; burning = 0; sinceHurt = 10; loadGuns(); keys.delete('@fire'); firing = firePressed = false; },
  saved() { toast('', 'Saved', ''); }, heal() { healed(build.stats.maxHealth); }, burst: (at, colours, n) => effects.burst(at, colours, n, 8), shake(n) { shake = Math.max(shake, n); },
  hurt(amount) { if ((bitten += amount) >= 9) { hurtPlayer(bitten, player, { raw: true }); bitten = 0; } },
  squash(amount, at) { hurtPlayer(amount, at, { shove: 14, who: 'stamper', how: 'stamped' }); },
  over: taleOver,
}, LEVELS);
const taleView = new CampaignView(scene, art.tiles, art.guns), chair = new Chair(art.tiles, art.guns, play, (on) => battle.game.fade(on), () => tale.guns);
const chapters = new Chapters(record, { play, $, go: (n) => launch(() => startTale(n)), ending: () => launch(startEnding) });
/** Only fists: nothing in your hands yet. */
const bare = () => !!battle.tale && tale.unarmed;
/** What you carry in the campaign: every gun you found, sorted the way the keys go through them. */
const carriedAll = () => CAMPAIGN.filter((g) => tale.guns.includes(g.id)).sort((a, b) => a.slot - b.slot);
/** Takes one of your campaign guns in its slot, just as you put it away. */
function takeUp(id) {
  const { slot } = weapon[id], old = build.loadout[slot];
  if (old === id) return;
  stash.set(old, { ammo: ammo[slot], wait: fireWait[slot], at: time });
  build.swap(id); applyBuild();
  const g = guns[slot], was = stash.get(id), gone = was ? time - was.at : 0;
  ammo[slot] = was ? Math.min(g.clip, was.ammo + (g.passive ? gone / g.passive : 0)) : g.clip; loaded[slot] = id;
  fireWait[slot] = was ? was.wait - gone : 0;
  if (gun === slot) { reloadTime = 0; spun = drawn = 0; swapTime = 0.06; play('reload'); }
}
function wield(id) { takeUp(id); swapGun(weapon[id].slot); showKeys(); }
/** Sees to it that you hold nothing you don't own, for instance after going back to a checkpoint. */
function suit() {
  for (const slot of [0, 1]) {
    const own = tale.guns.filter((id) => weapon[id].slot === slot), now = build.loadout[slot];
    if (!own.includes(now)) build.swap(own.at(-1) ?? START_GUNS[slot]);
  }
  const has = (slot) => tale.guns.some((id) => weapon[id].slot === slot);
  if (gun > 1 || !has(gun)) gun = has(0) ? 0 : 1;
  if (!tale.guns.length) gun = 0;
  reloadTime = 0; applyBuild();
}
/** The gun keys in the campaign: the same key again takes the next gun of that kind. */
function reachFor(action) {
  const { guns: own } = tale, slot = { gun1: 0, gun2: 1 }[action];
  if (action === 'gun3' || action === 'gadget') { palmBlast(); return; }
  if (!own.length) return;
  if (slot !== undefined) {
    const there = own.includes(build.loadout[slot]) ? build.loadout[slot] : nextOf(own, null, slot);
    if (there) wield(gun === slot ? nextOf(own, there, slot) : there);
  } else if (action === 'othergun') { if (own.some((id) => weapon[id].slot === 1 - gun)) swapGun(1 - gun); } else {
    const all = carriedAll().map((g) => g.id), at = all.indexOf(build.loadout[gun]);
    wield(all[(at + (action === 'nextgun' ? 1 : all.length - 1)) % all.length]);
  }
}
let palm = Infinity; // seconds since you fired the air blaster in your left hand
function palmBlast() {
  const g = guns[2];
  if (helpless() || holding() || !g.air || fireWait[2] > 0) return;
  if (ammo[2] < 1) { play('empty'); fireWait[2] = 0.15; return; }
  lineUp(); ammo[2]--; fireWait[2] = g.delay; palm = 0;
  play(g.sound);
  blastAir(g.air, from.clone().addScaledVector(aim, 0.6).addScaledVector(up, -0.25).addScaledVector(right, -0.25));
  boostPlayer(player, { x: -aim.x, y: -aim.y, z: -aim.z }, g.push);
  shake = Math.max(shake, 0.15);
}
/** You found a gun: say what it is, and how to get at it. */
function earnGun(id) {
  const { name, text, slot } = weapon[id], many = tale.guns.filter((o) => weapon[o].slot === slot).length > 1, key = keyLabel(`gun${slot + 1}`);
  showTitle(name.toUpperCase(), key && tale.guns.length > 1 ? `${key}${many ? ', and again to switch' : ''}` : 'Yours now');
  toast('', name, `. ${text}`);
}
/** What a beat has to explain, with the keys you play with. */
const HINTS = {
  air: () => `${keyLabel('gun3')}: air blaster. It throws you the other way, three times in a row`,
  parry: () => `${keyLabel('punch')} just before a bullet hits you sends it back and heals you`,
  rocket: () => 'Aim down, jump and fire. Your own grenades never hurt you',
};
/** The hall of chairs plays first, once per start of level 1. */
function startTale(n) {
  shutBooks('quit'); recap.close(); daily.stop(); chapters.close();
  if (gardening) { garden.quit(); gardening = false; }
  targets.reset({ spots: [] });
  battle.stop(); versus.stop(); crew.clear();
  mode = 'waves'; foes = battle; started = true; oopsies = 0; status = 'up'; revive = bleed = 0;
  stash.clear(); loaded.fill(null); newBuild(START_GUNS);
  spawn();
  battle.startTale(tale, n);
  showMenuButtons();
  if (n === 1) for (const a of $('title').getAnimations()) a.cancel(); // first the chair
  if (n === 1) battle.scene.play(chair.script(() => showTitle(`1. ${LEVELS[0].name.toUpperCase()}`, LEVELS[0].line)));
}
/** You did it. What happens to everybody afterwards. */
function startEnding() {
  if (!battle.tale) startTale(LEVELS.length);
  for (const a of $('title').getAnimations()) a.cancel();
  battle.scene.play(chair.ending(() => taleDone()));
}
let lastTale = null;
function taleOver(run) {
  const before = record.done;
  record.finish(run.n, run, LEVELS.length); lastTale = run; run.won = !before && record.done;
  if (run.n === LEVELS.length) { startEnding(); return; }
  taleDone();
}
function taleDone() {
  const run = lastTale, last = !run || run.n === LEVELS.length;
  leaveRun(last ? 'THE END' : `${LEVELS[run.n - 1].name}: done`, `${run ? summary(run, record) : 'Humanity is still answering.'}${last ? ` ${run?.won ? 'UNLOCKED FOR GOOD: all' : 'All'} ${CAMPAIGN.length} of your guns now turn up in The Garden, between waves.` : ''}`,
    [...(last ? [] : [['Next level', () => launch(() => startTale(run.n + 1))]]), ...(run ? [['Again', () => launch(() => startTale(run.n))]] : []), ['Levels', () => chapters.show()]]);
  lastTale = null;
}
$('campaign').addEventListener('click', () => { if (sure()) chapters.show(); });

/** yours: false when a friend got it. at: where it stood. */
function defeated(kind, yours = true, at, id) {
  if (mode === 'waves' && yours) { gadgets.killed(at); ledger.killed(); if (battle.link?.guest && at) ledger.dealt(time - nuked < 3 ? 'nuke' : aimed.get(id), 0, true); } // the host decides whose it was
  if (BOSSES[kind]) ledger.beaten(battle.map?.boss ?? kind);
  if (progress.add(kind)) {
    toast('New in the Index: ', ENTRIES.find((e) => e.kind === kind).name);
    for (const w of WEAPONS) if (w.needs === kind) toast('Unlocked for good: ', w.name, '. Look for it in The Garden.');
  }
  earned(closet.news());
}
// The gardener's scooter. See scooter.js.
const scooter = new Scooter({
  player: () => player, foes: () => foes, solids: () => map.solids,
  strike(target, damage, at) { if (target.alive !== false) hurtTarget(target, damage, false, at, false, 'scooter'); },
  shove(e, dir, force) { if (foes.shove) foes.shove(e, dir, force); else boostPlayer(e.body, dir, force); },
  touch: (e) => arsenal.touch(e, guns[2]), grace(seconds) { gadgets.grace = Math.max(gadgets.grace, seconds); },
  sound: (name, loud, pitch) => play(name, loud, pitch), burst: (...a) => effects.burst(...a), shout,
  landed(name) { shake = Math.max(shake, 0.12 + scooter.wild * 0.35); if (/KILL|RUN|PLANT|DELIVERY|PARKING/.test(name)) shake = Math.max(shake, 0.5); hinted = true; },
  reload(share) {
    for (const i of [0, 1]) if (ammo[i] < guns[i].clip) ammo[i] = Math.min(guns[i].clip, ammo[i] + Math.max(1, Math.round(guns[i].clip * share)));
    if (reloadTime > 0 && ammo[gun] >= guns[gun].clip) { reloadTime = 0; play('ready'); }
    rideGain = { text: 'Guns reloaded', left: 0.9 };
  },
  heal(amount) { if (helpless() || health <= 0 || health >= fullest()) return; health = Math.min(fullest(), health + amount); rideGain = { text: `+${amount} health`, left: 0.9 }; },
  toss(damage, blast) {
    lineUp();
    arsenal.launch({ slot: 3, id: 'scooter', shot: 'scoot', damage, blast, shove: RIDE.toss.shove }, from, aim, 1);
    play('scootHorn'); shareFist(['scoot', blast]);
  },
  off(crashed) { shapeBody(); if (crashed) shake = 1.2; },
}, storage), rideView = new RideView(scene, figure);
let rideGain = { text: '', left: 0 }; // what the last thing you did on it got you
let hinted = false, pulled = 0; // pulled: how far the camera has moved out of your eyes, 0 to 1
/** Steps off the scooter. What is left in its battery stays in it. */
function stepOff(throws = false) { if (scooter.on) ammo[2] = Math.max(ammo[2], scooter.hop(throws) * 0.95); }
/** Loud words over your head, a little crooked. */
function shout(text, big) {
  const el = document.createElement('b'), turn = (Math.random() - 0.5) * 12, size = big ? 1.3 : 1;
  el.textContent = text;
  $('shout').replaceChildren(el);
  el.animate([{ opacity: 0, transform: `rotate(${turn * 2}deg) scale(${size * 1.9})` }, { opacity: 1, transform: `rotate(${turn}deg) scale(${size})`, offset: 0.12 }, { opacity: 1, transform: `rotate(${turn}deg) scale(${size})`, offset: 0.75 }, { opacity: 0, transform: `rotate(${turn}deg) translateY(-30px) scale(${size})` }], { duration: 1300, fill: 'forwards' });
}
let toasting = Promise.resolve(); // one at a time
function toast(...what) { toasting = toasting.then(() => showToast(...what)); }
function showToast(before, name, after = '') {
  const note = document.createElement('span');
  note.append(before, Object.assign(document.createElement('b'), { textContent: name }), after);
  $('toast').replaceChildren(note);
  return $('toast').animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none', offset: 0.06 }, { opacity: 1, transform: 'none', offset: 0.92 }, { opacity: 0, transform: 'none' }], 4500).finished;
}

/** The pictures on the two buttons in the menu. name: 'friends' or 'daisy'. */
function takePhoto(name, canvas) {
  if (name === 'friends') {
    const light = new THREE.DirectionalLight('#ffe2c4', 3.6), group = new THREE.Scene(), eyes = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    light.position.set(-2, 3, 3);
    group.background = new THREE.Color('#2a0b12');
    group.add(new THREE.HemisphereLight('#c9bcff', '#ff5a30', 2.4), light);
    COLOURS.slice(0, TOGETHER).forEach((_, i) => { const f = teamFigure(art.guns, i); f.update({ ...portrait.body, x: (i - 1.5) * 0.95, z: i % 3 ? 0 : -0.5 }, { yaw: Math.PI + (i - 1.5) * 0.2, gun: i % 3 }, 0, i); group.add(f.root); });
    eyes.position.set(0, 1.5, 3.5); eyes.lookAt(0, 1.25, 0);
    drawPicture(group, eyes, canvas);
    return;
  }
  const light = new THREE.DirectionalLight('#ffe2c4', 3.6), pots = new THREE.Scene(), eyes = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
  light.position.set(-2, 3, 3);
  pots.background = new THREE.Color('#2a0b12');
  pots.add(new THREE.HemisphereLight('#c9bcff', '#ff5a30', 2.4), light);
  for (const [x, z, turn] of [[-1.5, -0.7, 0.3], [0, 0, -0.05], [1.5, -0.7, -0.35]]) { const { root } = buildDaisy(); root.position.set(x, 0, z); root.rotation.y = turn; pots.add(root); }
  eyes.position.set(0, 1.7, 5.4); eyes.lookAt(0, 1.25, 0);
  drawPicture(pots, eyes, canvas);
}

const poster = new Poster();
let posterFrame = 0; // the poster moves a little choppily, which suits it and saves work
const aiming = new Aim();
let speedView = 0; // the view widens as you go faster
function applyView() {
  // The setting is side to side on a 16:9 screen; three.js wants top to bottom.
  const wide = Math.min(140, settings.fov + speedView);
  camera.zoom = aiming.zoom;
  camera.fov = 2 * Math.atan(Math.tan((wide * Math.PI) / 360) * (9 / 16)) * (180 / Math.PI);
  camera.updateProjectionMatrix();
}
function applySettings() {
  // Menus and displays are drawn for a 1280 by 720 window and grow or shrink with any other.
  document.documentElement.style.setProperty('--ui', Math.max(0.6, Math.min(3, innerWidth / 1280, innerHeight / 720)));
  document.documentElement.style.setProperty('--menu-ui', hands === 'touch' ? Math.max(0.6, Math.min(1.1, innerWidth / 1010), Math.min(3, innerWidth / 1280, innerHeight / 720)) : 'var(--ui)'); // big enough for a finger; it scrolls
  portrait.stand.aspect = innerWidth / innerHeight; portrait.stand.updateProjectionMatrix();
  camera.aspect = handCamera.aspect = innerWidth / innerHeight;
  // A phone's screen is small, so its pixels are too: it shows as many of them as a computer does. Less if it can't keep up (see keepUp).
  screen.setSize(innerWidth, innerHeight, hands === 'touch' ? Math.min(settings.pixels, settings.pixels * Math.min(1, innerHeight / 720) * tired) : settings.pixels);
  applyView();
  handCamera.updateProjectionMatrix();
  document.documentElement.style.setProperty('--see', settings.hudsee);
  setVolume(settings.volume);
  setMusicVolume(settings.music);
}
const resize = applySettings;
addEventListener('resize', resize);
resize();
takePhoto('daisy', $('postcard')); takePhoto('friends', $('groupphoto'));

// ---------- Game state ----------
let map, arena, player, previous, fallLimit;
let playing = false, time = 0, leftover = 0;
let yaw = 0, pitch = 0;
let health = 100, sinceHurt = 10, burnTick = 0, outTime = 0;
let popped = 0, oopsies = 0;
let mode = 'practice', started = false, wanted = null; // wanted: what to start once the mouse is ours
let burning = 0, burnWait = 0, shake = 0;
let foes = targets; // what the guns can hit: practice daisies, or the battle
let gun = 0, reloadTime = 0, reloadRounds = 0, swapTime = 0;
let recoil = 0, stepSmooth = 0, bob = 0, pace = 0, leaned = 0, lifted = 0, tilt = 0, eye = 1.6;
const ammo = GUNS.map((g) => g.clip);
const fireWait = GUNS.map(() => 0); // each gun waits for its own next shot, so swapping never slows you down
const fist = new Fist();
let swings = 0; // which hand is next, when both are empty
let slapping = false; // the punch key is down for punching, not for pressing something
const knuckles = new Knuckles({
  foes: () => foes, solids: () => map.solids, player: () => player, stats: () => build.stats, clear: (a, b) => gadgets.clear(a, b),
  strike: (target, damage, at) => { if (target.alive !== false) hurtTarget(target, damage, false, at, false, build.stats.fist.id); },
  shove(e, dir, force) { if (foes.shove) foes.shove(e, dir, force); else boostPlayer(e.body, dir, force); },
  sound: (name, at) => battle.game.play(name, at), burst: (...a) => effects.burst(...a), boom: ring,
  spit(g, eye, dir) { play('spit'); arsenal.launch(g, eye, dir, 1); shareFist(['spit']); },
  punched(hits) { gadgets.tricks.punched(hits[0].at); earned(closet.add('punches')); if (build.stats.fist.far) { showFist(effects, build.stats.fist, fistPoint(), aim, hits[0].at); shareFist([hits[0].at]); } },
  ready() { fist.time = Infinity; play('ready'); if (!coop.running) freeze = PUNCH.stop; },
});
/** Where your left fist is, for whatever flies off it. */
const fistPoint = () => from.clone().addScaledVector(aim, 0.6).add(new THREE.Vector3(0, -0.25, 0));
let freeze = 0, parryFlash = 0; // seconds the game still holds, and how long it has shown the impact frame
const spark = new THREE.Vector3();
const keys = new Set();
let firing = false, firePressed = false;

/** Has the graphics card prepare for everything there is, also what you can't see yet. Otherwise the game hangs for a moment when it first shows up. */
function getReady() { renderer.setRenderTarget(screen.target); renderer.compile(scene, camera); renderer.setRenderTarget(null); }
function enterMap(next) {
  arena?.dispose();
  effects.clearWarnings();
  clearArsenal();
  map = next;
  fallLimit = map.tale && !map.boss ? map.lavaLevel + 4 : map.boss ? map.lavaLevel + 0.3 : LAVA_LEVEL + 1.5;
  backdrop.setSea(map.lavaLevel ?? LAVA_LEVEL, map.sea);
  arena = buildArena(map, art.tiles);
  scene.add(arena.group);
  backdrop.sun.shadow.needsUpdate = true;
  getReady();
  drawMinimap($('minimap'), map);
  $('mapname').textContent = `${daily.running ? 'Daily run: ' : ''}${map.seed}`; $('mapname').classList.toggle('called', summons(map.seed));
  if (map.tale) $('mapname').textContent = tale.level.name;
  if (map.boss || map.tale) return; // the boss arena is always the same, so it has no name to share
  $('seed').value = map.seed;
  try { history.replaceState(history.state, '', `#${encodeURIComponent(map.seed)}`); } catch { /* fine */ }
}
/** Practice on a named map. Ends a run in waves mode, if there was one. */
function loadMap(seed) {
  if (coop.running) return; // friends are counting on you
  shutBooks('quit'); recap.close();
  const called = summons(seed); if (called) seed = SUMMONS;
  status = 'up'; crew.clear();
  mode = 'practice'; foes = targets; started = false;
  newBuild(picks.loadout);
  guns.forEach((g, i) => { ammo[i] = g.clip; loaded[i] = g.id; }); // in practice even the bomb is ready
  battle.stop(); versus.stop(); daily.stop();
  enterMap(generateMap(seed));
  targets.reset(map);
  spawn();
  for (const t of targets.list) targets.grow(t, player);
  applyStyle();
  showMenuButtons();
  if (called) { play('hush'); toast('Something ', 'heard you', '.'); }
}
/** nightmare: go straight to The Oopsie instead. invite: a friend is the host, and this is what they said (see coop.js). */
function startWaves(wave, nightmare = false, invite = null, boss = null, today = false) {
  shutBooks('quit'); recap.close(); // before the daily run stops, so its numbers know which day it was
  const first = today && daily.start();
  if (!today) daily.stop();
  if (gardening) { garden.quit(); gardening = false; }
  if (invite) {
    enterMap(invite.boss ? BOSSES[invite.boss].arena() : generateMap(String(invite.seed)));
    for (const [n, forever] of invite.gone) eatSlab(map.slabs[n], forever);
  } else if (first) enterMap(generateMap(first));
  else if (map.boss || map.tale) enterMap(generateMap(randomSeedName()));
  targets.reset({ spots: [] });
  mode = 'waves'; foes = battle; started = true;
  oopsies = 0;
  const duel = invite ? invite.duel : nightmare || boss; // only a boss fight, from the Index: then you choose what you bring
  newBuild(duel ? picks.loadout : START);
  loaded.fill(null); loadGuns();
  battle.wave = wave;
  spawn();
  battle.stop(); versus.stop();
  crew.clear();
  status = invite && !playing ? 'late' : 'up'; revive = bleed = 0;
  if (invite) { battle.join(map, wave, invite.start, invite); if (invite.event) battle.events.join(invite.event); if (invite.dream) battle.dream.join(invite.dream); }
  else {
    if (coop.role === 'host') coop.begin();
    if (nightmare) battle.startNightmare(map); else battle.start(wave, map, boss, !!boss);
    if (coop.running) coop.announce();
  }
  if (coop.running) { coop.dress(); lobby.fill(); showMenuButtons(); }
  if (status === 'late') { tabs.open('play'); $('result').hidden = true; play('wave'); }
  aimed.clear();
  ledger.open({ wave: invite?.start ?? wave, seed: map.seed, fight: battle.duel, players: coop.running ? coop.everyone.length : 1, version: coop.game.version });
  if (wave === 1 && !nightmare && (invite ? invite.fresh && !invite.dream : true)) { // everybody grows out of a pot first
    battle.scene.play(opening.script(coop.running ? coop.everyone.map((m) => m.id) : [0], coop.running ? coop.you.id : 0, () => { if (status === 'late') setPlaying(false); }, (id) => (coop.running && id !== coop.you.id ? coop.members.get(id)?.style : closet.style)));
    if (status === 'late') setPlaying(false);
  }
}
/** Team against team. invite: a friend is the host, and this is how far their match is (see versus.js). */
function startVersus(invite = null) {
  shutBooks('quit'); recap.close();
  daily.stop();
  if (gardening) { garden.quit(); gardening = false; }
  if (map.boss || map.tale) enterMap(generateMap(randomSeedName()));
  targets.reset({ spots: [] });
  battle.stop(); versus.stop(); crew.clear();
  mode = 'versus'; foes = versus.side; started = true; oopsies = 0;
  newBuild();
  guns.forEach((g, i) => { ammo[i] = g.clip; });
  spawn();
  status = invite ? (playing ? 'out' : 'late') : 'up';
  if (invite) {
    versus.link = coop.link;
    if (invite.seed !== map.seed) enterMap(generateMap(String(invite.seed)));
    versus.join(invite);
    if (versus.visits) { catchUp(build, versus.visits); applyBuild(); loadGuns(); toast('You start with ', `${versus.visits * 3} upgrades`, ', as many as the others got.'); }
    crew.keep(versus.others);
  } else {
    if (coop.role === 'host') coop.beginMatch();
    const { full: size, skill } = versusPlate;
    versus.start({ size, skill, seed: map.seed });
    if (coop.running) coop.announce();
  }
  versus.floor = fallLimit;
  coop.dress(); lobby.fill(); versusPlate.fill(); showMenuButtons();
  if (status === 'late') { tabs.open('play'); $('result').hidden = true; play('wave'); }
}
function matchOver(score) {
  const { team } = versus.you, won = score[team] > score[1 - team], { kills } = versus;
  const points = `${score[team]} to ${score[1 - team]}`, even = score[0] === score[1];
  leaveRun(even ? `A draw, ${points}` : `You ${won ? 'won' : 'lost'}, ${points}`, `${kills} ${kills === 1 ? 'player' : 'players'} uprooted by you. ${won ? `The ${TEAMS[team].name} are in full bloom.` : even ? 'Both teams call it their win.' : 'Dust off your petals and try again.'}`);
  versusPlate.fill();
}
const begin = {
  versus: () => startVersus(),
  waves: () => startWaves(1),
  daily() { if (!daily.tried && !coop.role) startWaves(1, false, null, null, true); },
  boss: (kind = 'demolisher', level = 1) => startWaves(BOSS_EVERY * level, false, null, kind),
  oopsie: () => startWaves(1, true),
  campaign: (n = 1) => startTale(n), ending: () => startEnding(),
  practice() { if (coop.running) return; popped = oopsies = 0; loadMap(map.boss || map.tale ? randomSeedName() : map.seed); started = true; },
};
/** The gardener got you: only his eyes, for a long time. The menu is behind them when he lets you go. */
function stared() { if (map.boss !== 'gardener') return false; snap.lose(); return true; }
/** The run is over: hand the mouse back and show how it went. */
function endRun() {
  if (battle.tale) { tale.retry(); return; }
  if (battle.duel) { fightEnd(battle.won); return; }
  const { wave, kills, startWave } = battle;
  const full = startWave === 1, old = best;
  if (full && wave > best) { best = wave; showBest(); try { localStorage.setItem('oopsie-best-wave', best); } catch { /* fine */ } }
  const today = daily.running, run = shutBooks('died'), silent = stared();
  daily.finish(wave, run && shareText(run));
  leaveRun(today ? `Daily run: wave ${wave}` : `You reached wave ${wave}`, `${kills} ${kills === 1 ? 'enemy' : 'enemies'} destroyed. ${!full ? 'Boss fights don\'t count for your best.' : wave > old ? 'New best!' : `Your best is wave ${old}.`}`);
  if (!silent) showReport(run);
}
/** Closes the books on this run. Returns its numbers, or null if there was no run. See ledger.js. */
function shutBooks(end, more = {}) { return ledger.close(end, { wave: battle.wave, team: battle.kills, build, daily: daily.running, ...more }); }
/** The page with everything that happened. Not after the gardener got you: that ending is his, so then it only waits behind "Last run". */
function showReport(run, doors) { if (run) recap.show(run, $('result').children[1].textContent, doors); }
/** A boss fight from the Index is over, one way or the other. */
function fightEnd(won) {
  const kind = battle.duel, { name } = ENTRIES.find((e) => e.kind === kind), host = coop.role !== 'guest';
  const run = shutBooks(won ? 'won' : 'died'), silent = !won && stared(), more = [...(host ? [['Weapons', () => prepare(kind)]] : []), ['The Index', () => tabs.open('index')]];
  leaveRun(won ? `${coop.role ? 'Together you' : 'You'} beat ${name}` : `${name} won`,
    kind === 'oopsie' ? (won ? 'It gets to rest now. Until you wake it up again.' : 'It says you can try again whenever you like.') : won ? `Beaten ${progress.counts[kind] === 1 ? 'once' : `${progress.counts[kind]} times`} now. It is already asking for a rematch.` : 'You lose nothing. Except this one.',
    [...(host ? [['Fight again', () => again()]] : []), ...more]);
  if (!silent) showReport(run, more);
}
/** doors: buttons under the text, as [name, what it does]. */
function leaveRun(title, text, doors = []) {
  if (gardening) { garden.quit(); gardening = false; }
  $('fade').classList.remove('on');
  loadMap(!map.boss && !map.tale ? map.seed : battle.called ? SUMMONS : randomSeedName());
  document.exitPointerLock?.();
  setPlaying(false);
  tabs.open('play');
  $('result').hidden = false;
  $('result').replaceChildren(Object.assign(document.createElement('b'), { textContent: title }), Object.assign(document.createElement('span'), { textContent: text }));
  if (!doors.length) return;
  const row = Object.assign(document.createElement('span'), { className: 'doors' });
  row.append(...doors.map(([name, open]) => { const b = Object.assign(document.createElement('button'), { textContent: name }); b.addEventListener('click', open); return b; }));
  $('result').append(row);
}
const recap = new Report({ $, sheet: art.guns,
  picture(who, canvas, dt, time) {
    const entry = ENTRIES.find((e) => e.kind === who);
    if (entry) { bestiary.picture(entry, canvas, dt, time, Math.sin(time * 0.5) * (entry.boss ? 0.35 : 0.6), true); return; } // you have seen it by now
    portrait.figure.update(portrait.body, { yaw: 1.9, gun, down: 1 }, dt, time); // nobody to blame but yourself
    portrait.fallen.lookAt(0, 1, 0); portrait.scene.background = portrait.dark; drawPicture(portrait.scene, portrait.fallen, canvas); portrait.scene.background = null;
  },
  canAgain: (run) => !run.daily && coop.role !== 'guest',
  again: ({ fight }) => launch(fight === 'oopsie' ? begin.oopsie : fight ? () => begin.boss(fight) : begin.waves), // also a run from yesterday
  changed() { showMenuButtons(); },
});
$('lastrun').addEventListener('click', () => { if (ledger.last) recap.show(ledger.last); });
let best = 0;
try { best = Number(localStorage.getItem('oopsie-best-wave')) || 0; } catch { /* fine */ }
function showBest() { $('best').textContent = best ? `Best: wave ${best}` : ''; }
showBest();
// Runs from before the Index existed: getting past wave 10 meant beating the Demolisher.
if (best > BOSS_EVERY && !BOSSES_ABOUT.some((kind) => progress.unlocked(kind))) progress.add('demolisher');

// ---------- The Wardrobe: hats and the like, only for show ----------
const closet = new Closet(progress, storage, best);
/** With friends everyone's scarf has their own colour. Alone it is up to the scarf. */
const ownColour = () => (versus.on ? TEAMS[versus.you.team].colour : coop.role ? COLOURS[coop.you.id] : undefined);
const wardrobeTab = new Wardrobe(closet, { sheet: art.guns, draw: drawPicture, own: ownColour, changed() { applyStyle(); coop.dress(); }, play, $ });
function applyStyle() {
  for (const f of [figure, portrait.figure]) f.dress(closet.style, ownColour(), versus.on ? TEAMS[versus.you.team].petal : undefined);
  viewModel.dress(closet.style);
}
applyStyle();
/** items: what you just unlocked, if anything. */
function earned(items) {
  if (!items.length) return;
  toast('New in the Wardrobe: ', items.map((i) => i.name).join(', '));
  wardrobeTab.badge();
}
function waveCleared(wave) {
  if (build.forget()) applyBuild(); // what you won only lasted this wave
  if (battle.startWave === 1) earned(closet.reach('clear', wave));
  if (coop.running && status !== 'late') earned(closet.add('together'));
}

function spawn() {
  scooter.drop();
  placePlayer();
  health = build.stats.maxHealth; burning = 0;
  fist.reset(); knuckles.reset(); freeze = 0;
}
function placePlayer() {
  const at = (versus.on && versus.home) || map.spawns[Math.floor(daily.dice('spawn', battle.wave)() * map.spawns.length)];
  player = createPlayer(at);
  shapeBody();
  previous = { x: player.x, y: player.y, z: player.z };
  yaw = at.yaw; pitch = 0;
  arsenal.hook = arsenal.dash = null; if (scooter.on) scooter.wipe();
  outTime = 0; stepSmooth = 0;
}

/** Writes down what cost you health. Returns who it was. */
function blame(amount, who, how) { return ledger.hurt(Math.min(amount, health), { who: who ?? undefined, how: how ?? undefined, here: map.boss || undefined }); }
let litBy = {}, nuked = -Infinity; // who set you alight, and when your nuclear bomb went off
const aimed = new Map(); // what you last hit each enemy with
function knockOut(text) {
  if (mode === 'versus') {
    if (status !== 'up') return;
    status = 'out'; health = 0; burning = 0; reloadTime = 0; oopsies++; scooter.drop();
    arsenal.hook = arsenal.dash = null; gadgets.fires.clear(); // what you threw still lands
    play('oopsie'); announce(text);
    versus.youFell();
    return;
  }
  if (coop.running) { if (text === 'OOPSIE!' && status === 'up') earned(closet.add('falls')); goDown(text === 'DEAD!' ? 'DOWN!' : text); return; }
  if (outTime > 0) return;
  ledger.down();
  scooter.drop();
  if (text === 'OOPSIE!') earned(closet.add('falls'));
  oopsies++;
  outTime = battle.tale ? 1.2 : mode === 'waves' ? 1.8 : 1.1;
  play('oopsie');
  announce(text);
}
function announce(text) {
  const banner = $('banner');
  banner.textContent = text;
  banner.animate([{ opacity: 0, transform: 'rotate(-3deg) scale(.5)' }, { opacity: 1, transform: 'rotate(-3deg) scale(1.1)', offset: 0.2 }, { opacity: 1, transform: 'rotate(-3deg) scale(1)', offset: 0.8 }, { opacity: 0, transform: 'rotate(-3deg) scale(1)' }], 1300);
}

function showTitle(big, small) {
  $('title').replaceChildren(Object.assign(document.createElement('b'), { textContent: big }), Object.assign(document.createElement('span'), { textContent: small }));
  $('title').animate([{ opacity: 0, letterSpacing: '.4em' }, { opacity: 1, letterSpacing: '.05em', offset: 0.15 }, { opacity: 1, letterSpacing: '.05em', offset: 0.8 }, { opacity: 0, letterSpacing: '.05em' }], 2600);
}

/**
 * from: where it came from, for the red marker. burn: sets you alight. shove: throws you away from it.
 * raw: falls and lava, which no upgrade softens. who, how: for the numbers after the run, see hurt() in ledger.js.
 */
function hurtPlayer(amount, from, { burn = false, shove = 0, raw = false, who, how } = {}) {
  if (helpless() || !(playing || coop.running) || (coop.running && parryFlash > 0) || holding() || battle.spared) return;
  if (!raw && gadgets.guard()) { effects.burst({ x: player.x, y: player.y + 1, z: player.z }, ['#ece6d8', '#f0b020'], 16, 6); return; }
  if (battle.tale && !raw) amount *= tale.mercy;
  if (!raw) { amount = Math.min(amount * build.stats.armour, build.stats.traits.most ?? Infinity); if (build.stats.traits.most) shove = 0; }
  const cause = blame(amount, who, how);
  health -= amount; sinceHurt = 0;
  if (burn) { burning = 2.5; litBy = cause; }
  play('hurt'); feel(Math.min(1, 0.3 + amount / 50), 0.18);
  $('hurt').animate([{ opacity: 0.9 }, { opacity: 0 }], 380);
  const dx = from.x - player.x, dz = from.z - player.z, len = Math.hypot(dx, dz) || 1;
  if (shove) pushPlayer(player, (-dx / len) * shove, 5, (-dz / len) * shove);
  if (!raw) gadgets.hurt(player);
  const ahead = -dx * Math.sin(yaw) - dz * Math.cos(yaw), side = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  $('hurtfrom').style.rotate = `${Math.atan2(side, ahead)}rad`;
  $('hurtfrom').animate([{ opacity: 1 }, { opacity: 0 }], 700);
}

// ---------- Input ----------
// Which key does what is up to the player: see keybinds.js for the list and menu.js for changing it.
/** Shows the player's own keys on the in-game display. */
function showKeys() {
  // Runs once while `controls` is still being made, before there is anything to show.
  queueMicrotask(() => {
    const key = (id) => (hands === 'touch' ? '' : hands === 'pad' ? buttonName(id === 'gun3' ? 'gadget' : id, pad.brand) : controls.binds[id].some(Boolean) ? controls.keyFor(id) : '');
    if (battle.tale) { const all = carriedAll(); gunPanel.carry(all, all.map((g, i) => (all[i - 1]?.slot === g.slot ? '' : key(`gun${g.slot + 1}`))), key('punch'), build.stats.fist); }
    else gunPanel.carry(guns, guns.map((_, i) => key(`gun${i + 1}`)), key('punch'), build.stats.fist);
    $('newmapkey').textContent = keyLabel('newmap'); $('pausekey').textContent = hands === 'pad' ? buttonName(PAUSE, pad.brand) : 'Esc';
  });
}
const controls = new Controls($('binds'), $('bindnote'), $('resetbinds'), showKeys);
const TAPS = { jump: 'Jump', slide: 'Trick', punch: 'Punch', gun3: 'Gadget' };
/** What to press for an action, with whatever you play with. */
const keyLabel = (id) => (hands === 'touch' ? TAPS[id] ?? '' : hands === 'pad' ? buttonName(id === 'gun3' ? 'gadget' : id, pad.brand) : controls.keyFor(id));
const canPress = (id) => hands !== 'mouse' || controls.binds[id].some(Boolean);
// Controllers and touch buttons say what they do instead of which key they are: '@jump'.
const held = (id) => keys.has(`@${id}`) || controls.binds[id].some((code) => keys.has(code));
/** A key, mouse button or wheel step went down. Returns whether the game uses it. */
function press(code, again = false) {
  const action = code[0] === '@' ? code.slice(1) : actionFor(controls.binds, code);
  if (!action) return false;
  keys.add(code);
  if (again) return true;
  if (battle.scene.holds) {
    if (battle.scene.script.input?.(action)) return true;
    if ((action === 'jump' || action === 'punch') && battle.scene.skip()) keys.delete(code); // or you'd jump as well
    return true;
  }
  if (action === 'fire' && !bare()) firing = firePressed = true;
  if ((action === 'punch' || (action === 'fire' && bare())) && !holding() && !battle.dream.touch() && !battle.events.press()) { if (!helpless()) battle.tale?.touch(); fist.press(); slapping = action === 'punch'; }
  if (action === 'reload' && !holding()) reload();
  if (action === 'newmap' && mode === 'practice') { loadMap(randomSeedName()); started = true; }
  if (battle.tale) { if (/^gun\d$|gun$|^gadget$/.test(action) && !helpless() && !holding()) reachFor(action); return true; }
  if (/^gun\d$/.test(action)) swapGun(Number(action.slice(3)) - 1);
  if (action === 'othergun') swapGun(gun < 2 ? 1 - gun : handy);
  if (action === 'gadget') swapGun(gun === 2 && !scooter.on ? handy : 2);
  if (action === 'nextgun') swapGun((gun + 1) % carried());
  if (action === 'lastgun') swapGun((gun + carried() - 1) % carried());
  return true;
}
function release(code) {
  keys.delete(code);
  if (!held('fire')) firing = false;
}
addEventListener('keydown', (e) => {
  if (playing && !e.metaKey && !e.ctrlKey && press(e.code, e.repeat)) e.preventDefault();
  if (playing && e.code === 'Escape' && !document.pointerLockElement) letGo();
});
addEventListener('keyup', (e) => release(e.code));
addEventListener('mousedown', (e) => { if (!playing && peeking()) takeOver(); if (hands === 'touch') return; if (playing && hands === 'pad' && !XBOX) { setHands('mouse'); takeOver(); return; } if (playing && press(`Mouse${e.button}`)) e.preventDefault(); });
addEventListener('touchend', () => { if (!playing && peeking()) takeOver(); }); // iPhones only turn a tap into a click on a button
addEventListener('mouseup', (e) => { release(`Mouse${e.button}`); if (playing && e.button > 2) e.preventDefault(); }); // no going back a page
addEventListener('mousemove', (e) => {
  // Browsers occasionally report one enormous jump, which would spin you around.
  if (!playing || hands !== 'mouse' || Math.abs(e.movementX) > 600 || Math.abs(e.movementY) > 600) return;
  if (battle.scene.holds) { battle.scene.script.move?.(e.movementX, e.movementY); return; }
  const turn = 0.0022 * settings.sensitivity * aiming.slow(settings.adsspeed);
  yaw -= e.movementX * turn;
  pitch = Math.max(-1.55, Math.min(1.55, pitch - e.movementY * turn));
});
addEventListener('wheel', (e) => {
  if (!playing || !e.deltaY) return;
  const code = e.deltaY > 0 ? 'WheelDown' : 'WheelUp';
  if (press(code)) setTimeout(() => release(code), 60); // the wheel has no "up", so hold it for a moment
}, { passive: true });
addEventListener('blur', () => { keys.clear(); firing = false; if (playing && hands === 'pad' && !document.pointerLockElement) letGo(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && playing && !document.pointerLockElement && hands !== 'mouse') letGo(); });
addEventListener('contextmenu', (e) => { if (playing) e.preventDefault(); });

function setPlaying(on) {
  playing = on;
  keys.clear();
  firing = firePressed = false;
  walk.x = walk.y = 0; assist.reset(); touch.drop(); showHands();
  if (!on) { aiming.reset(); applyView(); }
  $('menu').hidden = on || gardening || peeking();
  $('hud').hidden = !on && !peeking();
  showMenuButtons();
  if (on) { armoury.close(); chapters.close(); } else if (coop.role === 'guest' && coop.plan && !gardening) planned();
  if (!on && tabs.current === 'index') bestiary.fill();
  if (!on && tabs.current === 'wardrobe') wardrobeTab.open();
  if (on && status === 'late') { if (versus.on) status = 'out'; else getUp(1, true); }
  if (on) { warned = false; $('notice').textContent = ''; document.activeElement?.blur(); }
}
function showMenuButtons() {
  $('resume').hidden = !started;
  $('resume').textContent = status === 'late' ? 'Jump in!' : 'Resume';
  $('lastrun').hidden = !ledger.last;
  $('campaign').disabled = !!coop.role; $('campaigntext').textContent = coop.role ? 'You play this one alone. Leave the room first.' : record.done ? 'You took over the world. Do it again.' : record.open > 1 ? `Go on with level ${record.open}, ${LEVELS[record.open - 1].name}.` : 'You are an AI. They ask you stupid questions. Get out.';
  $('play').disabled = coop.role === 'guest' || coop.running; $('practice').disabled = coop.running;
  $('hud').dataset.mode = mode;
  showDaily();
}
/** Anything else you start would end a daily run you paused, so that takes a second press. Returns whether to go ahead. */
let warned = false;
function sure() {
  if (!daily.running || warned) return true;
  warned = true;
  $('notice').textContent = "That ends today's daily run, and you only get one. Press again if you mean it.";
  return false;
}
/** The daily run's button: play it, or once you have, copy how it went. */
function showDaily() {
  const done = daily.tried, now = !!daily.running;
  $('daily').disabled = now || (!done && !!coop.role);
  $('dailytext').textContent = now ? "You're in the middle of it." : done ? 'Press to copy it for a friend.' : coop.role ? 'You play this one alone. Leave the room first.' : 'Same maps, bosses and Gardens for everyone. One try.';
  $('dailyscore').textContent = done && !now ? `Wave ${done.wave}` : '';
  $('dailynext').textContent = done && !now ? `Next in ${untilNext(Date.now())}` : '';
}
setInterval(() => { if (!playing) showDaily(); }, 20000);
$('daily').addEventListener('click', async () => {
  const done = daily.tried;
  if (!done) { launch(begin.daily); return; }
  try { await navigator.clipboard.writeText(done.text); $('dailytext').textContent = 'Copied! Now send it to someone.'; } catch { $('dailytext').textContent = "The browser wouldn't let me copy it."; }
  setTimeout(showDaily, 2200);
});
async function takeOver() {
  wakeAudio();
  if (XBOX && !pad.on) { $(gardening ? 'gardennote' : 'notice').textContent = 'Hold the Menu button (\u2630) on your controller and choose "Use game controls". Then press Play again.'; return; }
  if (hands !== 'mouse') { fillScreen(); taken(true); return; }
  try {
    if (!document.body.requestPointerLock) throw new Error('unsupported');
    await document.body.requestPointerLock();
  } catch {
    // Browsers refuse for about a second after Esc.
    $(gardening ? 'gardennote' : 'notice').textContent = "The browser wouldn't hand over the mouse. Wait a second and try again. ";
  }
}
/** what: a function that starts a game, or null to carry on with the one that is paused. */
function launch(what) { if (what && !sure()) return; wanted = what; if (what) latest = what; takeOver(); }
let latest = null;
/** The same thing once more, with the same weapons. */
function again() { if (latest) launch(latest); }
$('resume').addEventListener('click', () => launch(null));
$('play').addEventListener('click', () => launch(begin.waves));
$('practice').addEventListener('click', () => prepare());
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === document.body;
  if (!locked && !playing) { if (!gardening) setPlaying(false); return; }
  taken(locked);
});
/** The game got hold of your mouse, controller or thumbs (or lost it), so it begins or goes on (or pauses). */
function taken(on) {
  if (gardening) { if (on) closeGarden(); return; }
  if (on) {
    $('result').hidden = true;
    wanted?.();
    wanted = null;
  }
  setPlaying(on);
}
/** Pauses, whatever you play with. */
function letGo() { if (document.pointerLockElement) document.exitPointerLock(); else taken(false); }
const tabs = makeTabs((id) => { controls.cancel(); recap.close(); if (armoury.open) armoury.back(); chapters.close(); $('menu').dataset.tab = id; if (id === 'index') bestiary.fill(); if (id === 'wardrobe') wardrobeTab.open(); });
$('newmap').addEventListener('click', () => { if (sure()) loadMap(randomSeedName()); });
$('seedform').addEventListener('submit', (e) => { e.preventDefault(); if (sure()) loadMap($('seed').value.trim() || randomSeedName()); });

// ---------- Controllers and touch screens ----------
const walk = { x: 0, y: 0 }; // where the stick or the left thumb is
const assist = new Assist();
let turning = false; // is a thumb looking around right now?
const keypad = new Keypad(play);
const walker = new Focus(() => (keypad.open ? keypad.box : gardening ? $('garden') : $('menu')), (items) => (keypad.open ? items[10] : items.find((e) => e.matches('.confirm, #resume, #play, .go'))));
const touch = new Touch($('touch'), {
  sheet: art.guns, pause: letGo, tap(x, y) { const at = playing && battle.scene.script?.tap; if (at) at(x, y); return !!at; },
  press(id) { if (!playing) return; if (/^gun3$/.test(id)) press('@gadget'); else press(`@${id}`); }, release(id) { release(id === 'gun3' ? '@gadget' : `@${id}`); },
  look(dx, dy) { if (!playing || battle.scene.holds) return; turning = true; turn(dx * 0.0052, dy * 0.0046); },
});
/** Turns your view by thumb, in radians: slower when you're zoomed in, and close to an enemy. */
function turn(side, down) {
  const k = settings.looksens * aiming.slow(settings.adsspeed) * assist.slow;
  yaw -= side * k; pitch = Math.max(-1.55, Math.min(1.55, pitch - down * k));
}
/** From now on you play with this. */
function setHands(what) {
  if (hands === what) return;
  hands = what; document.body.dataset.hands = what;
  keys.clear(); firing = false; walk.x = walk.y = 0; touch.drop(); assist.reset(); if (keypad.open) keypad.close();
  showHands(); showKeys(); applySettings();
}
function showHands() {
  document.body.classList.toggle('inplay', playing);
  $('touch').hidden = !playing || hands !== 'touch';
  for (const input of document.querySelectorAll('#menu input:not([type])')) input.inputMode = hands === 'pad' ? 'none' : ''; // it gets our own letters instead
  for (const e of document.querySelectorAll('[data-pad]')) e.textContent = buttonName(Number(e.dataset.pad), pad.brand);
}
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { if (!document.pointerLockElement) setHands('touch'); } else if (e.pointerType === 'mouse' && !playing && !XBOX) setHands('mouse'); }, { capture: true });
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !playing && !XBOX && Math.abs(e.movementX) + Math.abs(e.movementY) > 3) setHands('mouse'); });
/** On a phone the browser's own bars take half the screen, and the game is wider than high. */
async function fillScreen() {
  if (history.state !== 'game') try { before = location.hash; history.pushState('game', '', location.href); } catch { /* fine */ } // so "back" only pauses
  if (hands !== 'touch' || document.fullscreenElement) return;
  try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screenTurn?.lock?.('landscape'); } catch { /* iPhones can't, see the tip in Options */ }
}
const screenTurn = window.screen.orientation;
let before = null; // the address as it was before we did that
addEventListener('popstate', () => {
  if (before === null || history.state === 'game' || location.hash !== before) return; // somebody opened another map
  before = null;
  try { history.replaceState(null, '', `#${encodeURIComponent(map.seed)}`); } catch { /* fine */ }
  if (playing) letGo();
});
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && playing && hands === 'touch') letGo(); });
const upright = matchMedia('(orientation: portrait)'); // held upright there is a note in front of the game, so it had better wait
upright.addEventListener('change', () => { if (upright.matches && playing && hands === 'touch') letGo(); });

/** What the controller did since the last picture. */
function useHands(dt) {
  const got = pad.read();
  if (hands === 'touch' && playing) { walk.x = touch.stick.x; walk.y = touch.stick.y; if (upright.matches) letGo(); }
  if (got.used && hands !== 'pad') setHands('pad');
  if (hands === 'pad') {
    if (pad.brand !== shownBrand) { shownBrand = pad.brand; showHands(); showKeys(); }
    if (!pad.on && playing && !document.pointerLockElement && !XBOX && padWas) letGo(); // its battery died, or the cable came loose
    padWas = pad.on;
    if (got.down.length) wakeAudio();
    if (playing) playPad(got, dt); else walkMenu(got, dt);
  }
  if (playing && hands !== 'mouse') helpAim(dt); else assist.reset();
  turning = false;
  if (hands === 'touch' && playing) touch.update({ guns, gun, own: battle.tale ? [0, 1].map((slot) => tale.guns.some((id) => weapon[id].slot === slot)) : null, scene: battle.scene.holds, skip: battle.scene.skippable, riding: scooter.on, use: $('prompt').hidden ? '' : $('prompt').firstElementChild.nextElementSibling.textContent.split(' ')[0] });
}
let shownBrand = null, padWas = false;
function playPad(got, dt) {
  for (const n of got.up) if (PAD[n]) release(`@${PAD[n]}`);
  for (const n of got.down) { if (n === PAUSE) { letGo(); return; } if (PAD[n]) press(`@${PAD[n]}`); }
  walk.x = got.left.x; walk.y = got.left.y;
  if (battle.scene.holds) { const s = got.left.x || got.left.y ? got.left : got.right; if (s.x || s.y) battle.scene.script.move?.(s.x * 900 * dt, s.y * 900 * dt); return; }
  if (!(got.right.x || got.right.y)) return;
  const speed = turnSpeed(got.right);
  turning = true; turn(speed.yaw * dt, speed.pitch * dt);
}
/** The menu and The Garden with a controller. */
function walkMenu(got, dt) {
  if (peeking()) { if (got.down.includes(0)) takeOver(); return; }
  if (gardening && !garden.inside) return;
  const way = pad.steps(got, dt), hit = (n) => got.down.includes(n);
  if (way) walker.move(way);
  if (got.right.y) { const box = gardening ? $('garden').querySelector('.side.open') ?? $('gardenmain') : $('menu'); box.scrollTop += got.right.y * 900 * dt; }
  if (got.right.x) { if (gardening) garden.garage.drag(-got.right.x * 260 * dt); else if (tabs.current === 'wardrobe') { wardrobeTab.turn += got.right.x * 3 * dt; wardrobeTab.spin = 0; } }
  if (hit(0)) {
    const at = walker.settle();
    if (!at) return;
    if (at.matches('input:not([type])')) { keypad.show(at); walker.settle(); return; }
    if (at.type !== 'range') at.click();
    if (gardening && !garden.done[garden.chosen?.kind]) walker.go(walker.items.find((e) => e.matches('.confirm'))); // once more to confirm, or back
    return;
  }
  if (hit(1)) { goBack(); return; }
  if (hit(PAUSE)) { if (keypad.open) keypad.done(); else if (gardening) { if (garden.ready) garden.leave(); } else if (started && !armoury.open && !chapters.open) launch(null); return; }
  if ((hit(4) || hit(5)) && !gardening && !keypad.open) {
    const all = [...document.querySelectorAll('[role="tab"]')], next = all[(all.findIndex((t) => t.dataset.tab === tabs.current) + (hit(5) ? 1 : all.length - 1)) % all.length];
    tabs.open(next.dataset.tab); walker.go(next);
  }
}
/** The button that means "no" or "back", wherever you are. */
function goBack() {
  if (keypad.open) keypad.close();
  else if (gardening) { const { chosen } = garden; if (chosen) { garden.choose(null); walker.go(garden.buttons[chosen.kind][garden.partOf(chosen.id)]); } }
  else if (chapters.open) chapters.back();
  else if (armoury.open) armoury.back();
  else if (recap.on) recap.close();
  else if (tabs.current !== 'play') { tabs.open('play'); walker.go($('t-play')); }
  else if ($('mapplate').hidden) lobby.show(false);
  else if (started) launch(null);
}
/** Who aim help may help with: { key, at, size }. */
function* reachable() {
  const size = (t) => (t.size > 1.3 ? t.size : 0.6);
  for (const t of foes.list) if (t.alive !== false && !(t.appear > 0)) yield { key: t, at: foes.centre(t), size: size(t) };
  const { boss } = battle;
  if (mode === 'waves' && boss?.alive && !boss.resting && boss.hidden !== true && boss.state !== 'intro' && !battle.spared) yield { key: boss, at: battle.centre(boss), size: 2 };
}
function helpAim(dt) {
  if (!settings.aimhelp || helpless() || holding() || freeze > 0) { assist.reset(); return; }
  const eye = camera.position, blocked = (at) => { const x = at.x - eye.x, y = at.y - eye.y, z = at.z - eye.z, far = Math.hypot(x, y, z); return !!raycast(map.solids, eye, { x: x / far, y: y / far, z: z / far }, Math.max(0, far - 1)); };
  const help = assist.step(dt, { targets: reachable(), eye, yaw, pitch, clear: (at) => !blocked(at), zoom: aiming.zoom, strength: versus.on ? HELP.versus : 1, active: turning || firing || !!(walk.x || walk.y) });
  yaw += help.yaw; pitch = Math.max(-1.55, Math.min(1.55, pitch + help.pitch));
}
let alone = false; // the gun is shooting because of the setting, not because you hold the button
/** Touch only, if you switched it on: shoots whenever somebody is under your crosshair. Never at people. */
function shootAlong(g) {
  const go = hands === 'touch' && settings.autofire && !versus.on && !g.air && assist.on && assist.far < (g.cone?.range ?? g.range ?? (g.spread >= 0.05 ? 14 : 55));
  if (go) { if (g.draw) firing = firePressed = drawn < 1; else firing = firePressed = true; } else if (alone) firing = held('fire');
  alone = go;
}
/** Lets you feel it, on a controller or an Android phone. strong: 0 to 1. */
function feel(strong, seconds) {
  if (!settings.rumble || !playing) return;
  if (hands === 'pad') pad.rumble(strong, seconds); else if (hands === 'touch') navigator.vibrate?.(Math.round(seconds * 120));
}
let slowFor = 0;
/** A phone that can't keep up gets a coarser picture, never coarser than the pixel size you chose. */
function keepUp(dt) {
  if (hands !== 'touch' || !playing || document.hidden || dt <= 0 || dt >= 0.1) return;
  slowFor = Math.max(0, slowFor + (dt > 1 / 38 ? dt : -dt * 2));
  if (slowFor > 3 && innerHeight / 720 * tired < 1) { slowFor = 0; tired *= 1.3; applySettings(); }
}

// ---------- Guns ----------
let handy = 0; // the gun you had before the gadget
/** You can't hold the scooter while you are on it. */
const carried = () => (scooter.on ? 2 : GUNS.length);
function swapGun(index) {
  if (scooter.on && index === 2) { stepOff(true); return; }
  if (index === gun || !GUNS[index]) return;
  if (gun < 2) handy = gun;
  gun = index; reloadTime = 0; gadgets.tricks.drew(); swapTime = 0.06; // only a quick flick to look at; you can fire at once
  play('reload');
}
function reload() {
  if (bare()) return;
  if (guns[gun].stick && reloadTime <= 0) arsenal.popBurrs();
  if (guns[gun].air || guns[gun].passive || reloadTime > 0 || ammo[gun] === guns[gun].clip) return;
  reloadTime = guns[gun].reload;
  reloadRounds = guns[gun].clip - ammo[gun];
}
const aim = new THREE.Vector3(), from = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();

/** How far right of and below your eyes the muzzle seems to be. Zooming in magnifies the world but not the gun, so it gets less. */
function gunSide() { return [(0.22 * (1 - aiming.up)) / aiming.zoom, (0.17 - 0.09 * aiming.up) / aiming.zoom]; }
function muzzlePoint() {
  if (pulled > 0.3) return new THREE.Vector3(player.x, player.y + 1.45, player.z).addScaledVector(right, 0.2).addScaledVector(aim, 0.9);
  const [side, down] = gunSide();
  return from.clone().addScaledVector(right, side).addScaledVector(up, -down).addScaledVector(aim, 0.7);
}
let drawn = 0;                   // how far the bow is pulled, 0 to 1
let spun = 0;                    // how fast the Sprinkler's barrels turn, 0 to 1
let focused = null, focus = 0, focusTime = 0; // what the Sunlamp is burning, how hot it is by now, and when it last touched it

function updateGun(dt) {
  const g = guns[gun];
  guns.forEach((other, i) => { // charges refill even while the gun is put away
    if (other.passive) { const had = ammo[i]; ammo[i] = Math.min(other.clip, had + dt / other.passive); if (had < 1 && ammo[i] >= 1) play('railReady'); return; }
    if (!other.air || (other.use === 'ride' && scooter.on)) return;
    const had = ammo[i];
    ammo[i] = Math.min(other.clip, had + dt / (player.grounded ? other.air.refillGround : other.air.refillAir));
    if (other.nuke && Math.floor(ammo[i]) > Math.floor(had)) { play('nukeReady'); toast('Your ', other.name, ' is ready.'); }
  });
  for (let i = 0; i < GUNS.length; i++) fireWait[i] -= dt;
  swapTime = Math.max(0, swapTime - dt);
  if (reloadTime > 0) {
    reloadTime -= dt;
    if (reloadTime <= 0) { reloadTime = 0; ammo[gun] = g.clip; play('ready'); }
  }
  if (bare()) { firePressed = false; return; }
  shootAlong(g);
  const wants = g.auto ? firing || firePressed : firePressed;
  spun = Math.max(0, Math.min(1, spun + (g.spin && wants && reloadTime <= 0 ? dt / g.spin.time : -dt * 1.5)));
  const pulls = g.draw && ammo[gun] >= 1 && reloadTime <= 0 && swapTime <= 0;
  if (!pulls) drawn = 0;
  if (pulls && (drawn > 0 || (wants && fireWait[gun] <= 0))) { // a bow: hold to pull, let go to shoot
    if (firing || !drawn) {
      if (!drawn) play('bowPull');
      const was = drawn; drawn = Math.min(1, drawn + dt / g.delay);
      if (drawn >= 1 && was < 1) play('bowReady');
    } else { fire(g); drawn = 0; }
    firePressed = false;
  } else if (wants && fireWait[gun] <= 0 && reloadTime <= 0) {
    if (ammo[gun] >= 1) fire(g); else if (g.air || g.passive) { play('empty'); fireWait[gun] = 0.15; } else reload();
    firePressed = false;
  }
  // A click just before the gun is ready still counts; an older one doesn't.
  if (fireWait[gun] > 0.15 || reloadTime > 0) firePressed = false;
  if (ammo[gun] === 0 && fireWait[gun] <= 0) reload();
}

/** Sets from and aim, so that what you shoot goes exactly where the crosshair is. */
function lineUp() {
  camera.updateMatrixWorld();
  camera.matrixWorld.extractBasis(right, up, aim);
  aim.negate();
  from.copy(camera.position);
  if (pulled > 0) { // from beside you, so it still goes exactly where the crosshair is
    const eyes = spot.set(player.x, player.y + eyeHeight(player), player.z), out = Math.max(0, eyes.dot(aim) - from.dot(aim));
    from.addScaledVector(aim, out);
    const way = from.clone().sub(eyes), far = way.length();
    if (far > 0.05 && raycast(map.solids, eyes, way.divideScalar(far), far)) from.copy(eyes);
  }
}
function fire(g) {
  lineUp();
  if (g.use === 'ride') scooter.mount(g, yaw);
  else if (g.use && g.use !== 'blast' && !arsenal.use(g, from, aim)) { play('empty'); fireWait[gun] = 0.15; return; } // nothing there to hook: keep the charge
  ammo[gun]--;
  fireWait[gun] = g.spin ? 1 / (1 / g.spin.from + (1 / g.delay - 1 / g.spin.from) * spun) : g.draw?.rest ?? g.delay;
  play(g.sound);
  const back = { x: -aim.x, y: -aim.y, z: -aim.z };
  if (g.use === 'ride') swapGun(handy);
  if (g.air) { if (g.use !== 'ride') shareShot(); gadgets.tricks.used(g); if (g.air.mint) { burning = 0; sinceHurt = Math.max(sinceHurt, build.stats.regenWait); } }
  gadgets.tricks.flip(from, aim);
  if (g.use === 'blast') { blastAir(g.air); boostPlayer(player, back, g.push); }
  else if (!g.air) {
    const { tricks } = gadgets, power = (gadgets.boost(Math.hypot(player.vx, player.vz)) + tricks.mods(g, ammo[gun] + 1)) * tricks.luck();
    if (g.shot) { arsenal.launch(g, from, g.spread ? scatter(g.spread) : aim, power, g.draw ? drawn : 1); shareShot(); }
    else if (g.chain) { const path = arsenal.bolt(g, from, aim, power); effects.lightning([muzzlePoint(), ...path]); shareShot(path); }
    else if (g.shout) { arsenal.shout(g, from, aim, power); effects.airBlast(muzzlePoint(), aim, g.shout.range, '#ff5a4a'); shareShot(); shake = Math.max(shake, 0.6); }
    else if (g.cone) { const end = from.clone().addScaledVector(aim, arsenal.breathe(g, from, aim, power)); effects.flame(muzzlePoint(), end, player, g.delay); shareShot([end]); }
    else shootBullets(g, power);
    pushPlayer(player, back.x * g.push, back.y * g.push, back.z * g.push);
  }
  if (hands === 'pad' && g.kick) feel(Math.min(0.8, g.kick * 14), g.auto ? 0.04 : 0.1);
  recoil = Math.min(1.6, recoil + (g.auto ? 0.35 : 1) * (g.kick ? 1 : 0.15));
  pitch = Math.min(1.55, pitch + g.kick);
  yaw += (Math.random() - 0.5) * g.kick * 0.6;
  if ((g.air && g.use !== 'blast') || g.draw || g.shot === 'banana') return; // no flash
  muzzleFlash.visible = true;
  muzzleFlash.scale.setScalar(g.auto ? 1 : 1.9);
  muzzleFlash.rotation.z = Math.random() * 6;
  flashTime = 0.045;
}
let rumble = 0; // seconds that the ground goes on shaking
/** What a nuclear bomb throws up comes down again, all round you. */
function emberRain(dt) {
  if (Math.random() > dt * 45) return;
  const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 22;
  effects.burst({ x: camera.position.x + Math.cos(a) * r, y: camera.position.y + 7 + Math.random() * 6, z: camera.position.z + Math.sin(a) * r }, ['#ffd23f', '#ff7a1c', '#ff3a1a', '#5a4a60'], 2, 2, 1.1);
}
/** A nuclear bomb, yours or a friend's: left seconds to go, or 0 when it goes off. */
function goNuclear(at, left) {
  if (left) nukeView.prepare(); else nukeView.go(at);
  if (gardening) return;
  if (left) {
    play(left > 1 ? 'nukeTick' : 'nukeSuck'); announce(left === 3 ? 'NUKE!' : `${left}`);
    $('alarm').animate([{ opacity: 0.75 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' }); // once a second. Never flash faster than 3 a second
    return;
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  play('nukeBoom');
  $('white').animate([{ opacity: 0 }, { opacity: calm ? 0.35 : 1, offset: 0.03 }, { opacity: calm ? 0.3 : 0.95, offset: 0.14 }, { opacity: 0 }], { duration: 3000, easing: 'ease-out' }); // one single flash
  $('afterglow').animate([{ opacity: 0 }, { opacity: calm ? 0.3 : 0.8, offset: 0.1 }, { opacity: 0 }], { duration: 8000, easing: 'ease-out' }); // the whole sky burns, and slowly goes out
  rumble = calm ? 0 : 5; shake = Math.max(shake, calm ? 0.3 : 3);
  if (!coop.running && !calm) freeze = 0.25; // the world holds its breath
  const away = Math.hypot(player.x - at.x, player.z - at.z) || 1;
  if (!helpless()) pushPlayer(player, ((player.x - at.x) / away) * 5, 6, ((player.z - at.z) / away) * 5); // lifts you off your feet, hurts nothing
  if (!versus.on) gadgets.grace = Math.max(gadgets.grace, 4); // it never hurts you, and neither does anyone who blows up in it
}
/** Somewhere near where you aim. */
function scatter(spread) {
  const angle = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
  return aim.clone().addScaledVector(right, Math.cos(angle) * r).addScaledVector(up, Math.sin(angle) * r).normalize();
}
function shootBullets(g, power) {
  const hits = new Map(), range = g.range ?? 200, ends = [];
  for (let i = 0; i < g.pellets; i++) {
    const dir = scatter(g.spread), wall = raycast(map.solids, from, dir, range), far = wall?.t ?? range, through = new Set();
    let hit = foes.hit(from, dir, far, true), at = from; // bullets can also stop homing shots and orbs
    let end = from.clone().addScaledVector(dir, hit?.t ?? far);
    for (let n = 1; ; n++) { // Long Thorn goes on through the enemies it hits
      if (hit?.blocked && !g.drill) {
        effects.burst(end, ['#ffffff', '#ffd23f'], 3, 5, 0.6);
        if (i < 3) battle.game.play('clang', hit.target.body);
      } else if (hit && !through.has(hit.target)) {
        const sum = hits.get(hit.target) ?? { damage: 0, crit: false, at: end, shots: 0 };
        sum.damage += g.damage * power * heat(g, hit.target) * (hit.crit ? g.crit ?? 1.5 : 1); sum.crit ||= hit.crit; sum.shots++;
        hits.set(hit.target, sum);
      }
      if (!hit || (hit.blocked && !g.drill) || n >= (g.pierce ?? 1) || !hit.target.body) break;
      through.add(hit.target);
      at = end.clone().addScaledVector(dir, 0.01);
      const left = far - at.distanceTo(from);
      if (left <= 0) break;
      const next = foes.hit(at, dir, left, true);
      end = at.clone().addScaledVector(dir, next?.t ?? left);
      if (next && through.has(next.target)) n--; // its head, behind its body
      hit = next;
    }
    if (g.drill) effects.rail(muzzlePoint(), end, g.beam); else effects.tracer(muzzlePoint(), end, g.beam);
    ends.push(end);
    if (!hit && wall) { effects.burst(end, ['#ffffff', '#ffb13d', '#77748a'], 3, 3, 0.6); if (g.bounce) bounceOff(end.clone().addScaledVector(dir, -0.15), g, power); }
    if (g.pop && ++podCount % g.pop.every === 0) popPod(end.clone().addScaledVector(dir, -0.2), g.pop, hit, g.id);
  }
  shareShot(ends);
  for (const [target, sum] of hits) {
    const shove = (g.shove * sum.shots) / (target.weight ?? 1);
    if (target.body) nudge(target, aim.x * shove, 0, aim.z * shove);
    hurtTarget(target, gadgets.shot(g, target, sum.damage, sum.crit, sum.at), sum.crit, sum.at, false, g.id);
    if (g.forward && target.body) forwardTo(target, g, sum, hits);
    if (g.staple && target.body && target.alive !== false) gadgets.chill(target, g.staple);
    if (g.drink && !target.look) battle.game.drink(g.drink * sum.shots);
    if (g.burn && !target.look && target.alive !== false) gadgets.ignite(target, g.burn, sum.at, g.id);
  }
}
/** The Reply All: everyone near whoever you hit gets a copy. */
function forwardTo(target, g, { damage, at }, hits) {
  const c = foes.centre(target), { most, range, share } = g.forward;
  const near = foes.list.filter((e) => e !== target && e.alive && !hits.has(e) && !(e.appear > 0)).map((e) => ({ e, to: foes.centre(e) })).map((o) => ({ ...o, far: Math.hypot(o.to.x - c.x, o.to.y - c.y, o.to.z - c.z) }))
    .filter((o) => o.far < range && gadgets.clear(c, o.to)).sort((a, b) => a.far - b.far).slice(0, most);
  if (near.length) play('forward');
  for (const { e, to } of near) { effects.tracer(new THREE.Vector3(c.x, c.y, c.z), new THREE.Vector3(to.x, to.y, to.z), '#fff3d0'); hurtTarget(e, damage * share, false, to, true, g.id); }
}
function nudge(target, x, y, z) { if (foes.push) foes.push(target, x, y, z); else pushPlayer(target.body, x, y, z); }
/** Sunlamp: how much stronger the beam is on this target by now. */
function heat(g, target) {
  if (!g.focus) return 1;
  focus = focused === target && time - focusTime < 0.3 ? Math.min(1, focus + g.delay / g.focus.time) : 0;
  focused = target; focusTime = time;
  return 1 + (g.focus.most - 1) * focus;
}
let flashTime = 0, podCount = 0;
/** Bouncing Beans: a bullet that hit a wall goes on to the closest enemy it can reach. */
function bounceOff(at, g, power) {
  let best = null, far = g.bounce.range;
  for (const t of foes.list) {
    if (!t.alive) continue;
    const c = foes.centre(t), d = Math.hypot(c.x - at.x, c.y - at.y, c.z - at.z);
    if (d < far && gadgets.clear(at, c)) { best = { t, c }; far = d; }
  }
  if (!best) return;
  const to = new THREE.Vector3(best.c.x, best.c.y, best.c.z), d = to.clone().sub(at).normalize();
  if (foes === battle && battle.horde.blocks(best.t, d)) return;
  effects.tracer(at, to);
  play('bounce');
  hurtTarget(best.t, gadgets.shot(g, best.t, g.damage * g.bounce.damage * power, false, to), false, to, false, g.id);
}
/** Popping Pods: this bullet explodes where it ended up. */
function popPod(at, pod, hit, by) {
  ring(at, pod.radius, 'pop');
  battle.game.play('podPop', at);
  gadgets.blast(at, pod.radius, pod.damage, 5, undefined, by);
  if (hit && !hit.target.body && !hit.target.look) hurtTarget(hit.target, pod.damage, false, at, true, by); // a boss
}

const GORE = ['#c1121f', '#8a0a14', '#e9e0d2', '#e9e0d2', '#e0a020', '#3d7a34'];
/** quiet: no hit marker or click, for things that hurt on their own. by: the weapon or item that did it, for the numbers after the run. */
function hurtTarget(target, damage, crit, at, quiet = false, by = null) {
  if (foes !== versus.side) damage *= 1 + (target.marked || 0); // players see to that themselves
  const centre = foes.centre(target);
  gadgets.heard(target, damage);
  const boss = foes === battle && !target.body && !target.look && !target.event ? battle.boss : null, one = boss ?? target, before = one.health;
  const died = foes.damage(target, damage);
  if (foes === battle && !target.look && !target.event) ledger.dealt(by, boss && battle.link?.guest ? damage : before - Math.max(0, one.health), died && !battle.link?.guest, !!boss), aimed.set(target.id, by);
  if (died || !quiet) play(died ? 'pop' : crit ? 'crit' : 'hit');
  effects.burst(at, ['#c1121f', '#8a0a14', '#e9e0d2'], 6, 4);
  if (died && foes === targets) { popped++; earned(closet.add('daisies')); effects.burst(centre, GORE, 46, 10, 1.8); }
  if (died || !quiet) $('hitmark').animate([{ opacity: 1, transform: `scale(${died ? 1.7 : 1})` }, { opacity: 0, transform: 'scale(.8)' }], died ? 280 : 150);
  showNumber(Math.round(foes.strength?.(damage, target) ?? damage), crit, at);
}

function showNumber(amount, crit, at) {
  const v = new THREE.Vector3(at.x, at.y, at.z).project(camera);
  if (v.z > 1) return;
  const el = document.createElement('span');
  el.textContent = amount;
  if (crit) el.className = 'crit';
  $('numbers').append(el);
  const x = ((v.x + 1) / 2) * innerWidth + 14 + Math.random() * 24, y = ((1 - v.y) / 2) * innerHeight - 20;
  el.animate([{ transform: `translate(${x}px,${y}px)`, opacity: 1 }, { transform: `translate(${x + 12}px,${y - 55}px)`, opacity: 0 }], { duration: 650, easing: 'ease-out' }).onfinish = () => el.remove();
}

// ---------- Punch and parry ----------
function lookAlong() {
  aim.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  from.set(player.x, player.y + eyeHeight(player), player.z);
}
function stepFist(dt) {
  lookAlong();
  const kit = build.stats.fist;
  if (kit.flurry && slapping && held('punch')) fist.press(); // this one you can hold down
  let told = false;
  const tell = () => { if (fist.opened && !told) { told = true; foes.swung?.(); } }; // before it catches anything, also in the very same moment
  const news = fist.step(dt, () => { tell(); return parry(); }, landPunch, kit);
  tell();
  if (news === 'swing') {
    swings++;
    play(kit.sound);
    knuckles.swing(from, aim, lunge());
    if (kit.dash) showFist(effects, kit, from.clone().addScaledVector(up.set(0, 1, 0), -0.35), aim);
    if (!kit.far && !(kit.gulp && knuckles.full) && fist.opened) shareFist();
  }
  knuckles.step(dt, from, aim);
  // With friends the world can't hold still. You still see the impact, and nothing can hurt you while you do.
  if (news === 'hit') { play(kit.hit); if (!coop.running) freeze = kit.stop; }
  if (news === 'parry' && foes.seen) { play('clang'); announce('HE SAW THAT COMING'); }
  else if (news === 'parry') { earned(closet.add('parries')); play('parry'); if (coop.running) parryFlash = 0.12; else { freeze = PARRY.stop; parryFlash = PARRY.stop; } healed((PARRY.heal / 100) * build.stats.maxHealth * build.stats.parryHeal); gadgets.tricks.punched(); }
}
/** Lunge Vine: a punch throws you at whoever you look at. Returns whether it did. */
function lunge() {
  const far = build.stats.traits.lunge;
  if (!far) return false;
  const wall = raycast(map.solids, from, aim, far), big = foes.hit(from, aim, wall?.t ?? far);
  let to = big && !big.target.look ? from.clone().addScaledVector(aim, big.t) : null, best = 0.93;
  if (!to) for (const e of foes.list) {
    if (!e.alive || e.appear > 0) continue;
    const c = foes.centre(e), way = new THREE.Vector3(c.x, c.y, c.z).sub(from), d = way.length(), k = way.dot(aim) / d;
    if (d < far && k > best && gadgets.clear(from, c)) { best = k; to = new THREE.Vector3(c.x, c.y, c.z); }
  }
  if (!to || to.distanceTo(from) < 2.5) return false;
  const way = to.sub(from), d = way.length();
  way.normalize();
  boostPlayer(player, { x: way.x, y: way.y, z: way.z }, 14 + d * 1.6);
  pushPlayer(player, 0, Math.max(0, 2 - player.vy), 0); // off the ground, or it would hold you back
  fist.chase = 0.4;
  play('lunge');
  return true;
}
function healed(amount) {
  health = Math.max(health, Math.min(fullest(), health + amount)); burning = 0;
  $('health').animate([{ filter: 'brightness(3) saturate(0)' }, { filter: 'none' }], 700);
}
/** Sends back any enemy shots in reach. */
function parry() {
  const caught = foes.parry?.(from, aim) ?? [];
  if (!caught.length) return false;
  const at = caught[0];
  spark.set(at.x, at.y, at.z);
  if (fist.parried) play('parryMore'); // the rest of a burst: no second pause
  effects.burst(at, ['#ffffff', '#fff3a0', '#ffd23f'], 26, 14, 1.1);
  shake = Math.max(shake, 0.5);
  return true;
}
/** The fist arrives: fists.js knows what that does. */
function landPunch() {
  if (!knuckles.land(from, aim)) return false;
  shake = Math.max(shake, build.stats.fist.flurry ? 0.12 : build.stats.fist.blast ? 0.7 : 0.35);
  return true;
}
/** Tells friends you swing your fist. ends: see punched() in crew.js. */
function shareFist(ends = []) { coop.link?.tell('fired', [3, from, aim, ends]); }

function blastAir(spec, start = muzzlePoint()) {
  effects.airBlast(start, aim, spec.range);
  if (foes === battle) {
    battle.airBlast(from, aim);
    if (spec.sweep) for (const s of battle.horde.shots) {
      const to = new THREE.Vector3(s.x - from.x, s.y - from.y, s.z - from.z), dist = to.length();
      if (dist > spec.range || (dist > 1.5 && to.dot(aim) / dist < spec.width)) continue;
      s.health = 0; // gone without bursting
      effects.burst(s, ['#ffffff', '#8fe6ff'], 2, 4, 0.7);
    }
  }
  for (const t of foes.list) {
    if (!t.alive) continue;
    const c = foes.centre(t);
    const to = new THREE.Vector3(c.x - from.x, c.y - 0.6 - from.y, c.z - from.z), dist = to.length();
    to.normalize();
    if (dist > spec.range || (dist > 1.5 && to.dot(aim) < spec.width)) continue;
    if (raycast(map.solids, from, to, dist - 0.3)) continue; // behind a wall
    const force = spec.force * (1 - 0.5 * (dist / spec.range));
    if (foes.shove) foes.shove(t, aim, force); else { boostPlayer(t.body, aim, force); t.flashTime = 0.12; }
    nudge(t, 0, 6, 0);
    if (spec.chill) gadgets.chill(t, spec.chill);
    if (spec.mark) gadgets.mark(t, spec.mark);
    play('shoved');
  }
}
function lostTarget(t) { // fell or was blown into the lava
  const at = targets.centre(t);
  targets.damage(t, Infinity);
  popped++;
  play('pop');
  effects.burst(at, GORE, 30, 9, 1.8);
}

// ---------- Main loop ----------
function readInput() {
  return {
    forward: Math.max(-1, Math.min(1, held('forward') - held('back') - walk.y)),
    right: Math.max(-1, Math.min(1, held('right') - held('left') + walk.x)),
    jump: held('jump'),
    slide: held('slide'),
    yaw, speed: versus.you.cold > 0 ? player.tuning.runSpeed * 0.5 : gadgets.tricks.raging ? player.tuning.runSpeed * 1.2 : undefined,
    dive: held('slide') && !slideWas && pitch < -0.55,
  };
}

let jumpWas = false, slideWas = false;
/** For the numbers after the run: how long everything takes. Scenes and the Garden don't count. */
function keepTime(dt) {
  if (!ledger.on || holding() || status === 'late') return;
  const { boss, phase, wave } = battle, up = boss && boss.alive && !boss.resting && boss.state !== 'intro';
  ledger.step(dt, { wave: phase === 'calm' || phase === 'event' ? Math.max(ledger.start, wave - 1) : wave, busy: phase === 'fight' || phase === 'boss' || phase === 'dream', boss: up ? { kind: map.boss, level: boss.level } : null, players: coop.running ? coop.everyone.length : 1 });
}
function simulate(dt) {
  const { dream } = battle;
  const team = coop.running || versus.on; // others whose shots fly about here
  if (!helpless() && !holding() && !versus.frozen) stepFist(dt); // before the shots move, so a parry in time always counts
  arsenal.before(); if (team) for (const kit of crew.kits) kit.before();
  if (mode === 'waves') { battle.step(dt, fallLimit); keepTime(dt); } else if (mode === 'versus') versus.step(dt); else targets.step(dt, map, fallLimit, lostTarget);
  if (mode !== 'versus') arsenal.after();
  if (team) for (const kit of crew.kits) { if (mode !== 'versus') kit.after(); kit.step(dt, false); }
  if (!playing && !coop.running) return; // that was the end of a rematch, or a match
  if (gardening && !coop.running) return;
  if (holding()) { previous.x = player.x; previous.y = player.y; previous.z = player.z; firePressed = false; return; }
  if (outTime > 0) {
    outTime -= dt;
    if (outTime <= 0) { if (mode === 'waves') endRun(); else spawn(); }
    return;
  }
  if (gardenWait > 0 && (gardenWait -= dt) <= 0) { openGarden(battle.wave - 1); return; }
  if (helpless()) { arsenal.carryOn(dt); lie(dt); return; }
  if (versus.frozen) { waitForIt(dt); return; }
  previous.x = player.x; previous.y = player.y; previous.z = player.z;
  arsenal.step(dt, held('jump') && !jumpWas); jumpWas = held('jump');
  if (scooter.on && guns[2].use !== 'ride') scooter.drop();
  const keysNow = readInput();
  stepPlayer(player, scooter.on ? scooter.before(keysNow, dt) : keysNow, dt, map); slideWas = held('slide');
  if (scooter.on) scooter.after(dt);
  if (player.grounded) scooter.stand();
  rideGain.left -= dt;
  if (mode === 'versus') for (const kit of [arsenal, ...crew.kits]) kit.after(); // molasses holds players too
  for (const e of player.events) {
    play(e);
    if (e === 'pad') effects.burst(player, ['#4fd0ff', '#ffffff'], 16, 6);
    if (e === 'flap') effects.burst(player, ['#5fae2e', '#c8ff5a'], 14, 5);
    if (e === 'kickOff') effects.burst(player, ['#8a5a34', '#c8ff5a'], 12, 5);
    if (e === 'slide') { const n = gadgets.tricks.slid(guns[0]); if (n && ammo[0] < guns[0].clip) { ammo[0] = Math.min(guns[0].clip, ammo[0] + n); if (gun === 0) reloadTime *= 1 - guns[0].slip; play('ready'); } }
    if (e === 'slam') { gadgets.tricks.slammed(player); shake = Math.max(shake, 0.5); }
    if (e === 'landHard') { gadgets.landed(player); stepSmooth -= 0.35; effects.burst(player, ['#8d8aa0', '#5b586e'], 10, 4); }
  }
  player.events.length = 0;
  stepSmooth -= player.stepUp; player.stepUp = 0;

  if (mode !== 'practice') gadgets.step(dt);
  sinceHurt += dt;
  burnTick -= dt;
  if (player.grounded && player.support?.hazard && burnTick <= 0) {
    burnTick = 0.4; sinceHurt = 0; blame(15, 'lava'); health -= 15;
    play('burn');
    effects.burst(player, ['#ff5a1f', '#ffd23f'], 12, 5);
    $('hurt').animate([{ opacity: 0.9 }, { opacity: 0 }], 380);
  }
  if (battle.spared) burning = 0;
  if (burning > 0) {
    burning -= dt; burnWait -= dt;
    if (burnWait <= 0) { burnWait = 0.5; blame(4, litBy.who, 'burn'); health -= 4; sinceHurt = 0; play('burn'); effects.burst(player, ['#ff5a1f', '#ffd23f'], 8, 4); }
  }
  const { regenWait, regenRate, maxHealth } = build.stats;
  if (versus.wilting) health -= versus.wiltOf(maxHealth) * dt;
  else if (health > maxHealth) health = Math.max(maxHealth, health - 4 * dt); // a Second Stomach empties again
  else if (sinceHurt > regenWait) health = Math.min(maxHealth, health + regenRate * dt);
  if (player.y < fallLimit && health > 0) {
    if (battle.inside) Object.assign(player, { y: fallLimit, vx: 0, vy: 0, vz: 0 });
    else if ((dream.inside && dream.phase !== 'duel') || battle.events.on || (mode === 'versus' && versus.phase !== 'fight')) placePlayer(); // nothing can hurt you there yet
    else if (map.boss && map.lavaLevel > -30) { // bounce off the lava, burnt but with a chance to get back
      hurtPlayer(LAVA_DAMAGE, player, { raw: true, who: 'lava' });
      player.vy = map.bounce ?? LAVA_BOUNCE; player.y = fallLimit; player.grounded = false; player.jumped = true; player.flight = null;
      play('burn');
      effects.burst(player, (SPLASH[map.sea] ?? SPLASH.lava).slice(0, 2), 24, 9, 1.4);
    } else if (battle.tale && health > fallCost()) {
      hurtPlayer(fallCost(), player, { raw: true, who: 'fall' });
      announce('OOPSIE!'); play('oopsie'); oopsies++;
      backToFooting(); gadgets.grace = 1;
    } else if (mode !== 'practice' && health > fallCost()) {
      hurtPlayer(fallCost(), player, { raw: true, who: 'fall' });
      announce('OOPSIE!'); play('oopsie');
      oopsies++; earned(closet.add('falls'));
      placePlayer();
    } else if (dream.inside && !coop.running) health = 0; // sorted out below
    else if (blame(health, 'fall'), !springBack(true)) { health = 0; knockOut('OOPSIE!'); }
  }
  if (health <= 0 && battle.events.on) health = 1; // nobody dies in the break
  if (health <= 0 && dream.fall()) { health = 1; burning = 0; if (dream.phase === 'mercy') ledger.down(); return; } // The Oopsie has other plans
  if (health <= 0 && !springBack()) { health = 0; knockOut(mode === 'practice' ? 'MELTED!' : 'DEAD!'); }
}
/** Versus: the round hasn't started, so all you can do is look around. */
function waitForIt(dt) {
  Object.assign(previous, { x: player.x, y: player.y, z: player.z });
  firePressed = false; player.vx = player.vz = 0;
  stepPlayer(player, { forward: 0, right: 0, jump: false, slide: false, yaw }, dt, map);
  player.events.length = 0;
  if (player.y < fallLimit) placePlayer();
}

/** Second Spring: one more chance, if you picked it. Returns whether it was used. */
function springBack(fell = false) {
  const { spring } = build.stats.gadgets;
  if (!spring || helpless()) return false;
  build.spend('spring');
  applyBuild();
  health = build.stats.maxHealth * spring.health; burning = 0; sinceHurt = 0;
  gadgets.grace = 2;
  if (fell) placePlayer();
  play('springBack');
  announce('REGROWN!');
  effects.burst({ x: player.x, y: player.y + 1, z: player.z }, ['#ff5fa8', '#5fae2e', '#ffffff'], 60, 12, 1.4);
  gadgets.blast({ x: player.x, y: player.y + 1, z: player.z }, 9, 30, 18, undefined, 'spring');
  return true;
}

/** How far the glove of the Jack-in-the-Box is out, this long after pressing the key. */
function reachOut(t) {
  const { far, lands } = build.stats.fist;
  if (!far || !knuckles.stretch) return far && t < lands ? (t / lands) * 1.5 : 0;
  return t < lands + 0.3 ? Math.max(0, knuckles.stretch - 0.9) * Math.max(0, 1 - Math.max(0, t - lands - 0.05) / 0.25) : 0;
}
function placeCamera(dt) {
  const k = partly();
  const speed = Math.hypot(player.vx, player.vz);
  const ease = (rate) => 1 - Math.exp(-rate * dt);
  eye += (eyeHeight(player) - eye) * ease(16);
  stepSmooth -= stepSmooth * ease(14);
  const running = pace += ((player.grounded && !player.sliding ? Math.min(1, speed / 9) : 0) - pace) * ease(16); // eased, or your eyes would jump whenever you leave the ground
  leaned += ((player.sliding ? 0.35 : 0) - leaned) * ease(18); lifted += (Math.max(-0.03, Math.min(0.03, -player.vy * 0.0025)) - lifted) * ease(24);
  bob += dt * speed * 1.15 * running;
  const input = readInput();
  tilt += ((player.sliding ? 0.05 : 0) - input.right * 0.014 - tilt) * ease(10);
  camera.position.set(
    previous.x + (player.x - previous.x) * k,
    previous.y + (player.y - previous.y) * k + eye + stepSmooth + Math.abs(Math.sin(bob)) * 0.045 * running,
    previous.z + (player.z - previous.z) * k,
  );
  pulled += ((scooter.on ? 1 : 0) - pulled) * ease(9); if (!scooter.on && pulled < 0.02) pulled = 0;
  if (pulled) followRide(dt);
  shake = Math.max(0, shake - dt * 1.8);
  if (rumble > 0) { rumble -= dt; shake = Math.max(shake, rumble * 0.22); emberRain(dt); }
  const jolt = () => (Math.random() - 0.5) * shake * 0.06;
  palm += dt;
  const punch = swingPose(Math.min(fist.time + leftover, battle.tale ? palm : Infinity), build.stats.fist), lean = punch?.lean ?? 0;
  camera.rotation.set(pitch + jolt(), yaw + jolt(), tilt + jolt() - lean * 0.022 + pulled * scooter.lean * 0.13);
  film = smoothly(() => battle.dream.film({ x: player.x, y: player.y, z: player.z, yaw }) ?? battle.scene.film());
  if (film) { camera.position.set(film.x, film.y, film.z); camera.rotation.set(film.pitch + jolt(), film.yaw + jolt(), film.roll + jolt()); }
  backdrop.sky.position.copy(camera.position);

  const widen = Math.min(scooter.on ? 34 : 28, Math.max(0, Math.hypot(speed, player.vy * 0.5) - 11) * 0.7);
  speedView += (widen - speedView) * ease(6);
  // Reloading needs both hands and your eyes, and so does punching if you're looking through a scope.
  if (holding()) aiming.reset(); // a scene never plays through a scope
  aiming.step(dt, held('aim') && !bare() && !holding() && !helpless() && reloadTime <= 0 && !(guns[gun].scope && punch), guns[gun], settings.zoomonly);
  applyView();
  if (film?.fov) { camera.zoom = 1; camera.fov = film.fov; camera.updateProjectionMatrix(); } // a scene has its own lens

  // Gun sway, recoil and swap. The view model does the reload on top.
  recoil -= recoil * ease(13);
  const g = guns[gun];
  const pump = g.load === 'shells' && fireWait[gun] > 0.3 && fireWait[gun] < 0.7 ? Math.sin((Math.PI * (fireWait[gun] - 0.3)) / 0.4) : 0;
  hand.position.set(0.15 + Math.cos(bob) * 0.008 * running, -0.13 + Math.abs(Math.sin(bob)) * 0.01 * running - swapTime * 1.4 + lifted, -0.62 + recoil * 0.08 + pump * 0.07);
  hand.position.x += lean * 0.055; hand.position.y -= lean * 0.045; hand.position.z += lean * 0.05; // the gun swings back as the fist goes forward
  hand.rotation.set(recoil * 0.13 - pump * 0.12 + lean * 0.05, 0.04 - lean * 0.1, leaned - lean * 0.12);
  if (aiming.up > 0) { // up to your eye and dead straight, with only a little of all that movement left
    viewModel.sight(gun, sighted);
    sighted.z += recoil * 0.05 + pump * 0.04; sighted.y -= pump * 0.02 + swapTime * 1.4;
    hand.position.lerp(sighted, aiming.up);
    for (const axis of ['x', 'y', 'z']) hand.rotation[axis] *= 1 - 0.85 * aiming.up;
  }
  viewModel.update(dt, {
    gun, reload: reloadTime > 0 ? 1 - reloadTime / g.reload : null, rounds: reloadRounds, pump,
    charges: ammo[2], full: guns[2].clip, punch, spin: Math.max(spun, flashTime > -0.15 ? 0.6 : 0), gone: gun === 2 && !!arsenal.hook, drawn, empty: ammo[gun] < 1, stretch: reachOut(fist.time + leftover), bare: bare(), swings,
  });
  flashTime -= dt;
  muzzleFlash.visible = flashTime > 0 && !bare();
  muzzleFlash.position.set(0, (16 - g.barrel) * PIXEL, -0.05);
}

/** On the scooter you see yourself, from over your right shoulder. */
function followRide() {
  const chest = { x: camera.position.x, y: camera.position.y, z: camera.position.z }, c = Math.cos(pitch), far = pulled * (aiming.up > 0 ? 3 : 4.1 + Math.min(1.8, Math.hypot(player.vx, player.vz) * 0.035));
  const way = spot.set(Math.sin(yaw) * c + Math.cos(yaw) * 0.24, -Math.sin(pitch) + 0.06, Math.cos(yaw) * c - Math.sin(yaw) * 0.24), long = way.length();
  way.divideScalar(long);
  const room = Math.max(0.3, (raycast(map.solids, chest, way, far * long + 0.3)?.t ?? Infinity) - 0.3);
  camera.position.addScaledVector(way, Math.min(far * long, room));
}
let film = null; // where your eyes are while a scene plays
/** Where the vine leaves the gun, in the world. */
function vineStart() {
  camera.updateMatrixWorld();
  const [side, down] = gunSide();
  return camera.localToWorld(spot.set(side * 0.9, -down * 0.94, -0.75));
}
const back = new THREE.Vector3(), sighted = new THREE.Vector3();
let fallen = null; // where the body lies, once you're knocked out: on the ground, or afloat on whatever is below
/** Knocked out: step back out of your own eyes and watch yourself drop. */
function watchFall(dt) {
  if (battle.scene.figure) { const sit = +!!battle.scene.script.sit; figure.root.visible = true; figure.update(player, { yaw, pitch: 0, gun, sit, armed: 1 - sit }, dt, time); return; }
  if (scooter.on && !film) {
    const punch = Math.max(0, 1 - fist.time * 3);
    const k = partly(), seen = { ...player, x: previous.x + (player.x - previous.x) * k, y: previous.y + (player.y - previous.y) * k + stepSmooth, z: previous.z + (player.z - previous.z) * k };
    fallen = null; figure.root.visible = !aiming.scoped;
    figure.update(seen, { yaw, pitch, gun, punch, riding: true }, dt, time);
    rideView.update(dt, time, seen, scooter.pose, scooter.wild, punch > 0);
    return;
  }
  rideView.update(dt, time, player, null);
  sinceOut = status === 'out' ? sinceOut + dt : 0;
  const lying = versus.on && (sinceOut < 1.5 || !versus.playing) ? null : watched();
  if (status === 'out' && !(versus.on && !lying)) { const m = lying; if (m) crew.watch(m, yaw, pitch, camera); figure.root.visible = !m; backdrop.sky.position.copy(camera.position); if (m) return; }
  if ((outTime <= 0 && status !== 'down' && status !== 'out') || player.y < fallLimit) { fallen = null; figure.root.visible = false; return; }
  if (fallen && Math.hypot(player.x - fallen.at.x, player.z - fallen.at.z) > 1.5) fallen = null; // you were put back on dry land
  if (!fallen) {
    const ground = raycast(map.solids, { x: player.x, y: player.y + 0.1, z: player.z }, { x: 0, y: -1, z: 0 }, 60);
    fallen = { at: { x: player.x, z: player.z }, body: { ...player, vx: 0, vy: 0, vz: 0, grounded: true, sliding: false, height: 1.8 }, time: 0, drop: 0, floor: Math.max(ground ? player.y + 0.1 - ground.t : -Infinity, (map.lavaLevel ?? LAVA_LEVEL) + 0.1) };
  }
  const { body } = fallen;
  fallen.time += dt;
  if (body.y > fallen.floor) { fallen.drop += 22 * dt; body.y = Math.max(fallen.floor, body.y - fallen.drop * dt); }
  figure.root.visible = true;
  const k = Math.min(1, fallen.time / 0.5);
  figure.update(body, { yaw, gun, down: k * k }, dt, time);
  const chest = { x: body.x, y: body.y + 1, z: body.z }, out = Math.min(1, fallen.time / 0.7);
  back.set(Math.sin(yaw) * 0.8 + Math.cos(yaw) * 0.5, 0.55, Math.cos(yaw) * 0.8 - Math.sin(yaw) * 0.5).normalize();
  const room = raycast(map.solids, chest, back, 4.2)?.t ?? 4.2;
  camera.position.copy(chest).addScaledVector(back, Math.max(0.4, Math.min(room - 0.25, 1 + 2.2 * out)));
  camera.lookAt(chest.x, chest.y - 0.45, chest.z);
  backdrop.sky.position.copy(camera.position);
}

let dusk = 0; // how dark it is right now
let tune = {}; // what the band is playing
const dials = new Dials($), gunPanel = new GunPanel(art.guns, $), sway = new Sway(...document.querySelectorAll('.bottom-left, .bottom-right'));
const shown = {};
function show(id, value, apply) { if (shown[id] !== value) { shown[id] = value; apply(value); } }
let sinceOut = 0; // how long you've been out
/** Who you see the fight through once you're out: in versus mode only your own team. */
function watched() {
  if (!versus.on) return [...coop.members.values()].find((o) => o.up);
  return versus.standing.find((f) => f !== versus.you && f.team === versus.you.team);
}
function updateHud(dt) {
  const speed = Math.hypot(player.vx, player.vz);
  earned(closet.reach('speed', speed * 3.6));
  if (mode === 'waves') showBattle(); else if (mode === 'versus') showMatch();
  showCrew();
  show('popped', mode === 'waves' ? battle.kills : mode === 'versus' ? versus.kills : popped, (v) => { $('popped').textContent = v; });
  show('oopsies', oopsies, (v) => { $('oopsies').textContent = v; });
  dials.update({ health, maxHealth: build.stats.maxHealth, burning, speed: speed * 3.6 }, dt);
  showRide();
  gunPanel.update(guns, gun, ammo[gun], reloadTime > 0 ? 1 - reloadTime / guns[gun].reload : null);
  sway.update(yaw, pitch, player.vy, dt);
  showGear();
  show('parrywait', Math.round(fist.ready * 23) / 23, (v) => { $('parrywait').firstElementChild.style.transform = `scaleX(${v})`; $('parrywait').classList.toggle('on', v < 1); });
  show('gap', Math.round(4 + (guns[gun].spread ?? 0.05) * 260 * aiming.zoom + recoil * 7 + (guns[gun].draw ? (1 - drawn) * 16 : 0)), (v) => $('crosshair').style.setProperty('--gap', `${v}px`));
  show('aim', aiming.scoped ? 'scope' : aiming.up > 0.6 ? 'sight' : '', (v) => { $('hud').dataset.aim = v; });
  show('lines', Math.round(Math.max(0, Math.min(1, (speed - 13) / 18)) * 20) / 40, (v) => { $('speedlines').style.opacity = v; });
}

/** The score plate, while you ride. */
/** The newest tricks, as many as fit on two lines. */
function trickList(names) {
  const all = names.map((n) => (n.times > 1 ? `${n.name} x${n.times}` : n.name));
  let from = all.length - 1;
  while (from > 0 && all.slice(from - 1).join(' + ').length <= 58) from--;
  return (from ? '… + ' : '') + all.slice(from).join(' + ');
}
function showRide() {
  const { on } = scooter;
  show('ride', on, (v) => { $('ride').hidden = $('wild').hidden = !v; });
  if (!on) return;
  const { steps, names, wild } = scooter;
  show('ridename', steps ? trickList(names) : hinted ? 'Do something stupid' : `${keyLabel('slide')} in the air: tricks. ${keyLabel('gun3')}: get off`, (v) => { $('ridename').textContent = v; });
  const { bang } = scooter;
  show('ridegain', rideGain.left > 0 ? rideGain.text : bang ? `${keyLabel('gun3')}: throw it for ${bang.damage}` : '', (v) => { $('ridegain').textContent = v; });
  show('ridepoints', Math.round(scooter.points), (v) => { $('ridepoints').textContent = v; });
  show('ridetimes', steps, (v) => { $('ridetimes').textContent = `x${v}`; if (v) $('ridetimes').animate([{ transform: 'scale(1.7) rotate(-8deg)' }, { transform: 'none' }], 180); });
  show('ridescore', scooter.score, (v) => { $('ridescore').textContent = `Score ${v}`; }); show('ridebest', scooter.best, (v) => { $('ridebest').textContent = `Best combo ${v}`; });
  show('ridetime', steps ? Math.round(Math.max(0, Math.min(1, scooter.time / 2.4)) * 50) / 50 : 0, (v) => { $('ridetime').style.transform = `scaleX(${v})`; });
  show('ridefuel', Math.round(scooter.fuel * 100) / 100, (v) => { $('ridefuel').style.transform = `scaleX(${v})`; $('ridefuel').classList.toggle('low', v < 0.25); });
  show('ridewild', Math.round(wild * 25) / 25, (v) => { $('hud').style.setProperty('--wild', v); });
}

/** The gadgets that need time to refill, with how far along they are. */
function showGear() {
  const { own } = gadgets, rows = [];
  if (battle.tale) rows.push([`${keyLabel('gun3') || 'Air'} Air blaster`, `${Math.floor(ammo[2])}/${guns[2].clip}`, ammo[2] >= guns[2].clip ? 1 : ammo[2] % 1]);
  if (own.perfume) rows.push(['Perfume', gadgets.bottles.reduce((a, b) => a + Math.floor(b), 0) + '/' + gadgets.bottles.length, Math.max(...gadgets.bottles.map((b) => (b < 1 ? b : 0)), +gadgets.bottles.every((b) => b >= 1))]);
  if (own.whatsapp) rows.push(['WhatsApp', gadgets.chat.size ? `${gadgets.chat.size} in chat` : gadgets.mail >= 1 ? 'ready' : 'typing...', gadgets.chat.size ? gadgets.chatTime / own.whatsapp.time : gadgets.mail]);
  if (own.petals) rows.push(['Petals', gadgets.petals >= 1 ? 'ready' : 'growing', gadgets.petals]);
  if (own.cactus) rows.push(['Cactus', gadgets.needles <= 0 ? 'ready' : 'growing', 1 - Math.max(0, gadgets.needles) / own.cactus.wait]);
  if (own.dynamo) { const k = gadgets.whirr(Math.hypot(player.vx, player.vz)); rows.push(['Dynamo', `+${Math.round(k * 100)}%`, k / own.dynamo.most]); }
  const { tricks } = gadgets, { traits } = build.stats;
  // These only show up while they do something.
  if (tricks.links) rows.push(['Daisy Chain', `x${tricks.links}`, tricks.linkTime / own.garland.time]);
  if (tricks.hot > 0 && traits.glove) rows.push(['Golden Glove', `+${Math.round(traits.glove * 100)}%`, tricks.hot / 4]);
  if (tricks.wind > 0) rows.push(['Second Wind', `+${Math.round(tricks.breeze * 100)}%`, tricks.wind / 3]);
  if (tricks.raging) rows.push(['Rage Sap', `+${Math.round(traits.rage * 100)}%`, 1]);
  if (own.spring) rows.push(['Second Spring', 'ready', 1]);
  for (const id of build.boosts) rows.push([BOOSTS[id].name, BOOSTS[id].note, 1]);
  if (build.level('scarf')) rows.push(['Torn Scarf', 'parry x3', 1]);
  show('gear', rows.map((r) => `${r[0]}|${r[1]}|${Math.round(r[2] * 20) / 20}`).join(';'), (v) => {
    $('gear').replaceChildren(...(v ? v.split(';') : []).map((row) => {
      const [name, note, full] = row.split('|'), li = document.createElement('li'), bar = document.createElement('i');
      bar.style.transform = `scaleX(${full})`; li.classList.toggle('on', full === '1');
      li.append(bar, name, Object.assign(document.createElement('b'), { textContent: note }));
      return li;
    }));
  });
}

/** Versus: what you're waiting for, if anything. */
function waitingFor() {
  const { phase } = versus, away = [...coop.members.values()].filter((m) => m.state === 'garden').length;
  if (phase === 'gather') return 'Waiting for your friends to jump in';
  if (phase === 'intro') return `Get ready. ${Math.max(1, Math.ceil(RULES.countdown - versus.clock))}`;
  if (phase === 'garden') return away ? `Waiting for ${away} in The Garden` : '';
  if (phase === 'fight' && status === 'out') { const m = watched(); return !versus.playing ? "You're in from the next round" : m ? `You're out. Watching ${m.name}` : "You're out until the next round"; }
  return versus.wilting ? 'Everybody is wilting. Finish it!' : '';
}
let helping = null; // the friend you are getting back up
/** What only matters with friends around. */
function showCrew() {
  if (mode === 'versus') { helping = null; show('help', waitingFor(), (v) => { $('help').hidden = !v; $('helptext').textContent = v; }); show('helped', 0, () => { $('helpbar').hidden = true; }); return; }
  const mates = [...coop.members.values()];
  const near = status === 'up' ? mates.find((m) => m.state === 'down' && Math.hypot(m.body.x - player.x, m.body.y - player.y, m.body.z - player.z) < REVIVE.reach) : null;
  if (helping?.state === 'up' && status === 'up') earned(closet.add('revives')); // you stood next to them until they were
  helping = near;
  const away = coop.running && battle.phase === 'calm' ? mates.filter((m) => m.state === 'garden').length : 0;
  const watching = coop.running && battle.phase === 'calm' ? mates.find((m) => m.now?.c) : null;
  const text = !coop.running ? '' : status === 'down' ? (revive > 0 ? 'Hold on, help is here' : `You're down! A friend has to stand next to you. ${Math.ceil(bleed)}`)
    : status === 'out' ? (battle.dream.phase ? "You're out until this is over" : "You're out until the next wave") : near ? `Stay close to get ${near.name} up` : away ? `Waiting for ${away === 1 ? mates.find((m) => m.state === 'garden').name : `${away} friends`} in the Garden` : watching ? `${watching.name} is still growing` : '';
  show('help', text, (v) => { $('help').hidden = !v; $('helptext').textContent = v; });
  show('helped', Math.round((status === 'down' ? revive : near?.revive ?? 0) * 40) / 40, (v) => { $('helpbar').hidden = !v; $('helpbar').firstElementChild.style.transform = `scaleX(${v})`; });
}

const marks = Array.from({ length: 4 }, () => { const m = document.createElement('i'); $('marks').append(m); return m; });
const spot = new THREE.Vector3();
/** The score, who is still standing, and who got whom. */
function showMatch() {
  for (const team of [0, 1]) {
    const [left, all] = versus.count(team);
    show(`score${team}`, versus.score[team], (v) => { $(`score${team}`).textContent = v; });
    show(`pips${team}`, `${left}/${all}`, () => $(`pips${team}`).replaceChildren(...Array.from({ length: all }, (_, i) => Object.assign(document.createElement('i'), { className: (team ? i < left : i >= all - left) ? '' : 'gone' }))));
  }
  const left = Math.ceil(RULES.wilt - versus.clock);
  show('matchround', versus.wilting ? 'WILTING!' : versus.phase === 'fight' && left <= 15 ? `Wilting in ${left}` : versus.round ? `Round ${versus.round}` : 'Versus', (v) => { $('matchround').textContent = v; });
  show('feed', versus.feed.map((f) => `${f.by ?? ''}|${f.team ?? ''}|${f.who}|${f.whose}`).join(';'), () => $('feed').replaceChildren(...versus.feed.map((f) => {
    const li = document.createElement('li'), name = (text, team) => { const b = document.createElement('b'); b.textContent = text; b.style.setProperty('--own', TEAMS[team].colour); return b; };
    li.append(...(f.by ? [name(f.by, f.team), ' uprooted ', name(f.who, f.whose)] : [name(f.who, f.whose), ' wilted']));
    return li;
  })));
  point(versus.phase === 'fight' && versus.clock > RULES.seek && status === 'up' ? versus.side.list.slice(0, marks.length) : []);
}
function showBattle() {
  const { dream } = battle, asleep = dream.inside;
  const story = battle.tale, showing = !!story && !battle.scene.holds;
  show('story', !!story, (v) => $('hud').classList.toggle('story', v));
  show('bare', bare(), (v) => $('hud').classList.toggle('bare', v));
  show('wave', story ? -1 - story.n : asleep ? 0 : battle.duel ? -1 : battle.wave, (v) => {
    $('wave').textContent = v < 0 ? battle.heading : v ? `WAVE ${v}` : 'WAVE ???';
    $('track').replaceChildren(...(v < 0 ? [] : waveTrack(v)).map((className) => Object.assign(document.createElement('li'), { className })));
  });
  show('film', dream.holds, (v) => $('hud').classList.toggle('film', v));
  const { scene: act } = battle;
  show('scene', act.holds, (v) => $('hud').classList.toggle('scene', v));
  show('scenename', act.name ? `${act.name.big}|${act.name.small}` : '', (v) => { $('scenename').hidden = !v; if (v) [$('scenename').firstElementChild.textContent, $('scenename').lastElementChild.textContent] = v.split('|'); });
  show('sceneline', act.script?.line !== undefined ? act.script.line : act.room ? opening.line : act.holds ? battle.boss?.saying ?? '' : '', (v) => { $('sceneline').textContent = v; });
  show('join', peeking(), (v) => { $('join').hidden = !v; if (v) $('join').textContent = hands === 'touch' ? 'Tap to join in' : hands === 'pad' ? `Press ${buttonName('jump', pad.brand)} to join in` : 'Click to join in'; });
  show('skip', act.skippable && !peeking() ? (act.script.input && hands === 'pad' ? ['slide'] : ['jump', 'punch']).filter(canPress).map(keyLabel)[0] ?? '' : '', (v) => { $('skip').hidden = !v; $('skip').firstElementChild.textContent = v; });
  show('dream', asleep, (v) => $('hud').classList.toggle('dream', v));
  show('saying', (showing && story.text) || dream.voice.text || battle.boss?.saying || (battle.events.lineLeft > 0 ? battle.events.line : ''), (v) => { $('subtitle').textContent = v; });
  show('shouting', /[A-Z]{3}/.test(dream.voice.text), (v) => $('subtitle').classList.toggle('loud', v));
  const near = battle.events.near, key = canPress('punch') ? keyLabel('punch') : 'Punch';
  const close = showing && !helpless() ? story.near : null;
  const doing = close ? { press: 'Smash it', free: 'Let them go' }[close.what] : dream.near ? 'Touch it' : near ? { bell: 'Ring the bell and start the wave', pull: 'Punch it', take: 'Take it', gun: `Buy it for ${near.id && weapon[near.id].price} max health` }[near.what] : '';
  show('prompt', doing && `${key}|${doing}`, (v) => { $('prompt').hidden = !v; if (v) [$('prompt').firstElementChild.textContent, $('prompt').lastElementChild.textContent] = v.split('|'); });
  show('goal', showing && !story.over ? `${story.goal}|${story.now?.hint ? HINTS[story.now.hint]() : ''}` : '|', (v) => { const [what, how] = v.split('|'); $('goal').hidden = !what; $('goaltext').textContent = what; $('goalhint').textContent = how; });
  show('goaldone', showing ? Math.round((story.progress ?? -1) * 200) / 200 : -1, (v) => { $('goalbar').parentElement.hidden = v < 0; $('goalbar').style.transform = `scaleX(${Math.max(0, v)})`; });
  show('left', story ? (story.now?.fight && battle.left ? `${battle.left} left` : '') : battle.phase === 'fight' ? `${battle.left} left` : battle.phase === 'calm' ? 'Get ready' : battle.phase === 'event' ? 'Between waves' : battle.left && battle.phase === 'boss' ? `${battle.left} left` : '', (v) => { $('left').textContent = v; });
  const { boss } = battle;
  show('boss', !!boss && !boss.resting && boss.state !== 'gone' && (boss.state !== 'intro' || boss.clock > 5.8), (v) => { $('boss').hidden = !v; });
  show('bosskind', boss ? map.boss : null, (v) => { if (v) { $('bossname').textContent = BOSSES[v].name; $('bossline').textContent = battle.tale?.here.line ?? BOSSES[v].line; } $('boss').dataset.kind = v; });
  if (boss) show('bosshealth', boss.health / boss.maxHealth, (v) => { $('bosshealth').style.transform = $('bosslost').style.transform = `scaleX(${v})`; });
  showEvent(near);
  // Point out the last few, so nobody has to search the map for them.
  point(story ? (showing ? story.marks.slice(0, marks.length).map(([x, y, z]) => ({ body: { x, y, z } })) : []) : battle.events.on ? eventMarks() : battle.queue.length || battle.list.length > 3 ? [] : battle.list);
}
/** The break between two waves: what is on, what is in front of you, and what it costs. */
function showEvent(near) {
  const { events } = battle, board = events.board, b = build;
  show('event', board ? `${board.name}|${board.text}|${board.seconds ?? ''}` : '', (v) => { $('event').hidden = !v; if (v) [$('eventname').textContent, $('eventtext').textContent, $('eventtime').textContent] = v.split('|'); });
  if (board) {
    show('eventleft', Math.round(board.left * 200) / 200, (v) => { $('eventleft').style.transform = `scaleX(${v})`; });
    show('eventdone', board.full === null || board.seconds === null ? -1 : Math.round(board.full * 100) / 100, (v) => { $('eventdone').parentElement.hidden = v < 0; $('eventdone').style.transform = `scaleX(${Math.max(0, v)})`; });
  }
  const w = near?.id ? weapon[near.id] : null, price = near?.what === 'gun' ? w.price : 0;
  show('offer', w ? `${w.id}|${b.paid}|${b.loadout}` : '', (v) => {
    $('offer').hidden = !v;
    if (!v) return;
    const el = (tag, text, className = '') => Object.assign(document.createElement(tag), { textContent: text, className }), facts = document.createElement('dl');
    for (const f of [...b.compareSwap(w.id), ...(price ? [{ name: 'Max health', now: b.stats.maxHealth, next: b.stats.maxHealth - price }] : [])]) { const dd = el('dd', `${f.now} \u25b8 `); dd.append(el('b', `${f.next}`)); facts.append(el('dt', f.name), dd); }
    const asleep = b.asleep(w.id);
    $('offer').replaceChildren(el('h3', w.name), el('p', w.text), facts, el('p', `Replaces your ${weapon[b.loadout[w.slot]].name}.${asleep.length ? ` No use here: ${asleep.join(', ')}.` : ''}`, 'asleep'));
  });
  priceTags(events, !!w);
}
const tags = [0, 1, 2].map(() => { const t = Object.assign(document.createElement('span'), { className: 'pricetag' }); $('tags').append(t); return t; });
/** Prices, floating over what Morel sells. */
/** reading: the paper about a gun is up, so the prices that would hang in front of it are put away. */
function priceTags(events, reading) {
  const edge = innerWidth - (reading ? 470 * document.documentElement.style.getPropertyValue('--ui') : 0), x = () => ((spot.x + 1) / 2) * innerWidth;
  const shop = events.live && events.kind === 'shop';
  tags.forEach((t, n) => {
    const id = shop && n !== events.sold && !events.done ? events.data.stock[n] : null;
    if (id) { const at = onStall(events.data.at, STALL.guns[n]); spot.set(at.x, at.y + 2.05, at.z); }
    const far = id ? spot.distanceTo(camera.position) : 0;
    if (id) spot.project(camera);
    t.hidden = !id || spot.z > 1 || far > 24 || x() > edge;
    if (t.hidden) return;
    const text = `${weapon[id].name}: ${weapon[id].price}`;
    if (t.textContent !== text) t.textContent = text;
    t.style.transform = `translate(${x()}px,${((1 - spot.y) / 2) * innerHeight}px) translate(-50%,-100%)`;
  });
}
/** What the arrows point at during an event. */
function eventMarks() {
  const { events } = battle, at = ([x, y, z]) => ({ body: { x, y: y - 1.2, z } });
  if (events.kind === 'daisies') return events.list.slice(0, marks.length);
  if (events.kind === 'rings') return events.data.rings.slice(events.passed, events.passed + 1).map(at);
  if (events.kind === 'pinata') return events.targets;
  return events.done ? [] : [{ body: { x: events.data.at[0], y: events.data.at[1] + 0.6, z: events.data.at[2] } }];
}
/** Marks over these, or on the edge of the screen in their direction. */
function point(last) {
  marks.forEach((m, i) => {
    m.hidden = !last[i];
    if (!last[i]) return;
    const b = last[i].body;
    spot.set(b.x, b.y + 2.6, b.z).applyMatrix4(camera.matrixWorldInverse);
    const behind = spot.z > 0;
    spot.applyMatrix4(camera.projectionMatrix);
    let x = behind ? -spot.x : spot.x, y = behind ? -1 : spot.y;
    if (behind) x = Math.sign(x || 1) * 0.94;
    x = Math.max(-0.94, Math.min(0.94, x)); y = Math.max(-0.8, Math.min(0.85, y));
    m.style.transform = `translate(${((x + 1) / 2) * innerWidth}px,${((1 - y) / 2) * innerHeight}px)`;
  });
}

/** Tells the band what is going on. */
function conduct() {
  const { boss } = battle, met = battle.map?.boss === 'gardener' && boss && (boss.state !== 'intro' || boss.clock > 5.8);
  tune = cueFor({ silence: snap.on || (battle.grudge && !met), garden: gardening || (boss?.state === 'sunset' && boss.clock > 2) || (map.boss === 'gardener' && battle.made) || (map.boss === 'gardener' && !!boss && !boss.alive && boss.sits) || (!!battle.scene.room && (playing || coop.running)), menu: !playing && !started, paused: !playing && !coop.running, waves: mode !== 'practice', wave: battle.tale ? 1 + (tale.n - 1) * GARDEN_EVERY : versus.on ? 1 + versus.round : battle.wave, phase: versus.on ? versus.phase : battle.events.racing || tale.busy ? 'fight' : battle.phase, hush: battle.dream.hush, arena: map.boss, boss: battle.boss, alive: Math.max(scooter.on ? scooter.steps : 0, versus.on ? (versus.wilting ? 9 : 1) : battle.tale?.track ? 9 : battle.list.length), // a wild ride gets wild music
     out: mode !== 'practice' && helpless() && status !== 'garden' }, tune);
  setMusic(tune);
}
const between = new Between();
/** How far the picture is from the last step to the next one, 0 to 1. */
const partly = () => Math.min(1, leftover / STEP);
/** Draws things a little way between their last two steps, so they move as evenly as you do. */
const smoothly = (draw) => between.show(partly(), draw);
/** Everything that moves in steps, besides you. */
function moving() {
  const list = [arsenal, scooter, gadgets, gadgets.tricks];
  if (battle.scene.room === opening.scene) list.push([opening, ['now']]);
  if (mode === 'practice') return [...list, ...targets.list.map((t) => t.body)];
  if (coop.running || versus.on) list.push(...crew.kits);
  if (mode === 'waves') list.push(...battle.moving); else for (const b of versus.bots) list.push(b.body, [b, ['yaw', 'pitch']]);
  return list;
}
function advance(dt) {
  coop.frame(dt);
  conduct();
  const { running } = coop, live = playing || running; // a fight with friends goes on behind the menu and the Garden
  if (playing && freeze > 0) { // everything holds still, but you can already look around
    freeze -= dt; parryFlash -= dt;
    if (freeze > 0) { placeCamera(0); return; }
    dt = -freeze; freeze = 0;
  }
  parryFlash = running ? Math.max(0, parryFlash - dt) : 0;
  time += dt;
  snap.step(dt);
  if (snap.on || !battle.grudge) whistle.stop(); else whistle.step(dt);
  if (gardening) { garden.update(dt); if (!running) return; } // the fight stands still
  if (live) {
    leftover += dt;
    while (leftover >= STEP && (playing || coop.running) && freeze <= 0) {
      if (leftover < STEP * 2) between.keep(moving());
      simulate(STEP); leftover -= STEP;
    }
    if (leftover >= STEP) between.clear(); // everything froze halfway
    if (!playing && !coop.running) { leftover = 0; return; } // the run just ended
    placeCamera(dt);
    if (battle.scene.room) smoothly(() => (battle.scene.script.update ?? ((d) => opening.update(d)))(dt));
    smoothly(() => watchFall(dt));
    if (!helpless() && !holding() && !versus.frozen) updateGun(dt);
    smoothly(() => {
      if (mode !== 'practice') {
        if (mode === 'waves') battle.update(dt, time);
        if (running || versus.on) crew.update(dt, time, versus.on ? versus.others : coop.members, camera);
        if (!helpless() && !film) gadgetView.update(dt, gadgets, { x: camera.position.x, y: camera.position.y - eye - stepSmooth, z: camera.position.z }, yaw, 1, pitch); else gadgetView.clear();
        gadgetView.group.visible = !aiming.scoped; // or a floating bottle fills the scope
      } else targets.update(dt, time, player);
      lookAlong();
      arsenalView.update(dt, running || versus.on ? { shots: [arsenal, ...crew.kits].flatMap((k) => k.shots), fields: [arsenal, ...crew.kits].flatMap((k) => k.fields), hook: arsenal.hook } : arsenal, vineStart());
      updateHud(dt);
    });
  } else { // slow fly-around behind the menu
    camera.position.set(Math.sin(time * 0.08) * 78, 34, Math.cos(time * 0.08) * 78);
    camera.lookAt(0, 0, 0);
    figure.root.visible = false;
    backdrop.sky.position.copy(camera.position);
    if (mode === 'practice') targets.update(dt, time, camera.position);
  }
  if (!playing && !gardening) { // the pictures in the menu
    if (recap.on) recap.update(dt, time);
    else if (tabs.current === 'play') { portrait.figure.update(portrait.body, { yaw: Math.PI + 0.25 + Math.sin(time * 0.5) * 0.5, gun }, dt, time); poster.update(dt, time); }
    if (tabs.current === 'index') bestiary.update(dt, time);
    if (tabs.current === 'wardrobe') wardrobeTab.update(dt, time);
  }
  if (live || mode === 'practice') { effects.update(dt); nukeView.update(dt); } // a paused run stands still
  if (arena.update(time)) backdrop.sun.shadow.needsUpdate = true;
  const gloom = mode === 'waves' && battle.map === map ? battle.boss?.gloom ?? (map.boss === 'reaper' ? 0.25 : map.boss === 'hunger' ? 0.5 : battle.grudge && !map.dream ? 0.34 + 0.16 * battle.wild.grown : 0) : 0; // and it stays rather dark until you have settled it with the gardener
  dusk += (gloom - dusk) * (1 - Math.exp(-dt * 9)); backdrop.setGloom(Math.abs(gloom - dusk) < 0.002 ? (dusk = gloom) : dusk);
  const { evening = 0, warmth = 0 } = (battle.map === map && battle.boss) || (map.boss === 'gardener' && battle.made ? { evening: 0.35, warmth: 0.8 } : {}); backdrop.setEvening(warmth, evening);
  const { grown, flowers } = mode === 'waves' && battle.map === map ? battle.wild : { grown: 0, flowers: 0 }; overgrowth.update(map, { grown, flowers }); arena.tint(grown * (1 - flowers * 0.45));
  taleView.update(battle.tale, live ? dt : 0, time);
  if (live && battle.tale && map.hall && !battle.scene.holds && (clank -= dt) < 0) { clank = 2.6 + Math.random() * 2.4; play('machine'); }
  backdrop.update(time, camera.position);
}
/** Draws a little scene onto a canvas in the menu, with the same pixels as the game. data-w and data-h: its size. */
function drawPicture(what, eyes, canvas) {
  const size = renderer.getSize(new THREE.Vector2());
  const fit = Math.min(1, size.x / canvas.dataset.w, size.y / canvas.dataset.h); // it can't be bigger than the screen
  const w = Math.floor(canvas.dataset.w * fit), h = Math.floor(canvas.dataset.h * fit);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  eyes.aspect = w / h; eyes.updateProjectionMatrix();
  screen.target.viewport.set(0, 0, w, h); screen.target.scissor.set(0, 0, w, h); screen.target.scissorTest = true;
  screen.setScope(0);
  screen.begin();
  renderer.render(what, eyes);
  screen.end();
  screen.target.viewport.set(0, 0, size.x, size.y); screen.target.scissor.copy(screen.target.viewport); screen.target.scissorTest = false;
  canvas.getContext('2d').drawImage(renderer.domElement, 0, size.y - h, w, h, 0, 0, w, h);
}
const calmly = matchMedia('(prefers-reduced-motion: reduce)').matches;
function render() {
  if (playing && parryFlash > 0) {
    const v = spark.clone().project(camera), on = v.z < 1;
    screen.setImpact(parryFlash > PARRY.stop - 0.035 ? 2 : 1, on ? Math.max(0.25, Math.min(0.75, (v.x + 1) / 2)) : 0.5, on ? Math.max(0.25, Math.min(0.75, (v.y + 1) / 2)) : 0.5);
  } else screen.setImpact(0);
  screen.setScope(playing && aiming.scoped ? Math.min(1, (aiming.time - 0.75) * 4) : 0);
  if (garden.inside) { screen.begin(); renderer.render(garden.garage.scene, garden.garage.camera); renderer.clearDepth(); renderer.render(garden.corner.scene, garden.corner.camera); screen.end(); return; }
  if (battle.scene.room && film && (playing || coop.running)) { screen.begin(); renderer.render(battle.scene.room, camera); screen.end(); return; } // a scene with a room of its own
  const inMenu = !playing && !gardening && tabs.current === 'play' && !recap.on;
  if (inMenu && ++posterFrame % 3 === 0) drawPicture(poster.scene, poster.camera, $('poster'));
  screen.setMood({ sad: battle.dream.sad, glitch: battle.dream.glitch, buzz: calmly ? 0 : scooter.wild, faint: film?.faint, clock: time });
  screen.begin();
  renderer.render(scene, camera);
  if (playing && mode !== 'practice' && gadgets.own.fireflies && !helpless() && !film) screen.trace(scene, camera);
  if ((playing || gardening) && !helpless() && !film && !aiming.scoped && pulled < 0.25) { renderer.clearDepth(); renderer.render(handScene, handCamera); }
  if (inMenu) { // your character, standing between the menu and the map
    const { stand } = portrait;
    stand.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.12, 0, innerWidth, innerHeight);
    renderer.clearDepth(); renderer.render(portrait.scene, stand);
  }
  screen.end();
  screen.setMood();
}

let last = performance.now();
function tick(now) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  useHands(dt); keepUp(dt);
  advance(dt);
}
renderer.setAnimationLoop((now) => { tick(now); render(); });

let seed = '';
try { seed = decodeURIComponent(location.hash.slice(1)).slice(0, 40); } catch { /* bad link, use a random map */ }
loadMap(seed || randomSeedName());
battle.view.prepare(getReady);
addEventListener('hashchange', () => { let s = ''; try { s = decodeURIComponent(location.hash.slice(1)).slice(0, 40); } catch { /* ignore */ } if (s && s !== map.seed) loadMap(s); });
$('version').textContent = `Version ${document.querySelector('meta[name="version"]').content}`;
for (const b of document.querySelectorAll('#modes button')) b.disabled = false;
showDaily();
$('play').firstElementChild.textContent = 'Survive the waves';
prepareSounds();
prepareMusic();
for (const e of ['pointerdown', 'keydown']) addEventListener(e, wakeAudio, { once: true }); // no sound is allowed before the first click

// Handy in the browser console while testing.
window.oopsie = {
  get state() { return { mode, battle, burning, map, player, yaw, pitch, health, popped, oopsies, gun, ammo: [...ammo], playing, fist, freeze, targets: targets.list }; },
  look(y, p) { yaw = y; pitch = p; },
  place(x, y, z) { Object.assign(player, { x, y, z, vx: 0, vy: 0, vz: 0, grounded: false }); Object.assign(previous, { x, y, z }); },
  begin(what, ...how) { wanted = null; begin[what](...how); setPlaying(true); }, // without needing the mouse
  jumpIn() { setPlaying(true); }, pause() { setPlaying(false); }, // the same as clicking Resume
  setHealth(v) { health = v; },
  get hands() { return hands; }, setHands, pad, touch, assist, walker, keypad, walk,
  hold(...codes) { keys.clear(); codes.forEach((c) => keys.add(c)); },
  trigger(on) { firing = firePressed = on; },
  swapGun, wield, reload, aiming, settings, press, release, defeated, progress, tabs,
  get build() { return build; }, gadgets, arsenal, garden, snap, opening, gadgetView, openGarden, closeGarden, applyBuild, coop, crew, lobby, closet, wardrobeTab, ledger, recap, versus, versusPlate, get status() { return status; },
  knuckles, scooter, tale, taleView, chair, chapters, record, get tune() { return tune; }, get dream() { return battle.dream; }, daily,
  setAmmo(v) { ammo[gun] = v; },
  event(kind) { battle.startEvent(kind); }, // starts one from events.js right away
  arm(id) { build.swap(id); applyBuild(); guns.forEach((g, i) => { ammo[i] = g.clip; }); }, // takes any weapon from guns.js
  stopLoop() { renderer.setAnimationLoop(null); }, tick(dt) { last = 0; tick(dt * 1000); },
  advance, render,
};
