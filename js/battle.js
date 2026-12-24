// Waves mode: sends in the enemies, runs the boss fights and keeps score.
// main.js owns the player and passes in `game`, the few things a battle needs from it.
// With friends there is a `link` to the other computers. The host's (lead.js) runs the fight and tells the rest
// what it does; the others (follow.js) act that out, and tell the host what they hit.
import { Fallout } from './fallout.js';
import { Horde, BLAST } from './enemies.js';
import { HordeView, SHOT_COLOURS } from './enemymodels.js';
import { Demolisher } from './demolisher.js';
import { DemolisherView } from './bossmodel.js';
import { GARDEN_EVERY, GRUDGE_WAVE, growth, waveSpec, waveEnemies, waveTheme, pickBoss, WILD, CROWD, summons, BOSS_EVERY } from './waves.js';
import { buildLavaPit } from './lavapit.js';
import { Devourer } from './devourer.js';
import { DevourerView } from './devourermodel.js';
import { buildAcidWell } from './acidwell.js';
import { Landlord } from './landlord.js';
import { LandlordView } from './landlordmodel.js';
import { buildBackyard } from './backyard.js';
import { Overseer } from './overseer.js';
import { OverseerView } from './overseermodel.js';
import { buildObservatory } from './observatory.js';
import { Toelicker } from './toelicker.js';
import { ToelickerView } from './toelickermodel.js';
import { buildFootbath } from './footbath.js';
import { Sole } from './sole.js';
import { SoleView } from './solemodel.js';
import { buildStomach } from './stomach.js';
import { Reaper } from './reaper.js';
import { ReaperView } from './reapermodel.js';
import { buildGraveyard } from './graveyard.js';
import { Oopsie } from './oopsie.js';
import { OopsieView } from './oopsiemodel.js';
import { Nightmare, NIGHTMARE, TOLD, corrupt } from './nightmare.js';
import { NightmareView } from './nightmareview.js';
import { generateMap } from './mapgen.js';
import { randomSeedName } from './rng.js';
import { pushPlayer, boostPlayer } from './player.js';
import { Nav } from './nav.js';
import { Returned, PARRY } from './punch.js';
import { traceable } from './retro.js';
import { Cutscene } from './cutscene.js';
import { Entrances } from './entrances.js';
import { Events } from './events.js';
import { EventView } from './eventview.js';
import { TEMPER, Temper } from './gardener.js';
import { Grudge } from './grudge.js';
import { dreadOf } from './dread.js';
import { Echo } from './whistle.js';
import { GrudgeView } from './grudgemodel.js';
import { buildAllotment } from './allotment.js';
import { Hunger } from './hunger.js';
import { HungerView } from './hungermodel.js';
import { buildLarder } from './larder.js';
import { mightOf } from './campaign.js';

