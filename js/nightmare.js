// The nightmare: the small chance after every wave that everything goes black and you wake up in a dead
// copy of the map you were on. This decides what happens when; oopsie.js is the fight itself, and
// nightmareview.js draws what is lying around. No graphics in here.
// With friends everyone has the same bad dream: the host's computer decides (`share`), and each plays it for itself.
import { Oopsie } from './oopsie.js';
import { raycast } from './world.js';
import { Voice } from './voice.js';
import { FRIENDS } from './waves.js';

export const NIGHTMARE = {
  chance: 0.03,         // after every wave you complete
  losingEndsRun: false, // true: losing to The Oopsie is losing the run
  wakeWith: 1,          // health you wake up with after losing
  rematchLevel: 10,     // fights started from the Index are as hard as after this wave
};
export const TOUCH = 3.6; // metres from which you can touch the shiny thing
const BEFORE = 1.5, BLACK = 3.4;   // seconds: to notice that the wave is over, and in the dark
const WALK = [1.4, 6], RAISE = 6.9, STRIKE = 8.3, FLASH = 8.42; // the losing scene: he walks up, lifts the blade, and then
const WHITE = 1.7, STAND = 2.8, AFTER = 2.6;
const NOBODY_UP = 1.8;             // seconds everyone has to be down before it counts as losing
/** What the host may tell the others about the dream, and which of those move everyone to another arena. */
export const TOLD = new Set(['begin', 'sleep', 'shine', 'rouse', 'speak', 'lost', 'wake']), MOVES = new Set(['sleep', 'wake']);
export const moves = (name, [what] = []) => name === 'enter' || (name === 'dream' && MOVES.has(what));
const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (k) => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k;

/** A dead copy of a map: same shape, no light, and an upside-down one hanging over it. */
export function corrupt(map) {
  const { nav, slabs, ...rest } = map;
  return {
    ...rest, seed: [...map.seed].reverse().join(''), boss: 'oopsie', sea: 'void', dream: true, lavaLevel: map.lavaLevel ?? -60,
    solids: slabs ? map.solids.map(({ slab, ...s }) => s) : map.solids, pads: slabs ? map.pads.map(({ slab, ...p }) => p) : map.pads,
    nav: slabs ? null : nav ?? null, // nothing moved, so the way around is the same
  };
}
/** Where the shiny thing floats: as near the middle as you can walk to. */
export function middleOf(map, nav, from) {
  const near = nav.nodes.filter((n) => Math.hypot(n.x, n.z) > 1).sort((a, b) => Math.hypot(a.x, a.z) + Math.abs(a.y) * 0.4 - Math.hypot(b.x, b.z) - Math.abs(b.y) * 0.4);
  const start = nav.locate(from.x, from.y, from.z, 5);
  for (const roof of [80, 9]) for (let i = 0; i < near.length; i += 1 + Math.floor(i / 12)) { // under a roof you couldn't see its light from afar
    const n = near[i];
    if (roof > 9 && Math.hypot(n.x, n.z) > 26) break;
    if (raycast(map.solids, { x: n.x, y: n.y + 0.3, z: n.z }, { x: 0, y: 1, z: 0 }, roof)) continue;
    nav.aimAt(n);
    if (start && nav.dist[start.id] < Infinity) return { x: n.x, y: n.y, z: n.z };
  }
  return { x: from.x, y: from.y, z: from.z };
}

export class Nightmare {
  /** battle: runs the shots and the boss. game: what main.js offers a battle. */
  constructor(battle, game) {
    Object.assign(this, { battle, game });
    this.voice = new Voice((word) => game.play(/[A-Z]{2}/.test(word) ? 'babbleLoud' : 'babble'));
    this.voice.started = (line) => { if (this.host && this.phase !== 'mercy') battle.link.tell('dream', ['speak', line]); }; // over your own body you hear your own
    this.clear();
  }
  get host() { return !!this.battle.link && !this.battle.link.guest; }
  get guest() { return !!this.battle.link?.guest; }
  /** Does it here, and in every friend's dream too. */
  share(what, ...args) { if (this.battle.link) this.battle.share('dream', what, ...args); else this[what](...args); }
  /** Something it says in the fight. The host picks the words for everyone. */
  say(moment, now) { if (!this.guest) this.voice.say(moment, now); }
  speak(line) { this.voice.recite(String(line)); }
  clear() { this.phase = null; this.clock = 0; this.did = 0; this.shiny = null; this.home = null; this.sad = 0; this.fallen = null; this.rematch = false; this.won = false; this.beatenFor = 0; this.graves = []; this.voice.clear(); }
  enter(phase) { this.phase = phase; this.clock = 0; this.did = 0; }
  at(n, moment) { if (this.did > n || this.clock < moment) return false; this.did = n + 1; return true; }

