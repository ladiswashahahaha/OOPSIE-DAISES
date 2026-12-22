// Waves mode: sends in the enemies, runs the boss fights and keeps score.
// main.js owns the player and passes in `game`, the few things a battle needs from it.
import { Horde, BLAST } from './enemies.js';
import { HordeView, SHOT_COLOURS } from './enemymodels.js';
import { Demolisher } from './demolisher.js';
import { DemolisherView } from './bossmodel.js';
import { waveSpec, waveEnemies } from './waves.js';
import { buildLavaPit } from './lavapit.js';
import { Devourer } from './devourer.js';
import { DevourerView } from './devourermodel.js';
import { buildAcidWell } from './acidwell.js';
import { Oopsie } from './oopsie.js';
import { OopsieView } from './oopsiemodel.js';
import { Nightmare, NIGHTMARE, corrupt } from './nightmare.js';
import { NightmareView } from './nightmareview.js';
import { generateMap } from './mapgen.js';
import { randomSeedName } from './rng.js';
import { pushPlayer, boostPlayer } from './player.js';
import { Nav } from './nav.js';
import { Returned, PARRY } from './punch.js';
import { traceable } from './retro.js';

const CALM = 4;          // seconds between waves
const FADE = 0.45;       // seconds to go dark before moving to another arena
const BLAST_ON_ENEMIES = 75;
const GORE = {
  zoomy: ['#f2c230', '#d0303a', '#f4efe4'], shooty: ['#8458c8', '#8d8aa0', '#1a1522'],
  shieldy: ['#8d8aa0', '#d0303a', '#7dff3a'], explody: ['#ff7a2a', '#ffd23f', '#1a1522'],
  floaty: ['#3f8cff', '#8e1622', '#f4efe4'], spinny: ['#12d0b0', '#8d8aa0', '#1a1522'],
  splitty: ['#ff5fa8', '#8e1622', '#f4efe4'], seeky: ['#9be021', '#8d8aa0', '#1a1522'],
};
const EMBERS = ['#ff5a1f', '#ffd23f', '#3a1a1c'];
const ACID = ['#7dff2a', '#d8ff5a', '#1c3a12'];
const RUBBLE = ['#77748a', '#5b586e', '#3b3849', '#8d86a8'];
const ROT = ['#c41826', '#15121b', '#ece6d8'];
const PLATES = ['#8d8aa0', '#5b586e', '#ffb13d'];
// Everything that differs between the bosses. Which one comes when is in waves.js.
export const BOSSES = {
  demolisher: { name: 'THE DEMOLISHER', line: 'An unfortunate amount of machinery.', sign: 'Something is down there', beaten: 'DEMOLISHED', Fight: Demolisher, View: DemolisherView, arena: buildLavaPit },
  devourer: { name: 'THE DEVOURER', line: 'It has already eaten the stairs.', sign: 'Something is hungry', beaten: 'INDIGESTION', Fight: Devourer, View: DevourerView, arena: buildAcidWell },
  // The secret one never takes a wave's turn: nightmare.js brings it in, and makes its arena out of the map you are on.
  oopsie: { name: 'THE OOPSIE', line: 'It grew here first.', beaten: 'FORGIVEN', Fight: Oopsie, View: OopsieView, arena: () => corrupt(generateMap('Oopsie')) },
};