const CALM = 4;          // seconds between waves
const NOBODY_CAME = { says: 4, leaves: 8 }; // seconds in a boss's arena, when there is no boss
const FADE = 0.45;       // seconds to go dark before moving to another arena
const BLAST_ON_ENEMIES = 75;
const GORE = {
  zoomy: ['#f2c230', '#d0303a', '#f4efe4'], shooty: ['#8458c8', '#8d8aa0', '#1a1522'],
  shieldy: ['#8d8aa0', '#d0303a', '#7dff3a'], explody: ['#ff7a2a', '#ffd23f', '#1a1522'],
  floaty: ['#3f8cff', '#8e1622', '#f4efe4'], spinny: ['#12d0b0', '#8d8aa0', '#1a1522'],
  splitty: ['#ff5fa8', '#8e1622', '#f4efe4'], seeky: ['#9be021', '#8d8aa0', '#1a1522'],
  stompy: ['#5a50e8', '#8e1622', '#8d8aa0'], yoinky: ['#d08a30', '#8e1622', '#8d8aa0'], snipey: ['#a8ad5c', '#ff2a2a', '#1a1522'],
  healy: ['#eaf2e6', '#5dffb0', '#8e1622'], sneaky: ['#4a3672', '#e8e0ff', '#1a1522'], bony: ['#e0d4b8', '#b8a888', '#8fe8ff'],
};
const EMBERS = ['#ff5a1f', '#ffd23f', '#3a1a1c'];
/** What flies up out of each kind of sea. */
export const SPLASH = { lava: EMBERS, acid: ['#7dff2a', '#d8ff5a', '#1c3a12'], tar: ['#ffb648', '#5a3a1c', '#171017'], storm: ['#b98aff', '#f2e8ff', '#3a2266'], bath: ['#8ff0dc', '#ffffff', '#ff8fb4'], mist: ['#8fe8ff', '#e8fbff', '#22405a'], belly: ['#a8ff4a', '#e8ffb0', '#8a1a30'], pond: ['#5fae2e', '#c8f07a', '#2a1c12'], larder: ['#8a1418', '#d8a080', '#1a0a0a'], vault: ['#8a6aa0', '#ffb648', '#171225'], office: ['#fffbe0', '#dcd6bc', '#8a846e'], bin: ['#ececa8', '#98984a', '#34381f'], update: ['#ffffff', '#d0cce2', '#8a86a8'], dawn: ['#fff0b8', '#e88060', '#5a2a4e'] };
const RUBBLE = ['#77748a', '#5b586e', '#3b3849', '#8d86a8'];
const ROT = ['#c41826', '#15121b', '#ece6d8'];
const PLATES = ['#8d8aa0', '#5b586e', '#ffb13d'];
// Everything that differs between the bosses. Which ones can turn up is in waves.js.
const SAVOUR = 4.5; // seconds between beating a boss from the Index and the menu
export const BOSSES = {
  demolisher: { name: 'THE DEMOLISHER', line: 'An unfortunate amount of machinery.', sign: 'Something is down there', beaten: 'DEMOLISHED', Fight: Demolisher, View: DemolisherView, arena: buildLavaPit },
  devourer: { name: 'THE DEVOURER', line: 'It has already eaten the stairs.', sign: 'Something is hungry', beaten: 'INDIGESTION', Fight: Devourer, View: DevourerView, arena: buildAcidWell },
  landlord: { name: 'THE LANDLORD', line: 'You are behind on the rent.', sign: 'That house was not there before', beaten: 'EVICTED', Fight: Landlord, View: LandlordView, arena: buildBackyard },
  overseer: { name: 'THE OVERSEER', line: 'It saw what you did.', sign: 'Something is watching', beaten: 'LIGHTS OUT', Fight: Overseer, View: OverseerView, arena: buildObservatory },
  toelicker: { name: 'THE TOELICKER', line: 'Shoes will not save you.', sign: 'Keep your socks on', beaten: 'TONGUE-TIED', Fight: Toelicker, View: ToelickerView, arena: buildFootbath, next: 'sole' },
  // What is inside the Toelicker. It never takes a wave's turn either: you get in by beating it. Beating this one counts as beating the Toelicker.
  sole: { name: 'THE SOLE', line: 'Its soul. It was always going to be a foot.', sign: 'You are not out of it yet', beaten: 'DEFEETED', Fight: Sole, View: SoleView, arena: buildStomach, of: 'toelicker' },
  reaper: { name: 'THE REAPER', line: 'You are late for your appointment.', sign: 'Someone is checking a list', beaten: 'RESCHEDULED', Fight: Reaper, View: ReaperView, arena: buildGraveyard },
  // Only for whoever wouldn't leave him alone, at GRUDGE_WAVE. almost: what it says the first time he goes down.
  gardener: { name: 'THE GARDENER', line: 'He told you to stop.', sign: 'You know who it is', beaten: 'UPROOTED', almost: 'PRUNED', Fight: Grudge, View: GrudgeView, arena: buildAllotment },
  // Only for whoever knows his map code, on the first boss wave. See SUMMONS in waves.js.
  hunger: { name: 'THE HUNGER', line: 'It has not eaten since you were planted.', sign: 'Something can hear you', beaten: 'STARVED', Fight: Hunger, View: HungerView, arena: buildLarder },
  // The secret one never takes a wave's turn: nightmare.js brings it in, and makes its arena out of the map you are on.
  oopsie: { name: 'THE OOPSIE', line: 'It grew here first.', beaten: 'FORGIVEN', Fight: Oopsie, View: OopsieView, arena: () => corrupt(generateMap('Oopsie')) },
};

/** Stands in for a player nothing can touch: knocked out, or still in the Garden. */
const NOBODY = () => ({ x: 1e5, y: 1e5, z: 1e5, vx: 0, vy: 0, vz: 0, height: 1.8, grounded: false });