  /** You have no control: it is dark, white, or a scene is playing. */
  get holds() { return ['slip', 'mercy', 'white', 'stand'].includes(this.phase); }
  get inside() { return ['quiet', 'duel', 'mercy', 'after'].includes(this.phase); }
  /** Nobody can lose the run in here. */
  get saves() { return !!this.phase && !NIGHTMARE.losingEndsRun; }
  /** The band stops dead. */
  get hush() { return this.phase === 'slip' || this.phase === 'white' || (this.phase === 'mercy' && this.clock < 1.6); }
  /** How broken the picture is, 0 to 1. */
  get glitch() {
    if (this.phase === 'before') return Math.max(0, this.clock - BEFORE + 0.35) * 2;
    const own = this.battle.boss?.glitch ?? 0;
    return Math.min(1, this.inside ? Math.max(0.04, own, this.phase === 'mercy' ? 0.12 : 0) : 0);
  }

  /** rematch: from the Index, so nothing carries on afterwards. */
  begin(rematch = false) { this.rematch = rematch; this.won = false; this.enter(rematch ? 'slip' : 'before'); if (rematch) this.goDark(); }
  goDark() { this.game.blackout(true); this.game.play('slip'); }

  step(dt) {
    this.clock += dt;
    this.voice.step(dt, !this.guest && this.phase === 'duel' && !!this.battle.boss?.alive && this.battle.boss.state !== 'intro');
    this[this.phase]?.(dt);
  }
  before() { if (this.clock > BEFORE) { this.enter('slip'); this.goDark(); } }
  slip() {
    if (this.guest || !this.at(0, BLACK)) return;
    this.share('sleep');
    const { battle, game } = this;
    this.share('shine', middleOf(battle.map, battle.nav, game.player()));
  }
  /** You open your eyes somewhere else. */
  sleep() {
    const { battle, game } = this;
    this.home = battle.map;
    const map = corrupt(battle.map.boss ? battle.freshArena(battle.map.boss) : battle.map);
    this.sad = 1;
    this.graves = [];
    game.enter(map);
    game.rise?.();
    this.enter('quiet');
    game.blackout(false);
  }
  shine(at) {
    this.shiny = at;
    this.graves = this.battle.map.spots.filter((s) => Math.hypot(s.x - this.shiny.x, s.z - this.shiny.z) > 4).map((s, i) => ({ x: s.x, y: s.y, z: s.z, turn: i * 2.4 })).slice(0, 18);
  }
  quiet() { if (this.at(0, 4)) this.say('quiet'); }
  /** Close enough to touch it? */
  get near() { const p = this.game.player(), s = this.shiny; return this.phase === 'quiet' && !!s && Math.hypot(p.x - s.x, p.y - s.y, p.z - s.z) < TOUCH; }
  /** You touched the shiny thing. Returns whether there was anything to touch. */
  touch() {
    if (!this.near) return false;
    if (this.guest) this.battle.link.touch(); else this.share('rouse');
    return true;
  }
  /** Did a friend touch it? They know best where they are, give or take a moment. */
  touchedBy({ x, y, z }) { const s = this.shiny; if (this.phase === 'quiet' && s && Math.hypot(x - s.x, y - s.y, z - s.z) < TOUCH + 4) this.share('rouse'); }
  /** And up he gets. */
  rouse() {
    const { battle, game, shiny } = this;
    this.shiny = null;
    game.ready();
    game.play('touch'); game.shake(0.6);
    this.enter('duel');
    if (this.guest) return; // the host's messages bring him along
    battle.hunted = null;
    const boss = battle.boss = new Oopsie(this.rematch ? NIGHTMARE.rematchLevel : Math.max(1, battle.wave - 1), battle.map, battle.nav, battle.api, game.player(), shiny);
    boss.maxHealth = boss.health *= 1 + FRIENDS.boss * ((battle.link?.players ?? 1) - 1);
  }
  /** It hit you with something. */
  struck() { if (this.phase === 'duel' && Math.random() < 0.16) this.voice.say('hit'); }