export class Battle {
  /** game: { player, struck(target, damage, crit, at), defeated(kind), hurt, heal, shake, play, announce, title, fade, enter, cleared(wave) } */
  constructor(scene, tiles, effects, game) {
    this.effects = effects; this.game = game;
    this.view = new HordeView(scene); this.bossViews = Object.fromEntries(Object.entries(BOSSES).map(([kind, b]) => [kind, new b.View(scene, tiles)]));
    for (const kind of ['demolisher', 'devourer']) traceable(this.bossViews[kind]); // not The Oopsie: he is meant to vanish
    this.on = false; this.horde = null; this.boss = null; this.returned = new Returned();
    this.dream = new Nightmare(this, game); this.dreamView = new NightmareView(scene);
    this.api = {
      hurt: (...a) => { game.hurt(...a); this.dream.struck(); },
      fire: (look, from, dir, damage) => this.horde.fire({ damage }, look, from, dir),
      clash: (boss) => game.struck(boss, PARRY.damage.shots, false, boss.centre()),
      say: (...a) => this.dream.voice.say(...a),
      clearShots: () => this.clearShots(),
      shake: (n) => game.shake(n),
      announce: (text) => game.announce(text),
      sound: (name, at) => game.play(name, at),
      warn: (at, radius, seconds) => effects.warn(at, radius, seconds),
      splash: (at) => effects.burst(at, this.sparks, 5, 4),
      explosion: (...a) => this.explosion(...a),
      killed: (e) => this.kill(e),
      lost: (e) => { effects.burst(this.horde.centre(e), EMBERS, 20, 9, 1.6); this.kill(e, true); },
      relocate: (e) => { const s = this.pickSpot(); if (s) { Object.assign(e.body, { x: s.x, y: s.y, z: s.z, vx: 0, vy: 0, vz: 0 }); e.appear = 0.5; e.leap = null; this.arriveAt(s); } },
      geyser: (at) => effects.burst(at, this.sparks, 24, 20, 5),
      burst: (at, count, speed, size) => effects.burst(at, this.sparks, count, speed, size),
      pop: (at, radius) => { effects.explode(at, radius); effects.burst(at, [...this.sparks, ...PLATES], 40, 15, 3); game.play('boom', at); },
      unplate: (at) => { effects.burst(at, PLATES, 22, 13, 4); effects.burst(at, this.sparks, 12, 9, 2); },
      choked: () => game.play('crit'),
      crumble: (slab) => {
        for (let i = 0; i < 12; i++) effects.burst({ x: slab.x + (Math.random() - 0.5) * slab.w, y: slab.y - Math.random() * 3, z: slab.z + (Math.random() - 0.5) * slab.d }, RUBBLE, 9, 12, 5);
        game.play('slam', slab);
      },
      minionsLeft: () => this.horde.list.length,
      spit: (from) => {
        const spots = this.map.spots, to = spots[Math.floor(Math.random() * spots.length)];
        const kinds = ['zoomy', 'zoomy', 'explody', 'shooty', 'shieldy'];
        const e = this.horde.add(kinds[Math.floor(Math.random() * kinds.length)], from, this.spec, true);
        this.horde.fling(e, to, 6 + Math.random() * 4);
        effects.burst(from, EMBERS, 8, 6, 1.5);
      },
      bossDone: () => this.bossBeaten(),
    };
  }

  // ---------- The run ----------
  start(wave, map) {
    this.on = true; this.kills = 0; this.wave = wave; this.startWave = wave; this.cleared = 0;
    this.arrive(map);
    this.calm(1.5);
  }
  stop() {
    this.on = false; this.phase = null; this.horde = null; this.boss = null; this.queue = [];
    this.view.clear(); for (const v of Object.values(this.bossViews)) v.update(null, 0, 0);
    this.returned.list = []; this.effects.showReturned([]);
    this.dream.clear(); this.dreamView.clear();
    this.game.fade(false); this.game.blackout(false); this.game.white(false);
  }
  clearShots() { this.horde.shots = []; this.returned.list = []; this.effects.clearWarnings(); }
  freshArena(kind) { return BOSSES[kind].arena(); }
  /** Called for every new arena. */
  arrive(map) {
    this.map = map;
    this.sparks = map.dream ? ROT : map.sea === 'acid' ? ACID : EMBERS;
    this.nav = map.nav ??= new Nav(map);
    this.horde = new Horde(map, this.nav, this.api);
    this.boss = null; this.queue = []; this.returned.list = [];
    const p = this.game.player();
    this.footing = { x: p.x, y: p.y, z: p.z };
    this.nav.aimAt(this.nav.locate(p.x, p.y, p.z, 5));
  }
  calm(seconds) { this.phase = 'calm'; this.timer = seconds; }
  begin() {
    this.spec = waveSpec(this.wave);
    if (this.spec.bossKind !== (this.map.boss ?? null)) { this.phase = 'dark'; this.timer = FADE; this.game.fade(true); return; }
    if (this.spec.boss) {
      this.phase = 'boss';
      this.boss = new BOSSES[this.spec.bossKind].Fight(this.spec.bossLevel, this.map, this.nav, this.api, this.game.player());
      this.game.title(`WAVE ${this.wave}`, BOSSES[this.spec.bossKind].sign);
      return;
    }
    this.phase = 'fight'; this.arrival = 0;
    this.queue = waveEnemies(this.wave);
    this.game.title(`WAVE ${this.wave}`, '');
    this.game.play('wave');
  }
  waveDone() {
    this.cleared++; this.wave++;
    this.game.play('clear');
    if (Math.random() < NIGHTMARE.chance) { this.phase = 'dream'; this.dream.begin(); } else this.carryOn();
  }
  /** On to the next wave, or the Garden first. */
  carryOn() {
    this.calm(CALM);
    this.game.cleared?.(this.wave - 1);
  }
  /** Straight into the nightmare, from the Index. */
  startNightmare(map) { this.start(1, map); this.phase = 'dream'; this.dream.begin(true); }
  bossBeaten() {
    if (this.dream.phase) { // the boss stays: it lies there until you wake up
      this.kills++;
      this.game.title(BOSSES.oopsie.beaten, 'You can wake up now');
      this.dream.beaten();
      this.game.defeated('oopsie');
      return;
    }
    this.boss = null;
    this.kills++;
    this.game.defeated(this.spec.bossKind);
    this.game.heal();
    this.game.title(BOSSES[this.spec.bossKind].beaten, `Wave ${this.wave} survived`);
    this.waveDone();
  }
  /** Enemies still to deal with in this wave. */
  get left() { return (this.queue?.length ?? 0) + (this.horde?.list.length ?? 0); }