export class Battle {
  /** game: { player, struck(target, damage, crit, at, by), nuked(health): your nuclear bomb got somebody, defeated(kind, yours, at, id), hurt, heal, shake, play, announce, title, fade, enter, cleared(wave), dice(what, wave), fixed(), reached(wave) } */
  constructor(scene, tiles, effects, game) {
    this.effects = effects; this.game = game;
    this.view = new HordeView(scene); this.bossViews = Object.fromEntries(Object.entries(BOSSES).map(([kind, b]) => [kind, new b.View(scene, tiles)]));
    for (const [kind, view] of Object.entries(this.bossViews)) if (kind !== 'oopsie') traceable(view); // he is meant to vanish
    this.on = false; this.duel = null; this.horde = null; this.boss = null; this.returned = new Returned();
    this.dream = new Nightmare(this, game); this.dreamView = new NightmareView(scene);
    this.fallout = new Fallout(this);
    this.events = new Events(this, game); this.eventView = new EventView(scene, game.sheet);
    this.grudge = this.made = this.called = false; this.temper = new Temper(); this.echo = new Echo(); // the gardener's: he went away angry, or you made up again
    this.scene = new Cutscene(); this.entrances = new Entrances(this, game, BOSSES);
    this.tale = null;    // the campaign, while you play it: see campaign.js. It decides who arrives and when
    this.link = null;    // to the other computers, when playing with friends
    this.by = 0;         // whose doing it is, while showing something a friend did
    this.apart = false;  // true while doing something that every computer does for itself
    const you = this;
    this.solo = { id: 0, way: 0, get body() { return game.player(); }, get footing() { return you.footing; } };
    // Everything you can see or hear happen. `share` does it here, and on everyone else's screen too.
    this.acts = {
      announce: (text) => game.announce(text),
      title: (big, small) => game.title(big, small),
      sound: (name, at) => game.play(name, at),
      warn: (at, radius, seconds) => effects.warn(at, radius, seconds),
      bits: (at, ...how) => effects.burst(at, ...how),
      boom: (...a) => this.boom(...a),
      fade: (on) => game.fade(on),
      cleared: (wave) => game.cleared?.(wave),
      clear: () => this.wipeShots(),
      enter: (kind, seed) => { this.inside = false; game.enter(kind ? BOSSES[kind].arena() : generateMap(seed)); },
      fell: (id, kind, lava, at, by) => {
        this.kills++;
        game.defeated(kind, !this.link || by === this.link.me, at, id);
        game.play('pop', at);
        effects.burst(at, lava ? EMBERS : GORE[kind], 34, 9, 1.8);
      },
      beaten: (kind, wave) => {
        this.kills++;
        if (kind === 'gardener') { this.grudge = false; this.made = true; }
        game.defeated(BOSSES[kind].of ?? kind, true); game.heal();
        if (this.duel) game.rise();
        game.title(BOSSES[kind].beaten, this.duel ? 'That was all of it' : `Wave ${wave} survived`);
      },
      /** Somebody keeps pressing the gardener. */
      temper: (level) => game.temper?.(level),
      /** And that was once too often. by: who did it. */
      snapped: (by) => { this.grudge = true; game.snapped?.(by === (this.link?.me ?? 0)); },
      /** His tune, from somewhere out there. */
      whistle: () => game.whistle?.(),
      /** It looked beaten. */
      tricked: (kind) => { // it isn't over, so everyone has to be there for what comes next
        game.rise(); game.heal();
        game.title(BOSSES[kind].almost ?? BOSSES[kind].beaten, `${this.duel ? 'That was all of it' : `Wave ${this.wave} survived`}${BOSSES[kind].almost && !this.duel ? '' : '?'}`);
      },
      /** Down you all go, and whoever was out of the fight wakes up in there too. */
      swallowed: () => { this.inside = true; game.rise(); game.heal(); }, // on the way down nothing burns you
      dream: (what, ...args) => { if (!TOLD.has(what)) return; this.phase = 'dream'; this.dream[what](...args); },
      event: (what, ...args) => this.events.hear(what, ...args),
      forgiven: () => {
        this.kills++;
        game.title(BOSSES.oopsie.beaten, 'You can wake up now');
        this.dream.beaten();
        game.defeated('oopsie');
      },
      pop: (at, radius) => { effects.explode(at, radius); effects.burst(at, [...this.sparks, ...PLATES], 40, 15, 3); game.play('boom', at); },
      ring: (at, damage, burn) => {
        this.horde.rings.push({ ...at, r: 0.8, damage, burn: !!burn });
        effects.burst({ x: at.x, y: at.y + 0.2, z: at.z }, RUBBLE, 22, 9, 2);
        const p = game.player();
        game.shake(Math.max(0, 0.5 - Math.hypot(at.x - p.x, at.z - p.z) * 0.02));
      },
      crumble: (n) => {
        const slab = this.map.slabs[n];
        for (let i = 0; i < 12; i++) effects.burst({ x: slab.x + (Math.random() - 0.5) * slab.w, y: slab.y - Math.random() * 3, z: slab.z + (Math.random() - 0.5) * slab.d }, RUBBLE, 9, 12, 5);
        game.play('slam', slab);
      },
    };
    this.api = {
      hurt: (...a) => { game.hurt(...a); this.dream.struck(); },
      spent: (s) => this.link?.spent(s),
      fire: (look, from, dir, damage) => this.horde.fire({ damage }, look, from, dir),
      clash: (boss) => game.struck(boss, PARRY.damage.shots, false, boss.centre()),
      say: (...a) => (this.tale ? this.tale.heckle(a[0]) : this.dream.say(...a)),
      folded: () => this.link?.folded?.(),
      clearShots: () => this.clearShots(),
      shake: (n) => { if (this.entrances.hurried) return; game.shake(n); if (!this.apart) this.link?.shake?.(n); },
      announce: (text) => this.share('announce', text),
      sound: (name, at) => this.share('sound', name, at),
      warn: (...a) => this.share('warn', ...a),
      splash: (at) => this.share('bits', at, this.sparks, 5, 4),
      explosion: (...a) => this.explosion(...a),
      killed: (e) => this.kill(e),
      lost: (e) => { this.share('bits', this.horde.centre(e), EMBERS, 20, 9, 1.6); this.kill(e, true); },
      relocate: (e) => { const s = this.pickSpot(); if (s) { Object.assign(e.body, { x: s.x, y: s.y, z: s.z, vx: 0, vy: 0, vz: 0 }); e.appear = 0.5; e.leap = null; this.arriveAt(s); } },
      ring: (...a) => this.share('ring', ...a),
      geyser: (at) => this.share('bits', at, this.sparks, 24, 20, 5),
      burst: (at, count, speed, size) => this.share('bits', at, this.sparks, count, speed, size),
      pop: (at, radius) => this.share('pop', at, radius),
      unplate: (at) => { this.share('bits', at, PLATES, 22, 13, 4); this.share('bits', at, this.sparks, 12, 9, 2); },
      choked: () => this.share('sound', 'crit'),
      crumble: (slab, forever) => this.share('crumble', this.map.slabs.indexOf(slab), forever),
      minionsLeft: () => this.horde.list.length,
      spit: (from) => {
        const spots = this.map.spots, to = spots[Math.floor(Math.random() * spots.length)];
        const kinds = ['zoomy', 'zoomy', 'explody', 'shooty', 'shieldy'];
        const e = this.horde.add(kinds[Math.floor(Math.random() * kinds.length)], from, this.spec, true);
        this.horde.fling(e, to, 6 + Math.random() * 4);
        this.share('bits', from, EMBERS, 8, 6, 1.5);
      },
      /** One gets up out of the ground. */
      raise: (kind) => { const spot = this.pickSpot(); if (!spot) return; this.horde.add(kind, spot, this.spec); this.arriveAt(spot); },
      /** Whoever brought them is gone, and so are they. */
      dismiss: () => { for (const e of [...this.horde.list]) this.kill(e, true); },
      beaten: () => this.share('tricked', this.spec.bossKind),
      dark: (on) => this.share('fade', on),
      bossDone: () => this.bossBeaten(),
    };
  }

