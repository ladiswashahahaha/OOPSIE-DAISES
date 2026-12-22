// The fourth slot: what is on your left hand. You use it with the punch key, whatever gun you hold.
// Every fist parries exactly like the bare one (see punch.js): same window, same wait. They only differ in what the
// punch itself does. The Garden now and then offers one in place of a gun. No graphics in here.
//
// every: seconds from one punch to the next. lands: seconds from the key to the hit. reach: 1 is a normal arm.
// shove: how hard it throws them. push, lift: how hard hitting something throws you back, and the least it lifts you.
// stop: seconds the game holds still when it connects. row, grip: its picture in assets/guns.png and where the hand is in it.
// worn: only in your hand while you swing it.
import { raycast } from './world.js';
import { boostPlayer, pushPlayer } from './player.js';
import { PUNCH, punchHits } from './punch.js';

const fist = { slot: 3, reach: 1, every: PUNCH.every, lands: PUNCH.lands, damage: PUNCH.damage, shove: PUNCH.shove, push: PUNCH.push, lift: PUNCH.lift, stop: PUNCH.stop, thick: 8, barrel: 10, grip: [0, 20, 14] };
export const FISTS = [
  { ...fist, id: 'fist', row: 28, name: 'Bare Fist', text: 'Your own five fingers. Hits hard and throws you back.', sound: 'swing', hit: 'punch' },
  // dash: how hard it throws you forward, how long it cuts and how far around you. One dash per jump, but a kill gives you the next one at once.
  { ...fist, id: 'scythe', row: 24, thick: 3, grip: [0, 30, 9], worn: true, name: 'Grim Reaper', text: 'Dashes you forward and cuts everyone on the way. A kill and you can dash again at once.', every: 0.9, damage: 95, shove: 9, push: 0, dash: { push: 15, time: 0.26, range: 3.4 }, sound: 'scythe', hit: 'reaped' },
  // blast: hits everyone this close, half as hard at the edge. Punch the floor or a wall and it throws you off it.
  { ...fist, id: 'thunder', row: 29, name: 'Thunder Mitt', text: 'Slow, but it hits everyone close by and sends them flying. Punch the floor to launch yourself.', every: 1.15, lands: 0.19, damage: 120, shove: 25, push: 15, stop: 0.07, blast: { range: 5.5, wall: 3.2 }, sound: 'windup', hit: 'thunder' },
  // flurry: hold the key. Every slap in a row hits this much harder, up to `most`. rest: seconds without a hit before it starts over.
  { ...fist, id: 'patty', row: 30, name: 'Patty Cake', text: 'Hold it down to slap, and slap, and slap. Every slap in a row hits harder.', every: 0.18, lands: 0.05, damage: 20, shove: 1.2, push: 0, lift: 0, stop: 0, flurry: { step: 0.12, most: 2, rest: 0.6 }, sound: 'swing', hit: 'slap' },
  // gulp: whoever it finishes is swallowed, and the next punch spits them out as a bomb.
  { ...fist, id: 'chomper', row: 31, name: 'Chompers', text: 'Swallows whoever it finishes. The next punch spits them out as a bomb.', every: 0.65, damage: 100, shove: 5, push: 2, gulp: { damage: 170, blast: 5, shove: 12 }, sound: 'swing', hit: 'chomp' },
  // toss: how hard it throws them up. up: how hard it takes you along. air: how much harder it hits someone off the ground.
  { ...fist, id: 'beanstalk', row: 32, name: 'Beanstalk', text: 'An uppercut that takes you both to the sky. Hits twice as hard on anyone in the air.', every: 0.75, damage: 75, shove: 6, push: 4, uppercut: { toss: 17, up: 12, air: 2 }, sound: 'swing', hit: 'uppercut' },
  // far: metres. Hits only the one you look at.
  { ...fist, id: 'jack', row: 33, name: 'Jack-in-the-Box', text: 'A boxing glove on a very long spring. Punches people who thought they were far away.', every: 1.05, lands: 0.09, damage: 105, shove: 20, push: 3, far: 22, sound: 'spring', hit: 'punch' },
];