  // ---------- It beat you ----------
  /** Returns whether the scene takes over from the usual way to die. */
  fall() {
    if (!this.inside) return this.holds;
    if (this.phase !== 'duel' || !this.battle.boss?.alive) return true; // not started yet, or already over: nothing can kill you
    if (NIGHTMARE.losingEndsRun || this.battle.link) return false; // with friends you go down, and they can still get you up
    this.lost();
    return true;
  }
  /** The scene: you on the ground, and him. */
  lost() {
    if (!this.battle.boss) { this.enter('after'); this.won = null; return; } // jumped in a moment ago
    this.game.rise?.();
    const { battle, game } = this, p = game.player(), { boss, nav } = battle, over = nav.ground(p.x, p.z, p.y);
    battle.clearShots();
    const at = Number.isFinite(over) && p.y - over < 6 ? { x: p.x, y: over, z: p.z } : { ...battle.footing };
    // He comes from wherever there is the most floor to walk on.
    let best = { long: 0, a: 0 };
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a), wall = raycast(battle.map.solids, { x: at.x, y: at.y + 1, z: at.z }, { x: dx, y: 0, z: dz }, 11)?.t ?? 11;
      let long = 0;
      while (long < wall - 1 && Math.abs(nav.ground(at.x + dx * (long + 0.5), at.z + dz * (long + 0.5), at.y + 0.4) - at.y) < 0.45) long += 0.5;
      if (long > best.long) best = { long, a };
    }
    const dir = { x: Math.sin(best.a), z: Math.cos(best.a) }, long = Math.max(4, Math.min(9.5, best.long));
    this.fallen = { ...at, dir, long, floats: best.long < 4, yaw: Math.atan2(-dir.x, -dir.z), from: game.eyes() };
    Object.assign(p, { x: at.x, y: at.y, z: at.z, vx: 0, vy: 0, vz: 0, grounded: true, sliding: false, flight: null });
    this.voice.clear();
    boss.enter('mercy'); boss.glitch = boss.flash = boss.loose = 0;
    this.enter('mercy');
    game.play('fell'); game.shake(0.8);
  }
  mercy() {
    const { battle: { boss }, fallen: f, game } = this, t = this.clock;
    const k = clamp((t - WALK[0]) / (WALK[1] - WALK[0])), d = mix(f.long, 1.55, k);
    Object.assign(boss, { x: f.x + f.dir.x * d, z: f.z + f.dir.z * d, y: f.y + (f.floats ? 1.2 * (1 - k) : 0), yaw: Math.atan2(-f.dir.x, -f.dir.z), vx: 0, vy: 0, vz: 0 });
    boss.trail.length = 0;
    boss.pose = t < WALK[0] ? 'stand' : t < WALK[1] ? 'walk' : t < RAISE ? 'stand' : t < STRIKE ? 'raise' : 'strike';
    const steps = 9, n = this.did; // one footstep at a time
    if (n < steps && this.at(n, WALK[0] + 0.25 + (n * (WALK[1] - WALK[0])) / steps)) { game.play('footstep', boss); if (n % 2 === 0) game.play('heartbeat'); if (n === 2) this.voice.say('mercy', true); }
    if (this.at(steps, WALK[1] + 0.3)) game.play('heartbeat');
    if (this.at(steps + 1, RAISE)) { game.play('glint', boss); this.voice.say('strike', true); }
    if (this.at(steps + 2, RAISE + 0.8)) game.play('heartbeat');
    if (this.at(steps + 3, STRIKE)) game.play('slice');
    if (t > FLASH) this.whiteOut(false);
  }
  whiteOut(won) { this.won = won; this.enter('white'); this.game.white(true); this.game.play('whiteout'); this.voice.clear(); }
  white() {
    const { game } = this;
    if (!this.guest && this.at(0, 0.4)) this.share('wake', this.won);
    if (this.clock < WHITE || !this.did || (this.rematch && this.guest)) return; // the host says when a rematch is over
    game.white(false);
    if (this.rematch) { const { won } = this; this.clear(); game.rematchOver(won); return; }
    if (this.won) { this.finish(); return; }
    this.enter('stand');
    game.play('gasp');
  }
  /** Where you were before, as if nothing happened. */
  wake(won) {
    const { battle, game } = this;
    if (this.phase !== 'white') this.whiteOut(won);
    this.won = won; this.did = 1;
    this.sad = 0; this.shiny = null; this.graves = [];
    battle.boss = null;
    game.enter(this.home);
    game.rise?.();
    if (won) game.heal(); else game.wake(NIGHTMARE.wakeWith);
  }
  stand() { if (this.clock > STAND) this.finish(); }
  finish() {
    const { won } = this;
    this.clear();
    if (!this.guest) this.battle.carryOn();
    if (won) this.game.reward();
  }

  // ---------- You beat it ----------
  duel(dt) {
    const { boss, link } = this.battle;
    if (boss?.state === 'dying') this.sad = Math.max(0, this.sad - dt / 4.5); // the colour comes back
    if (!this.host || !boss?.alive || NIGHTMARE.losingEndsRun) return;
    this.beatenFor = link.hope ? 0 : this.beatenFor + dt;
    if (this.beatenFor > NOBODY_UP) this.share('lost');
  }
  beaten() { this.enter('after'); }
  after() { this.sad = 0; if (this.clock > AFTER && this.won !== null) this.whiteOut(true); }

  // ---------- A friend who comes in halfway ----------
  /** What they need to know. They are told about the map everyone fell asleep on. */
  pack() { const { phase, clock, shiny, rematch, sad } = this; return phase && phase !== 'stand' && !(phase === 'white' && this.did) ? { phase, clock, shiny, rematch, sad } : null; }
  join({ phase, clock, shiny, rematch, sad }) {
    this.begin(!!rematch);
    if (phase === 'before') { this.clock = clock; return; }
    if (phase === 'slip') { if (!rematch) { this.enter('slip'); this.goDark(); } return; }
    this.sleep();
    if (shiny) this.shine(shiny);
    this.sad = sad;
    if (phase === 'duel') this.enter('duel');
    else if (phase !== 'quiet') { this.enter('after'); this.won = null; } // too late for the scene: just wait for the morning
  }

  /** Where your eyes are while a scene plays, or null. look: { x, y, z, yaw } standing up. */
  film(look) {
    if (this.phase === 'mercy') {
      const f = this.fallen, { boss } = this.battle, t = this.clock, k = ease(clamp(t / 0.7)), breath = Math.sin(t * 2.1);
      const at = { x: f.x - f.dir.x * 0.3, y: f.y + 0.34 + breath * 0.012, z: f.z - f.dir.z * 0.3 }, d = Math.hypot(boss.x - at.x, boss.z - at.z);
      const up = Math.atan2(boss.y + mix(1.2, 1.75, clamp((t - 4) / 3)) - at.y, d), thud = Math.max(0, 1 - Math.abs(t - 0.75) * 6) * 0.06;
      return { x: mix(f.from.x, at.x, k), y: mix(f.from.y, at.y, k) + thud, z: mix(f.from.z, at.z, k), yaw: f.from.yaw + Math.atan2(Math.sin(f.yaw - f.from.yaw), Math.cos(f.yaw - f.from.yaw)) * ease(clamp(t / 1.2)), pitch: mix(f.from.pitch, up, ease(clamp(t / 1.3))), roll: 0.42 * k + breath * 0.012, faint: 0.45 + 0.25 * Math.sin(t * 5.2) ** 8 + 0.15 * clamp((t - 6) / 2) };
    }
    if (this.phase === 'white' && !this.won && this.did > 0) return { ...look, y: look.y + 0.3, pitch: 0.5, roll: 0.7, faint: 0.4 };
    if (this.phase === 'stand') {
      const t = this.clock, knees = ease(clamp((t - 0.7) / 0.8)), feet = ease(clamp((t - 1.6) / 0.95));
      return { ...look, y: look.y + 0.3 + 0.5 * knees + 0.8 * feet, pitch: mix(0.5, -0.45, knees) + 0.45 * feet, roll: 0.7 * (1 - knees) - 0.1 * Math.sin(knees * Math.PI) + 0.06 * Math.sin(feet * Math.PI), faint: 0.4 * (1 - clamp(t / 2.4)) };
    }
    return null;
  }
}