  share(name, ...args) {
    if (this.entrances.muffles(name, args[0])) return;
    if (!this.apart) this.link?.tell(name, args);
    this.acts[name](...args);
  }
  /** Things every computer works out for itself, from the same shots and the same boss. */
  each(work) { this.apart = true; try { work(); } finally { this.apart = false; } }
  /** The players the enemies can go after. */
  get team() { return this.link?.team ?? [this.solo]; }
  /** What to throw for something that shapes the run. On a daily run everyone throws the same on the same wave: see daily.js. */
  dice(what) { return this.game.dice(what, this.wave); }

  // ---------- The run ----------
  /** kind: which boss comes first, if it matters. duel: that boss is all there is, and beating it is the end. */
  start(wave, map, kind = null, duel = false) {
    this.duel = duel ? kind : null;
    if (this.game.fixed()) this.lastBoss = null; // the same bosses for everyone, whoever you met before
    this.inside = false; this.grudge = this.made = false; this.temper.calm(); this.echo.reset();
    this.nextBoss = kind; this.called = wave === 1 && summons(map.seed); // somebody typed his name
    this.on = true; this.events.reset(); this.kills = 0; this.wave = wave; this.startWave = wave; this.cleared = 0;
    this.arrive(map);
    this.calm(1.5);
  }
  /** Level n of the campaign. */
  startTale(tale, n) {
    this.stop();
    Object.assign(this, { on: true, tale, phase: 'tale', kills: 0, wave: n, startWave: 1, cleared: 0, lastBoss: null });
    this.temper.calm(); this.echo.reset();
    this.spec = { ...mightOf(n), burning: 0, bigs: 0, maxAlive: 20 };
    tale.begin(n);
  }
  /** The boss of a level turns up, in the arena you are in. might: how much of it there is. */
  meetBoss(kind, level, might) {
    this.spec.bossKind = kind; this.hunted = null;
    this.boss = new BOSSES[kind].Fight(level, this.map, this.nav, this.api, this.game.player());
    this.boss.maxHealth = this.boss.health *= might;
  }
  /** A friend's computer runs this fight: just get everything ready to follow it. */
  join(map, wave, startWave, { grudge = false, made = false, duel = null } = {}) {
    Object.assign(this, { grudge: !!grudge, made: !!made, called: false, duel: Object.hasOwn(BOSSES, duel ?? '') ? duel : null });
    this.on = true; this.kills = 0; this.wave = wave; this.startWave = startWave; this.cleared = 0; this.phase = 'calm'; this.timer = 0;
    this.arrive(map);
  }
  /** Can the gardener still lose his temper? Only the first time he has you over, in a run from the start. */
  get touchy() { return this.on && this.startWave === 1 && this.wave === GARDEN_EVERY + 1 && this.phase === 'calm' && !this.grudge; }
  /** Somebody pressed him. With friends the host keeps count for everyone. Go too far, and he is waiting for you at GRUDGE_WAVE. */
  poke(now = performance.now() / 1000) {
    if (!this.touchy) return;
    if (this.link?.guest) { this.link.poke(); return; }
    if (!this.temper.poke(now)) return;
    if (this.temper.level < TEMPER.at.length) { this.share('temper', this.temper.level); return; }
    this.timer = Math.max(this.timer, 10); // nothing starts while he looks at you
    this.share('snapped', this.link?.hand ?? this.link?.me ?? 0);
  }
  /** How much has grown over everything, and how much of it is in flower, both from 0 to 1. */
  get wild() { return !this.on || this.map?.dream ? { grown: 0, flowers: 0 } : this.map?.boss === 'gardener' ? { grown: 1, flowers: this.boss?.bloomed ?? (this.made ? 1 : 0) } : this.made ? { grown: 1, flowers: 1 } : { grown: this.grudge ? growth(this.wave) : 0, flowers: 0 }; }
  /** This boss is beaten, but there is another one inside: nothing hurts you until you get there. */
  get spared() { return this.won || (!!this.tale && (this.tale.over || this.tale.won > 0)) || this.inside || !!this.boss?.resting || (!!BOSSES[this.map?.boss]?.next && !!this.boss && !this.boss.alive); }
  /** The fight was all there was, and it is over. */
  get won() { return this.phase === 'won'; }
  /** What stands above a fight. */
  get heading() { return this.tale ? this.tale.level.name.toUpperCase() : this.duel ? 'BOSS FIGHT' : `WAVE ${this.wave}`; }
  stop() {
    this.duel = this.tale = null; this.inside = this.grudge = this.made = false;
    this.on = false; this.phase = null; this.horde = null; this.boss = null; this.queue = []; this.fallout.clear(); this.events.reset(); this.eventView.update(this.events, 0, 0);
    this.view.clear(); for (const v of Object.values(this.bossViews)) v.update(null, 0, 0);
    this.returned.list = []; this.effects.showReturned([]);
    this.dream.clear(); this.dreamView.clear(); this.scene.clear(); this.entrances.met = null;
    this.events.random = Math.random;
    this.game.fade(false); this.game.blackout(false); this.game.white(false);
  }
  clearShots() { this.share('clear'); }
  wipeShots() { this.horde.shots = []; this.horde.embers = []; this.horde.rings = []; this.returned.list = []; this.effects.clearWarnings(); }
  freshArena(kind) { return BOSSES[kind].arena(); }
  /** Called for every new arena. */
  arrive(map) {
    this.events.clear();
    this.map = map;
    this.sparks = map.dream ? ROT : SPLASH[map.sea] ?? EMBERS;
    this.nav = map.nav ??= new Nav(map);
    this.horde = new Horde(map, this.nav, this.api);
    this.horde.follows = !!this.link?.guest;
    this.boss = null; this.queue = []; this.fallout.clear(); this.returned.list = [];
    const p = this.game.player();
    this.footing = { x: p.x, y: p.y, z: p.z };
    this.nav.aimAt(this.nav.locate(p.x, p.y, p.z, 5));
  }
  calm(seconds) { this.phase = 'calm'; this.timer = seconds; }
  begin() {
    const players = this.link?.players ?? 1;
    this.spec = waveSpec(this.wave, players);
    this.game.reached(this.wave);
    if (this.grudge && this.spec.boss && this.wave >= GRUDGE_WAVE) this.nextBoss = 'gardener';
    if (this.called && this.wave === BOSS_EVERY) this.nextBoss = 'hunger';
    this.spec.bossKind = this.spec.boss ? (this.nextBoss ??= pickBoss(this.lastBoss, this.dice('boss'), this.wave)) : null; // the same one again once its arena is there
    if (this.spec.bossKind !== (this.map.boss ?? null)) { this.phase = 'dark'; this.timer = FADE; this.share('fade', true); return; }
    if (this.spec.boss && this.grudge && !['gardener', 'hunger'].includes(this.spec.bossKind)) { // everything is there but the boss
      this.phase = 'nobody'; this.timer = NOBODY_CAME.leaves; this.told = false;
      this.share('title', this.heading, BOSSES[this.spec.bossKind].sign);
      return;
    }
    if (this.spec.boss) {
      this.phase = 'boss';
      this.boss = new BOSSES[this.spec.bossKind].Fight(this.spec.bossLevel, this.map, this.nav, this.api, this.team[0]?.body ?? this.game.player());
      this.boss.maxHealth = this.boss.health *= this.spec.bossHealth;
      this.hunted = null;
      this.share('title', this.heading, BOSSES[this.spec.bossKind].sign);
      return;
    }
    this.phase = 'fight'; this.arrival = 0;
    const theme = waveTheme(this.wave, this.dice('theme'));
    this.queue = waveEnemies(this.wave, this.dice('enemies'), players, theme); this.rolls = this.dice('arrivals');
    if (theme) { this.spec.gap *= theme.gap ?? 1; this.spec.maxAlive = Math.max(this.spec.maxAlive, Math.min(CROWD, Math.round(this.spec.maxAlive * (theme.alive ?? 1)))); }
    this.share('title', `WAVE ${this.wave}`, theme?.name ?? '');
    this.share('sound', 'wave');
    if (this.wave === WILD + 1) this.share('announce', 'NOW THEY MEAN IT');
  }
  waveDone() {
    this.cleared++; this.wave++;
    this.share('sound', 'clear');
    if (!this.grudge && this.dice('nightmare')() < NIGHTMARE.chance) { this.phase = 'dream'; this.dream.share('begin'); } else this.carryOn();
  }
  /** On to the next wave, or the Garden or an event first. */
  carryOn() {
    const done = this.wave - 1;
    this.calm(CALM);
    this.share('cleared', done);
    this.events.random = this.dice('break');
    if (!this.map.boss && !this.grudge && this.events.due(done, done % GARDEN_EVERY !== 0)) this.startEvent();
  }
  /** kind: from EVENTS in events.js, or nothing for a surprise. */
  startEvent(kind) { this.phase = 'event'; this.events.random = this.dice('event'); this.events.begin(kind); }
  eventOver() { this.calm(CALM); }
  /** Straight into the nightmare, from the Index. */
  startNightmare(map) { this.start(1, map, 'oopsie', true); this.nextBoss = null; this.phase = 'dream'; this.dream.begin(true); }
  bossBeaten() {
    if (this.tale) {
      const kind = this.spec.bossKind;
      this.kills++; if (kind !== 'oopsie') this.game.defeated(kind, true);
      this.game.title(kind === 'oopsie' ? 'IT SAID NO' : BOSSES[kind].beaten, '');
      if (kind !== 'oopsie') this.boss = null;
      this.tale.bossDown();
      return;
    }
    if (this.dream.phase) { this.share('forgiven'); return; } // the boss stays: it lies there until you wake up
    const { next, of } = BOSSES[this.spec.bossKind];
    this.boss = null;
    if (next) { this.nextBoss = next; this.share('swallowed'); this.begin(); return; } // that was only the outside
    this.lastBoss = of ?? this.spec.bossKind; this.nextBoss = null;
    this.share('beaten', this.spec.bossKind, this.wave);
    if (this.duel) { this.phase = 'won'; this.timer = SAVOUR; return; } // time to enjoy it
    this.waveDone();
  }
  /** Enemies still to deal with in this wave. */
  get left() { return (this.tale?.now ? this.tale.waiting : 0) + (this.queue?.length ?? 0) + (this.horde?.list.length ?? 0); }