const minus = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const size = (v) => Math.hypot(v.x, v.y, v.z);
const over = (v) => { const l = size(v) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;

/** What your fist does. Fist in punch.js says when, this says what. */
export class Knuckles {
  /**
   * game: { foes(), solids(), player(), stats(), strike(target, damage, at), clear(a, b), sound(name, at), burst(at, colours, count, speed),
   *   boom(at, radius, look), spit(g, from, aim): a bomb leaves your hand, punched(hits): something was hit, ready(): you may punch again at once,
   *   streak(from, to, colour) }
   */
  constructor(game) { this.game = game; this.reset(); }
  reset() { this.full = false; this.streak = 0; this.rest = 0; this.dashed = false; this.cut = null; this.stretch = 0; }
  get kit() { return this.game.stats().fist; }
  /** How much harder the next slap hits. */
  get rhythm() { const { flurry } = this.kit; return flurry ? Math.min(flurry.most, 1 + flurry.step * this.streak) : 1; }

  /** The key went down and the arm goes. lunged: something else already throws you forward. Returns whether you dash. */
  swing(from, aim, lunged = false) {
    const { kit } = this, p = this.game.player();
    this.stretch = 0;
    if (!kit.dash) return false;
    this.cut = { time: kit.dash.time, met: new Set() };
    if (lunged || this.dashed) return false;
    boostPlayer(p, aim, kit.dash.push);
    if (aim.y > -0.35) pushPlayer(p, 0, Math.max(0, 2.5 - p.vy), 0); // a dash along the floor skims over it
    this.dashed = true;
    return true;
  }
  /** Every step. Cuts whoever you pass, and gives the dash back once you stand on something. */
  step(dt, from, aim) {
    const { kit } = this, p = this.game.player();
    if (this.rest > 0 && (this.rest -= dt) <= 0) this.streak = 0;
    if (!this.cut) { if (p.grounded) this.dashed = false; return; }
    this.cut.time -= dt;
    if (kit.dash) this.reap(from, aim, kit);
    if (this.cut && this.cut.time <= 0) this.cut = null;
  }
  reap(from, aim, kit) {
    const { game, cut } = this, foes = game.foes(), chest = { x: from.x, y: from.y - 0.5, z: from.z }, range = kit.dash.range * game.stats().punch.reach, found = [];
    for (const target of foes.list) {
      if (!target.alive || cut.met.has(target)) continue;
      const at = foes.centre(target), to = minus(at, chest), d = size(to);
      if (d > range || (d > 1.6 && dot(to, aim) / d < 0) || !game.clear(from, at)) continue;
      found.push({ target, at: { ...at }, dir: over(to), boss: false });
    }
    const boss = punchHits(foes, game.solids(), from, aim, game.stats().punch.reach).find((h) => h.boss && !cut.met.has(h.target));
    if (boss) found.push(boss);
    if (!found.length) return;
    for (const h of found) cut.met.add(h.target);
    const kills = this.deal(found, kit);
    game.sound(kit.hit, found[0].at);
    if (boss) { boostPlayer(game.player(), { x: -aim.x, y: -aim.y, z: -aim.z }, PUNCH.push); this.cut = null; } // a wall you bounce off
    if (kills) { this.dashed = false; game.ready(); }
  }

  /** The fist arrives. Returns whether it hit anything. */
  land(from, aim) {
    const { kit, game } = this, foes = game.foes(), { punch } = game.stats(), p = game.player(), back = { x: -aim.x, y: -aim.y, z: -aim.z };
    if (kit.dash) return false; // step() does the cutting
    if (this.full && kit.gulp) {
      this.full = false;
      game.spit({ ...kit.gulp, slot: 3, id: kit.id, shot: 'gulp', damage: kit.gulp.damage * punch.damage }, from, aim);
      boostPlayer(p, back, 4);
      return true;
    }
    if (kit.blast) return this.thunder(from, aim, kit);
    let hits = punchHits(foes, game.solids(), from, aim, kit.reach * punch.reach);
    if (kit.far && !hits.length) hits = this.farther(from, aim, kit.far * punch.reach);
    if (!hits.length) { if (kit.flurry) this.streak = 0; return false; }
    const kills = this.deal(hits, kit), boss = hits.some((h) => h.boss);
    if (kit.flurry) { this.streak++; this.rest = kit.flurry.rest; }
    if (kit.gulp && kills) { this.full = true; game.sound('gulp', hits[0].at); }
    // A boss is a wall you bounce off; smaller things you can still punch your way through at speed.
    if (boss && kit.push) boostPlayer(p, back, kit.push); else pushPlayer(p, back.x * kit.push, 0, back.z * kit.push);
    if (kit.uppercut) pushPlayer(p, 0, Math.max(0, kit.uppercut.up - p.vy), 0); // up to that speed, never past it
    else if (kit.lift) pushPlayer(p, 0, boss ? kit.lift : Math.max(kit.lift, back.y * kit.push), 0);
    return true;
  }
  /** Hurts and throws everything that was hit. share(h): how much of the damage it gets. Returns how many that finished. */
  deal(hits, kit, share = () => 1) {
    const { game } = this, foes = game.foes(), { punch } = game.stats();
    let kills = 0;
    game.punched(hits);
    for (const h of hits) {
      const { target, at, dir, boss } = h, high = kit.uppercut && target.body && !target.body.grounded;
      const damage = kit.damage * punch.damage * share(h) * this.rhythm * (high ? kit.uppercut.air : 1);
      game.burst(at, high ? ['#ffffff', '#a9d86a', '#ffd23f'] : ['#ffffff', '#ffd23f'], high ? 18 : 8, 8, 0.9);
      if (boss) { game.strike(target, damage, at); continue; }
      if (foes.punted?.(target, dir)) continue;
      const blocked = foes.shielded?.(target, dir);
      if (blocked) game.sound('clang', at);
      const [away, force] = kit.uppercut ? [over({ x: dir.x * 0.18, y: 1, z: dir.z * 0.18 }), kit.uppercut.toss] : [{ x: dir.x, y: 0.3, z: dir.z }, kit.shove];
      game.shove(target, away, force * punch.shove * share(h));
      game.strike(target, damage * (blocked ? PUNCH.shielded : 1), at);
      if (target.alive === false) kills++;
    }
    return kills;
  }
  /** The glove on the spring: whoever you look at, or almost look at. */
  farther(from, aim, far) {
    const { game } = this, foes = game.foes(), wall = raycast(game.solids(), from, aim, far), straight = foes.hit(from, aim, wall?.t ?? far);
    let target = straight?.target ?? null, at = straight && { x: from.x + aim.x * straight.t, y: from.y + aim.y * straight.t, z: from.z + aim.z * straight.t }, best = 0.97;
    if (!target) for (const e of foes.list) {
      if (!e.alive || e.appear > 0) continue;
      const c = foes.centre(e), to = minus(c, from), d = size(to), k = dot(to, aim) / (d || 1);
      if (d < far && k > best && game.clear(from, c)) { best = k; target = e; at = { x: c.x, y: c.y, z: c.z }; }
    }
    this.stretch = at ? size(minus(at, from)) : wall?.t ?? far;
    if (!target) return [];
    return [{ target, at, dir: over(minus(at, from)), boss: !foes.list.includes(target) }];
  }
  thunder(from, aim, kit) {
    const { game } = this, foes = game.foes(), { punch } = game.stats(), range = kit.blast.range * punch.reach, hits = [];
    for (const target of foes.list) {
      if (!target.alive) continue;
      const at = foes.centre(target), to = minus(at, from), d = size(to);
      if (d < range && (d < 2 || dot(to, aim) / d > 0.1) && game.clear(from, at)) hits.push({ target, at: { ...at }, dir: over(to), boss: false, far: d / range });
    }
    const boss = punchHits(foes, game.solids(), from, aim, punch.reach).find((h) => h.boss), wall = raycast(game.solids(), from, aim, kit.blast.wall);
    if (boss) hits.push({ ...boss, far: 0 });
    if (!hits.length && !wall) return false;
    const reach = boss || wall ? Math.min(2, wall?.t ?? 2) : 2;
    game.boom({ x: from.x + aim.x * reach, y: from.y + aim.y * reach - 1.3, z: from.z + aim.z * reach }, range * 0.8, 'quake'); // low, so you can see past it
    if (hits.length) this.deal(hits, kit, (h) => 1 - 0.5 * h.far);
    boostPlayer(game.player(), { x: -aim.x, y: -aim.y, z: -aim.z }, kit.push);
    return true;
  }
}