  step(dt, floor) {
    const player = this.game.player();
    if (player.grounded && !player.support?.hazard) Object.assign(this.footing, { x: player.x, y: player.y, z: player.z });
    this.timer -= dt;
    if (this.phase === 'dream') { this.dream.step(dt); if (this.phase !== 'dream' || this.dream.holds) return; }
    if (this.phase === 'calm' && this.timer <= 0) this.begin();
    if (this.phase === 'dark' && this.timer <= 0) {
      this.game.enter(this.spec.boss ? BOSSES[this.spec.bossKind].arena() : generateMap(randomSeedName()));
      this.game.fade(false);
      this.calm(1);
    }
    if (this.phase === 'fight') {
      this.arrival -= dt;
      if (this.queue.length && this.arrival <= 0 && this.horde.list.length < this.spec.maxAlive) {
        this.arrival = this.spec.gap;
        const spot = this.pickSpot();
        if (spot) { this.horde.add(this.queue.shift(), spot, this.spec); this.arriveAt(spot); }
      }
      if (!this.left) this.waveDone();
    }
    this.returned.step(dt, this, this.map.solids, (shot, hit) => this.landReturned(shot, hit));
    this.horde.step(dt, player, floor);
    if (this.boss) {
      this.boss.step(dt, player, this.footing);
      this.boss?.bump(dt, player);
    }
  }
  arriveAt(spot) { this.effects.burst({ x: spot.x, y: spot.y + 0.8, z: spot.z }, ['#ff2e2e', '#ffb13d', '#ffffff'], 16, 6, 1.2); this.game.play('arrive', spot); }
  /** Somewhere free, a fair distance away, that has a way to the player. */
  pickSpot() {
    const p = this.game.player();
    const reach = (s) => { const n = this.nav.locate(s.x, s.y, s.z); return n ? this.nav.dist[n.id] : Infinity; };
    const free = [...this.map.spots, ...this.map.spawns].filter((s) => Math.hypot(s.x - p.x, s.z - p.z) > 15 &&
      !this.horde.list.some((e) => Math.hypot(e.body.x - s.x, e.body.z - s.z) < 2) && reach(s) < Infinity);
    const few = Array.from({ length: Math.min(3, free.length) }, () => free[Math.floor(Math.random() * free.length)]);
    return few.sort((a, b) => reach(a) - reach(b))[0]; // the closest of three, so fights start quickly
  }

  // ---------- Harm ----------
  /** by: the enemy that blew up, if any; those hurt other enemies too. */
  explosion(at, radius, by, { damage = 0, burn = false, quiet = false } = {}) {
    const middle = { x: at.x, y: at.y + 0.6, z: at.z };
    this.effects.explode(middle, radius);
    this.effects.burst(middle, this.sparks, 26, 12, 1.7);
    if (!quiet) this.game.play('boom', at);
    this.game.shake(0.25);
    const p = this.game.player();
    const dx = p.x - middle.x, dy = p.y + 0.9 - middle.y, dz = p.z - middle.z, d = Math.hypot(dx, dy, dz);
    if (damage && d < radius) {
      this.game.hurt(damage * (1 - 0.6 * (d / radius)), at, { burn });
      const push = 13 * (1 - 0.5 * (d / radius)) / (d || 1);
      pushPlayer(p, dx * push, Math.abs(dy) * push + 4, dz * push);
    }
    if (!by) return;
    for (const e of [...this.horde.list]) {
      const c = this.horde.centre(e), far = Math.hypot(c.x - middle.x, c.y - middle.y, c.z - middle.z);
      if (!e.alive || far >= radius) continue;
      this.shove(e, { x: (c.x - middle.x) / (far || 1), y: 0.5, z: (c.z - middle.z) / (far || 1) }, 10);
      this.damage(e, BLAST_ON_ENEMIES);
    }
  }
  kill(e, sunk = false) {
    if (!e.alive) return;
    e.alive = false;
    this.kills++;
    this.game.defeated(e.kind);
    this.game.play('pop', e.body);
    this.effects.burst(this.horde.centre(e), e.lava ? EMBERS : GORE[e.kind], 34, 9, 1.8);
    if (e.kind === 'explody' && !sunk) this.explosion(e.body, BLAST, e, { damage: e.damage, burn: e.lava });
  }