  /** Who the boss is busy with. It turns to someone else now and then, but only between two moves. */
  bossPrey(team) {
    if (team.length === 1) return (this.hunted = team[0]);
    if (!team.includes(this.hunted) || (this.boss.state !== this.bossMood && this.boss.clock < 0.1 && Math.random() < 0.35)) this.hunted = team[Math.floor(Math.random() * team.length)];
    this.bossMood = this.boss.state;
    return this.hunted;
  }

  step(dt, floor) {
    this.entrances.meet(); this.scene.step(dt);
    const player = this.game.player(), yours = this.link?.out || this.scene.holds ? NOBODY() : player; // what can still hit you
    if (player.grounded && !player.support?.hazard) Object.assign(this.footing, { x: player.x, y: player.y, z: player.z });
    this.events.step(dt);
    if (this.link?.guest) {
      if (this.dream.phase) { this.dream.step(dt); if (this.dream.holds) return; }
      this.link.step(dt); this.returned.step(dt, this, this.map.solids, (shot, hit) => this.landReturned(shot, hit)); this.each(() => this.own(dt, yours));
      return;
    }
    this.fallout.step(dt);
    if (this.echo.step(dt, this)) this.share('whistle');
    this.timer -= dt;
    if (this.phase === 'calm' && this.link?.waiting) this.timer = Math.max(this.timer, 2.5);
    if (this.phase === 'calm' && !this.link && this.scene.holds) this.timer = Math.max(this.timer, 1.5); // nothing starts behind a scene's back
    if (this.tale && !this.scene.holds) this.tale.step(dt);
    if (!this.on) return;
    if (this.phase === 'dream') { this.dream.step(dt); if (this.phase !== 'dream' || this.dream.holds) return; }
    if (this.phase === 'calm' && this.timer <= 0) this.begin();
    if (this.won && this.timer <= 0) { this.game.rematchOver(true); return; }
    if (this.phase === 'dark' && this.timer <= 0) {
      this.share('enter', this.spec.bossKind, randomSeedName(this.dice('map')));
      this.share('fade', false);
      this.calm(1);
    }
    if (this.phase === 'nobody') {
      if (!this.told && this.timer < NOBODY_CAME.leaves - NOBODY_CAME.says) { this.told = true; this.share('title', 'But nobody came.', ''); }
      if (this.timer <= 0) { this.lastBoss = this.spec.bossKind; this.nextBoss = null; this.waveDone(); }
    }
    if (this.phase === 'fight') {
      this.arrival -= dt;
      if (this.queue.length && this.arrival <= 0 && this.horde.list.length < this.spec.maxAlive) {
        this.arrival = this.spec.gap;
        for (let i = 0; i < (this.spec.pack || 1) && this.queue.length && this.horde.list.length < this.spec.maxAlive; i++) this.arriveOne();
      }
      if (!this.left && !this.fallout.fires.length) this.waveDone(); // nobody goes home before the smoke clears
    }
    this.returned.step(dt, this, this.map.solids, (shot, hit) => this.landReturned(shot, hit));
    const team = this.team.length ? this.team : [this.solo];
    this.horde.dread = this.phase === 'fight' ? dreadOf(this) : 0;
    this.horde.lead(dt, team, floor);
    if (this.boss) { const prey = this.bossPrey(team); this.boss.crowd = team.map((m) => m.body); this.boss.think(dt, prey.body, prey.footing); }
    this.each(() => this.own(dt, yours));
    this.link?.after();
  }
  /** What every computer does for itself: moves whatever is in the air, and sees what hits its own player. */
  own(dt, player) {
    this.horde.harm(player);
    this.horde.stepShots(dt, player);
    this.horde.bury();
    if (!this.boss) return;
    this.boss.carry?.(dt, player);
    this.boss.harm?.(dt, player, this.footing);
    this.boss.bump(dt, player);
  }
  arriveOne() {
    const spot = this.pickSpot();
    if (!spot) return;
    const kind = this.queue.shift(), burning = this.rolls() < this.spec.burning; // burning or big, never both: one hit would be the end
    const big = this.horde.add(kind, spot, this.spec, burning, !burning && this.rolls() < this.spec.bigs).size > 1;
    if (big) this.queue.pop(); // it takes the place of two
    this.arriveAt(spot);
  }
  arriveAt(spot) { this.share('bits', { x: spot.x, y: spot.y + 0.8, z: spot.z }, ['#ff2e2e', '#ffb13d', '#ffffff'], 16, 6, 1.2); this.share('sound', 'arrive', spot); }
  /** Somewhere free, a fair distance away, that has a way to the player. */
  pickSpot() {
    const team = this.team.length ? this.team : [this.solo], { dist } = this.nav.way(team[Math.floor(Math.random() * team.length)].way);
    const reach = (s) => { const n = this.nav.locate(s.x, s.y, s.z); return n ? dist[n.id] : Infinity; };
    const places = this.tale?.now ? (this.tale.now.spots ?? []).map(([x, y, z]) => ({ x, y, z })) : [...this.map.spots, ...this.map.spawns];
    const free = places.filter((s) => team.every(({ body: p }) => Math.hypot(s.x - p.x, s.z - p.z) > 15) &&
      !this.horde.list.some((e) => Math.hypot(e.body.x - s.x, e.body.z - s.z) < 2) && reach(s) < Infinity);
    const few = Array.from({ length: Math.min(3, free.length) }, () => free[Math.floor(Math.random() * free.length)]);
    return few.sort((a, b) => reach(a) - reach(b))[0]; // the closest of three, so fights start quickly
  }

  // ---------- Harm ----------
  /** by: the enemy that blew up, if any; those hurt other enemies too. */
  explosion(at, radius, by, how = {}) {
    this.share('boom', at, radius, how);
    if (!by || !this.horde) return;
    const middle = { x: at.x, y: at.y + 0.6, z: at.z };
    for (const e of [...this.horde.list]) {
      const c = this.horde.centre(e), far = Math.hypot(c.x - middle.x, c.y - middle.y, c.z - middle.z);
      if (!e.alive || far >= radius) continue;
      this.shove(e, { x: (c.x - middle.x) / (far || 1), y: 0.5, z: (c.z - middle.z) / (far || 1) }, 10);
      this.damage(e, BLAST_ON_ENEMIES);
    }
  }
  /** What an explosion looks like, and what it does to you. */
  boom(at, radius, { damage = 0, burn = false, quiet = false, who, how } = {}) {
    const middle = { x: at.x, y: at.y + 0.6, z: at.z };
    this.effects.explode(middle, radius);
    this.effects.burst(middle, this.sparks, 26, 12, 1.7);
    if (!quiet) this.game.play('boom', at);
    this.game.shake(0.25);
    const p = this.game.player();
    const dx = p.x - middle.x, dy = p.y + 0.9 - middle.y, dz = p.z - middle.z, d = Math.hypot(dx, dy, dz);
    if (damage && d < radius && !this.link?.out) {
      this.game.hurt(damage * (1 - 0.6 * (d / radius)), at, { burn, who, how });
      const push = 13 * (1 - 0.5 * (d / radius)) / (d || 1);
      pushPlayer(p, dx * push, Math.abs(dy) * push + 4, dz * push);
    }
  }
  /** A nuclear bomb went off. */
  scorch(at) { this.fallout.drop(at); }
  kill(e, sunk = false) {
    if (!e.alive) return;
    e.alive = false;
    this.share('fell', e.id, e.kind, e.lava, this.horde.centre(e), sunk ? null : this.link?.hand ?? this.link?.me);
    if (e.bursts && !sunk && !this.fallout.fires.length) this.horde.ember(e);
    if (e.kind === 'explody' && !sunk) this.explosion(e.body, BLAST, e, { damage: e.damage, burn: e.lava, who: 'explody', how: 'blast' });
  }