  // ---------- What the guns need (the practice daisies offer the same) ----------
  get list() { return this.horde?.list ?? []; }
  /** What a parried shot looks for: every enemy, and a boss small enough to miss. */
  get marks() { return this.boss?.small && this.boss.alive ? [...this.list, this.boss] : this.list; }
  hit(o, d, far, withShots) {
    const a = this.horde.hit(o, d, far, withShots), b = this.boss?.hit(o, d, a?.t ?? far);
    return b ?? a;
  }
  /** The air blaster went off: some bosses care. */
  airBlast(from, aim) { this.boss?.airBlast?.(from, aim); }
  centre(t) { if (t.boss || t.look) return t; if (t.centre) return t.centre(); return t === this.boss ? t.place({ x: 0, y: 14, z: 7 }) : this.horde.centre(t); }
  damage(t, amount) {
    if (t.boss) return t.boss.damage(amount, t); // one part of a boss
    if (t === this.boss) return t.damage(amount);
    if (t.look) { // a shot, knocked out of the air
      if (t.health <= 0 || (t.health -= amount) > 0) return false;
      this.effects.burst(t, ['#ffffff', SHOT_COLOURS[t.look]], 14, 7, 1.2);
      return true;
    }
    if (!t.alive) return false;
    t.health -= amount; t.flash = 0.12;
    if (t.health > 0) return false;
    this.kill(t);
    return true;
  }
  shove(e, dir, force) {
    if (!e.body) return;
    e.leap = null; e.flash = 0.12;
    if (e.act === 'crouch' || e.act === 'bash') e.act = 'chase';
    boostPlayer(e.body, dir, force / e.weight);
  }

  // ---------- Punched and parried ----------
  echoes = 0; // how many smaller shots follow each one you send back
  /** Knocks back every enemy shot in reach of the fist, whoever fired it. Returns the ones it caught. */
  parry(eye, aim) {
    const caught = this.returned.catch([[this.horde, 'shots'], [this.boss, 'bolts'], [this.boss, 'blobs']], this, this.map.solids, eye, aim, this.echoes);
    const blade = this.boss?.parried?.(eye, aim);
    if (blade) caught.push(blade);
    for (const s of caught) if (s.to) this.effects.unwarn(s.to); // nothing will land there any more
    return caught;
  }
  landReturned(shot, hit) {
    if (hit) this.game.struck(hit.target, shot.damage * (hit.blocked ? 0.5 : hit.crit ? 1.5 : 1), hit.crit, { x: shot.x, y: shot.y, z: shot.z });
    this.explosion({ x: shot.x, y: shot.y - 0.6, z: shot.z }, PARRY.splash * (shot.big ? 1.5 : 1), shot);
  }
  /** Does its shield take the punch? */
  shielded(e, dir) { return this.horde.blocks(e, dir); }
  /** Punching Explody lights it and sends it flying, so it goes off somewhere else. Returns whether that is all the punch does. */
  punted(e, dir) {
    if (e.kind !== 'explody') return false;
    this.shove(e, { x: dir.x, y: 0.35, z: dir.z }, 22);
    if (e.act !== 'fuse') this.game.play('fuse', e.body);
    e.act = 'fuse'; e.clock = 0;
    return true;
  }

  update(dt, time) {
    this.effects.showReturned(this.returned.list, dt);
    this.view.update(this.horde, dt, time);
    this.dreamView.update(this.dream, dt, time);
    for (const [kind, v] of Object.entries(this.bossViews)) v.update(this.map.boss === kind ? this.boss : null, dt, time);
    if (this.boss && this.map.boss !== 'oopsie' && this.boss.up < 1 && this.boss.state !== 'hidden') { // boiling lava while it moves
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * 6.28, r = 6 + Math.random() * 8;
        this.effects.burst({ x: this.boss.x + Math.cos(a) * r, y: this.map.lavaLevel, z: this.boss.z + Math.sin(a) * r }, EMBERS, 1, 13, 4);
      }
    }
  }
}