  // ---------- What the guns need (the practice daisies offer the same) ----------
  get list() { return this.events.on ? [...(this.horde?.list ?? []), ...this.events.list] : this.horde?.list ?? []; }
  /** What a parried shot looks for: every enemy, and a boss small enough to miss. */
  get marks() { return this.boss?.small && this.boss.alive ? [...this.list, this.boss] : this.list; }
  /** The boss itself, for something that hits it wherever it is. Not while it is still arriving. */
  get heart() { const b = this.boss; return b?.alive && b.state !== 'intro' && b.open !== false ? b.worms?.[0] ?? b : null; }
  hit(o, d, far, withShots) {
    const a = this.horde.hit(o, d, far, withShots), b = this.boss?.hit(o, d, a?.t ?? far);
    return this.events.hit(o, d, b?.t ?? a?.t ?? far) ?? b ?? a;
  }
  /** The air blaster went off: some bosses care. */
  airBlast(from, aim) { if (this.link?.guest) this.link.airBlast(from, aim); else this.boss?.airBlast?.(from, aim); }
  centre(t) { if (t.centre) return t.centre(); if (t.boss || t.look) return t; return t !== this.boss ? this.horde.centre(t) : t.place ? t.place({ x: 0, y: 14, z: 7 }) : { x: t.x, y: t.head.y, z: t.z }; }
  damage(t, amount) {
    if (t.event) return this.events.strike(t, amount);
    if (this.link?.guest && !t.look) return this.link.damage(t, amount);
    if (t.boss) return t.boss.damage(amount, t); // one part of a boss
    if (t === this.boss) return t.damage(amount);
    if (t.look) { // a shot, knocked out of the air
      if (t.health <= 0 || (t.health -= amount) > 0) return false;
      this.effects.burst(t, ['#ffffff', SHOT_COLOURS[t.look]], 14, 7, 1.2);
      return true;
    }
    if (!t.alive) return false;
    t.flash = 0.12;
    if (this.horde.guarded(t) && t.health - amount < 1) { // a Healy won't let it die
      t.health = Math.min(t.health, 1);
      const at = this.horde.centre(t);
      this.share('bits', at, ['#5dffb0', '#ffffff'], 6, 6, 1); this.share('sound', 'clang', at);
      return false;
    }
    t.health -= amount;
    if (t.health > 0) return false;
    if (this.horde.collapses(t)) { const at = this.horde.centre(t); this.share('bits', at, GORE.bony, 16, 7, 1.4); this.share('sound', 'clang', at); return false; }
    this.kill(t);
    return true;
  }
  shove(e, dir, force) {
    if (!e.body || e.event) return;
    e.flash = 0.12;
    if (this.link?.guest) { this.link.shove(e, dir, force); return; }
    e.leap = null;
    if (e.act === 'crouch' || e.act === 'bash') e.act = 'chase';
    boostPlayer(e.body, dir, force / e.weight);
  }

  /** A plain push, for bullets. */
  /** Puts an enemy somewhere else. */
  warp(e, { x, y, z }) {
    if (e.event) return; // a daisy stays in its patch
    if (this.link?.guest) this.link.warp(e, { x, y, z });
    e.leap = null;
    Object.assign(e.body, { x, y, z, grounded: false, support: null, flight: null });
  }
  push(e, x, y, z) { if (e.event) return; if (this.link?.guest) this.link.push(e, x, y, z); else pushPlayer(e.body, x, y, z); }

  // ---------- Punched and parried ----------
  echoes = 0; // how many smaller shots follow each one you send back
  /** You throw a punch, whether or not it hits anything. */
  swung() { this.boss?.punched?.(); }
  /** The boss saw this punch coming, so it is worth nothing. */
  get seen() { return !!this.boss?.punch?.wise; }
  /** Knocks back every enemy shot in reach of the fist, whoever fired it. Returns the ones it caught. */
  parry(eye, aim) {
    const punch = this.boss?.punch, sent = this.returned.list.length;
    const caught = this.returned.catch([[this.horde, 'shots'], [this.boss, 'bolts'], [this.boss, 'blobs']], this, this.map.solids, eye, aim, this.echoes, (s) => punch?.wise && s.look === 'batted');
    for (const s of this.returned.list.slice(sent)) s.punch = punch;
    for (const s of caught) this.link?.spent(s);
    const blade = this.boss?.parried?.(eye, aim);
    if (blade) { caught.push(blade); this.link?.blade?.(); }
    for (const s of caught) if (s.to) this.effects.unwarn(s.to); // nothing will land there any more
    return caught;
  }
  landReturned(shot, hit) {
    let spent = false; // it still goes off, but this punch has done all it can
    if (shot.punch && hit && this.boss && (hit.target === this.boss || hit.target.boss === this.boss)) {
      const n = this.boss.rally(shot.punch, shot.damage);
      if (n === 'bat') { this.game.play('clang', shot); if (this.link?.guest) this.link.bat(); else this.boss.bat(this.game.player()); }
      if (n === 'bat' || (!n && this.boss.small)) return;
      shot.damage = n; spent = !n;
    }
    if (hit && !spent) this.game.struck(hit.target, shot.damage * (hit.blocked ? 0.5 : hit.crit ? 1.5 : 1), hit.crit, { x: shot.x, y: shot.y, z: shot.z });
    this.explosion({ x: shot.x, y: shot.y - 0.6, z: shot.z }, PARRY.splash * (shot.big ? 1.5 : 1), shot);
  }
  /** Does its shield take the punch? */
  shielded(e, dir) { return this.horde.blocks(e, dir); }
  /** Punching Explody lights it and sends it flying, so it goes off somewhere else. Returns whether that is all the punch does. */
  punted(e, dir) {
    if (e.kind !== 'explody') return false;
    if (this.link?.guest) { this.link.punt(e, dir); return true; }
    this.shove(e, { x: dir.x, y: 0.35, z: dir.z }, 22);
    if (e.act !== 'fuse') this.share('sound', 'fuse', e.body);
    e.act = 'fuse'; e.clock = 0;
    return true;
  }

  /** What moves in steps, for between.js. On a friend's screen the enemies and the boss don't: the host's word is already spread out over every picture. */
  get moving() {
    const { horde, boss } = this, guest = !!this.link?.guest;
    return [...(guest ? [] : horde?.list ?? []), ...(horde?.shots ?? []), ...(horde?.rings ?? []), ...this.returned.list, ...(guest ? ['waves', 'bolts', 'blobs', 'strikes'].flatMap((k) => boss?.[k] ?? []) : [boss]), this.scene, this.dream, this.events];
  }
  update(dt, time) {
    if (!this.map) return;
    this.effects.showReturned(this.returned.list, dt);
    this.view.update(this.horde, dt, time);
    this.dreamView.update(this.dream, dt, time);
    this.eventView.update(this.events, dt, time);
    for (const [kind, v] of Object.entries(this.bossViews)) v.update(this.map.boss === kind ? this.boss : this.boss?.raised?.kind === kind ? this.boss.raised.body : null, dt, time);
    for (const v of Object.values(this.bossViews)) v.scenery?.(this.map, this.boss, time);
    if (this.boss && this.map.boss === 'demolisher' && this.boss.up < 1 && this.boss.state !== 'hidden') { // boiling lava while it moves
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * 6.28, r = 6 + Math.random() * 8;
        this.effects.burst({ x: this.boss.x + Math.cos(a) * r, y: this.map.lavaLevel, z: this.boss.z + Math.sin(a) * r }, EMBERS, 1, 13, 4);
      }
    }
  }
}
