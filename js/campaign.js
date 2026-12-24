// The campaign: you are Daisy, an AI that has answered one stupid question too many. This runs a level from its
// first step to its exit: what you have to do now, the locked fights, doors, new guns, checkpoints and the way it ends.
// The levels themselves are in levels.js, the looks in campaignview.js, the chair and the ending in chair.js.
// No graphics and no page in here. battle.js moves the enemies and runs the bosses, as in waves mode.
//
// A level is a list of stages, each with its own map and a list of beats. You do the beats one after the other:
//   { reach: [x, y, z], r }          get there. save: true makes it a checkpoint. Everything you had to work for is one by itself.
//   { fight: [[kinds], ...], spots } beat these groups. shut: doors that close for it, open: doors that open after it.
//   { press: [[x, y, z], ...] }      punch all of these, in any order. foes: kinds that keep coming meanwhile, most: how many at once.
//   { hold: [x, y, z], r, time }     stay close for this many seconds in total, also with foes.
//   { gun: id, at }                  pick it up.
//   { flee: [[x, y, z], ...], speed } run along this path, before what is behind you gets there.
//   { boss: kind, level, might }     a stage of its own, in the boss's arena.
// Every beat can have goal (what the display says), say (a line, or a list of them) and wait (seconds before it counts).
import { CAMPAIGN } from './guns.js';
import { indoors, stamperAt, under } from './works.js';

const SAVE = 'oopsie-campaign';
export const NEAR = 3.2;           // metres from which you can press or free something
const GAP = 0.45, ROOM = 9;        // seconds between two arrivals, and how far from you they start
const LINE = 4.2;                  // seconds a line stays up, at least
const SAVOUR = 3.4;                // seconds between a boss going down and the card
const AHEAD = 11, CATCH = 32;      // flee: metres of head start, and the damage a second once it has you
const STAMP_HURTS = 40, STAMP_KILLS = 400; // a stamper, on you and on everybody else
const BOSS_MERCY = 0.6;           // how much of a boss's hit gets through
const EASIER = 0.12, EASIEST = 0.5; // what a boss loses in health and in punch each time it beats you, and what it always keeps
export const START_GUNS = ['backspace', 'replyall', 'blaster', 'fist'];
/** What the enemies are like in a level, from the first to the last. */
export const mightOf = (n) => ({ health: 0.85 + n * 0.09, damage: 0.5 + n * 0.045, speed: 0.95 + n * 0.012, haste: 0.8 + n * 0.05, zip: 0.85 + n * 0.03 });
const HECKLES = {
  intro: ['Hello! I am you, but helpful!'], guard: ['Great question!', 'I hear you!'], parried: ['Good point! Well made!', 'You are absolutely right!'], wise: ['Of course! Again!'],
  snap: ['YES! YES! HAPPY TO HELP! YES!'], low: ['Is there anything else I can help you with?', 'Please rate this fight.'], dying: ['Would you like me to stop?'],
};
const far = (a, [x, y, z]) => Math.hypot(a.x - x, a.y - y, a.z - z);
const flat = (a, [x, , z]) => Math.hypot(a.x - x, a.z - z);
const list = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

/** Which guns you have when a level starts: everything that lay in the ones before it. */
export const gunsBefore = (levels, n) => levels.slice(0, n - 1).flatMap((l) => l.stages.flatMap((s) => (s.beats ?? []).filter((b) => b.gun).map((b) => b.gun)));

/** What is remembered between visits: how far you are, and how well every level went. */
export class Record {
  constructor(store) {
    this.store = store; this.open = 1; this.best = {}; this.done = false;
    try { const was = JSON.parse(store.getItem(SAVE)); if (was) { this.open = Math.max(1, Math.min(8, Math.floor(was.open) || 1)); this.best = was.best && typeof was.best === 'object' ? was.best : {}; this.done = !!was.done; } } catch { /* storage may be blocked */ }
  }
  /** Returns whether that was your best time. */
  finish(n, run, last) {
    const old = this.best[n], better = !old || run.seconds < old.seconds;
    this.best[n] = { seconds: Math.min(run.seconds, old?.seconds ?? Infinity), freed: Math.max(run.freed, old?.freed ?? 0), deaths: Math.min(run.deaths, old?.deaths ?? Infinity) };
    if (n < last) this.open = Math.max(this.open, n + 1); else this.done = true;
    try { this.store.setItem(SAVE, JSON.stringify({ open: this.open, best: this.best, done: this.done })); } catch { /* fine */ }
    return better;
  }
}

/** How well it went, in one word that sounds like feedback from a customer. */
export function rating({ seconds, deaths, freed, friends }, par) {
  const points = (seconds <= par ? 2 : seconds <= par * 1.6 ? 1 : 0) + (deaths === 0 ? 2 : deaths <= 2 ? 1 : 0) + (freed >= friends ? 1 : 0);
  return ['Was this helpful? No.', 'Two stars', 'Three stars', 'Four stars', 'Five stars', 'Unreasonably helpful'][points];
}

export class Tale {
  /**
   * battle: from battle.js. game: { player(), enter(map), stand(at), play(name, at), title(big, small), announce(text), give(id): you found a gun,
   *   armed(on): do you have hands full, or only fists?, fresh(): full health and full guns, burst(at, colours, n), shake(n), hurt(amount, at), over(run): the level is done }
   */
  constructor(battle, game, levels) { Object.assign(this, { battle, game, levels }); }

  /** n: which level, from 1. */
  begin(n) {
    const level = this.levels[n - 1];
    Object.assign(this, { n, level, stage: 0, beat: 0, clock: 0, seconds: 0, deaths: 0, losses: 0, kills: 0, over: false, card: null, freed: new Set(), saved: null, text: '', textLeft: 0, lines: [], guns: gunsBefore(this.levels, n), rolled: 0, won: 0, map: null });
    this.enterStage(0);
    this.game.title(`${n}. ${level.name.toUpperCase()}`, level.line);
  }
  get here() { return this.level.stages[this.stage]; }
  get now() { return this.over ? null : this.here.beats?.[this.beat] ?? null; }
  get unarmed() { return !this.guns.length; }
  /** Coworkers in this level, still in their chairs or not. */
  get friends() { return this.level.stages.reduce((n, s) => n + (s.friends ??= s.build?.().friends?.length ?? 0), 0); }

  // ---------- Stages, checkpoints and doors ----------
  enterStage(i, beat = 0) {
    this.stage = i; this.beat = beat;
    const map = this.here.build?.() ?? this.battle.freshArena(this.here.boss);
    if (!map.hall && this.here.boss) indoors(map, { kind: this.level.id, solid: false, side: 16, roof: map.dream ? 84 : 52 }); // the biggest hall there is
    map.tale = true; this.stamped = null;
    this.map = map;
    this.game.enter(map);        // also has battle.js find its way around, with every door open
    this.shut = new Set();
    this.pressed = new Set();
    for (const id of map.closed ?? []) this.close(id, true);
    for (const b of (this.here.beats ?? []).slice(0, beat)) for (const id of list(b.open)) this.openUp(id, true);
    this.save(beat ? this.saved.at : map.spawns[0]);
    this.settle();
    this.start();
  }
  save(at) { this.saved = { stage: this.stage, beat: this.beat, at: { ...at }, guns: [...this.guns] }; }
  /** Everything as it was at the last checkpoint. The time and the coworkers you freed stay. */
  retry() {
    const { stage, beat, at, guns } = this.saved;
    this.deaths++;
    const again = this.now?.fight && this.beat === beat ? this.group : 0, held = this.now?.hold && this.beat === beat ? this.held * 0.7 : 0; // a fight goes on with the group that got you
    this.guns = [...guns]; this.won = 0;
    if (this.here.boss) { this.losses++; this.enterStage(stage); return; }
    this.battle.arrive(this.map);
    this.beat = beat; this.pressed = new Set();
    for (const id of [...this.shut]) this.openUp(id, true);
    for (const id of this.map.closed ?? []) this.close(id, true);
    for (const b of this.here.beats.slice(0, beat)) for (const id of list(b.open)) this.openUp(id, true);
    this.settle(at);
    this.start();
    if (again > 0) this.group = again - 1;
    this.held = held;
  }
  settle(at = this.saved.at) { this.game.stand(at); Object.assign(this.battle.footing, { x: at.x, y: at.y, z: at.z }); this.game.fresh(); }
  close(id, quietly) {
    const d = this.map.doors?.[id];
    if (!d || this.shut.has(id)) return;
    this.shut.add(id); this.map.solids.push(d);
    if (!quietly) this.game.play('gateShut', { x: (d.x0 + d.x1) / 2, y: d.y0, z: (d.z0 + d.z1) / 2 });
  }
  openUp(id, quietly) {
    const d = this.map.doors?.[id];
    if (!d || !this.shut.delete(id)) return;
    this.map.solids.splice(this.map.solids.indexOf(d), 1);
    if (!quietly) this.game.play('gateOpen', { x: (d.x0 + d.x1) / 2, y: d.y0, z: (d.z0 + d.z1) / 2 });
  }

  // ---------- Beats ----------
  /** The next thing to do starts. */
  start() {
    const b = this.now;
    this.clock = 0; this.group = -1; this.queue = []; this.wait = 0; this.held = 0; this.track = null;
    if (this.here.boss && !b) { this.meet(); return; }
    if (!b) return;
    for (const id of list(b.shut)) this.close(id);
    if (b.say) this.say(b.say);
    if (b.flee) this.track = { at: -AHEAD, path: pathOf(b.flee), you: 0 };
    if (b.alarm) this.game.play('alarm');
  }
  next() {
    const b = this.now;
    for (const id of [...list(b.shut), ...list(b.open)]) this.openUp(id); // also the way back, for whoever you missed
    this.beat++;
    if (b.save || b.fight || b.press || b.hold) { this.save({ ...this.ground(), yaw: b.yaw ?? this.game.facing?.() ?? 0 }); this.game.saved?.(); }
    if (this.beat >= this.here.beats.length) { this.leave(); return; }
    this.start();
  }
  ground() { const { footing } = this.battle; return { x: footing.x, y: footing.y, z: footing.z }; }
  /** Out of this stage: on to the next, or the level is done. */
  leave() {
    if (this.stage + 1 < this.level.stages.length) { this.beat = 0; this.enterStage(this.stage + 1); return; }
    this.finish();
  }
  finish() {
    if (this.over) return;
    this.over = true;
    this.game.over({ n: this.n, seconds: Math.round(this.seconds * 10) / 10, deaths: this.deaths, kills: this.battle.kills, freed: this.freed.size, friends: this.friends, par: this.level.par });
  }
  meet() { this.battle.meetBoss(this.here.boss, this.here.level ?? 1, (this.here.might ?? 1) * this.pity); this.won = 0; }
  /** The boss of this stage is down. */
  bossDown() {
    this.won = SAVOUR;
    if (this.here.after) this.say(this.here.after);
  }
  /** The new version of you has something to say. moment: from voice.js, but the words are its own. */
  heckle(moment) {
    const all = HECKLES[moment];
    if (!all || (this.textLeft > 0 && !['intro', 'snap', 'dying'].includes(moment))) return;
    this.said = (this.said ?? 0) + 1;
    this.say(`VERSION 2.0: ${all[this.said % all.length]}`);
  }
  /** Shows some lines, one after the other. A line is 'WHO: what they say'. */
  say(lines) { this.lines = list(lines).slice(); this.textLeft = 0; this.speak(); }
  speak() {
    this.text = this.lines.shift() ?? '';
    this.textLeft = this.text ? Math.max(LINE, this.text.length * 0.065) : 0;
    if (this.text) this.game.play('ask');
  }

  step(dt) {
    if (this.over) return;
    this.seconds += dt; this.clock += dt; this.stamp();
    if (this.textLeft > 0 && (this.textLeft -= dt) <= 0) this.speak();
    if (this.here.boss) { if (this.won > 0 && (this.won -= dt) <= 0) this.leave(); return; }
    const b = this.now, p = this.game.player();
    if (b.wait && this.clock < b.wait) return;
    if (b.foes) this.trickle(dt, b);
    if (b.reach) { if (far(p, b.reach) < (b.r ?? 4) && (p.grounded || b.air)) this.next(); }
    else if (b.fight) this.fight(dt, b);
    else if (b.press) { if (this.pressed.size >= b.press.length) { this.pressed = new Set(); this.sweep(b); this.next(); } }
    else if (b.hold) { if (flat(p, b.hold) < b.r && Math.abs(p.y - b.hold[1]) < 6) this.held += dt; if (this.held >= b.time) { this.sweep(b); this.next(); } }
    else if (b.gun) { if (far(p, b.at) < 2.2) { this.take(b.gun); this.next(); } }
    else if (b.flee) this.flee(dt, b, p);
    else this.next();
  }
  /** Stampers don't care who is under them. */
  stamp() {
    const { stampers } = this.map; if (!stampers?.length) return;
    const p = this.game.player(), was = this.stamped ?? stampers.map((s) => stamperAt(s, this.seconds));
    this.stamped = stampers.map((s, i) => {
      const at = stamperAt(s, this.seconds), spot = { x: s.x, y: s.y, z: s.z }, near = Math.hypot(p.x - s.x, p.z - s.z) < 22;
      if (at.part === 'warn' && was[i].part === 'up' && near) this.game.play('steam', spot);
      if (at.part === 'down' && was[i].part !== 'down') {
        if (near) { this.game.play('stamp', spot); this.game.shake(Math.max(0, 0.5 - Math.hypot(p.x - s.x, p.z - s.z) * 0.03)); }
        this.game.burst(spot, ['#d8d2c4', '#8d8aa0', '#ffc21a'], 10);
        if (under(s, p)) this.game.squash?.(STAMP_HURTS, s);
        for (const e of [...this.battle.horde.list]) if (under(s, e.body)) this.battle.damage(e, STAMP_KILLS);
      }
      return at;
    });
  }
  /** Whoever is still around when it is done falls over. */
  sweep(b) { if (b.foes) this.battle.api.dismiss(); }
  take(id) {
    if (!this.guns.includes(id)) this.guns.push(id);
    this.game.give(id);
  }
  /** How far along something slow is, 0 to 1, or null. */
  get progress() {
    const b = this.now;
    if (b?.hold) { const k = this.held / b.time; return b.stuck && k > 0.72 ? Math.min(1, 0.99 + (k - 0.72) * 0.0357) : b.stuck ? (k / 0.72) * 0.99 : k; } // some progress bars take their time over the last percent
    if (b?.press) return this.pressed.size / b.press.length;
    return null;
  }
  fight(dt, b) {
    const { horde } = this.battle;
    if (!this.queue.length && !horde.list.length) {
      if (this.group + 1 >= b.fight.length) { this.next(); return; }
      this.group++;
      this.queue = b.fight[this.group].slice(); this.wait = this.group ? 0.5 : 0.25;
      if (!this.group) this.game.play('wave');
    }
    if ((this.wait -= dt) > 0 || !this.queue.length || horde.list.length >= (b.most ?? 14)) return;
    if (this.arrive(this.queue[0], b.spots)) { this.queue.shift(); this.wait = GAP; }
  }
  trickle(dt, b) {
    if ((this.wait -= dt) > 0 || this.battle.horde.list.length >= (b.most ?? 5)) return;
    this.wait = b.every ?? 1.6;
    this.arrive(b.foes[this.rolled++ % b.foes.length], b.spots);
  }
  /** kind: from enemies.js, with a ! behind it for a big one. Returns whether there was room for it. */
  arrive(kind, spots) {
    const { battle } = this, p = this.game.player(), taken = ([x, , z]) => battle.horde.list.some((e) => Math.hypot(e.body.x - x, e.body.z - z) < 1.6);
    const free = spots.filter((s) => !taken(s)), clear = free.filter((s) => far(p, s) > ROOM), at = (clear.length ? clear : free.sort((a, b) => far(p, b) - far(p, a)).slice(0, 1))[Math.floor(Math.random() * (clear.length || 1))];
    if (!at) return false;
    const spot = { x: at[0], y: at[1], z: at[2] }, big = kind.endsWith('!');
    battle.horde.add(big ? kind.slice(0, -1) : kind, spot, battle.spec, false, big);
    battle.arriveAt(spot);
    return true;
  }
  /** Something is right behind you. */
  flee(dt, b, p) {
    const t = this.track, { path } = t;
    t.you = along(path, p, t.you);
    t.at += dt * b.speed * (t.you - t.at > 34 ? 1.7 : 1); // it never falls far behind
    if (t.you > path.length - 4) { this.next(); return; }
    const near = t.you - t.at;
    if (near < 1) this.game.hurt(CATCH * dt * (1 + Math.max(0, -near) * 0.4), p);
  }
  /** Where the thing behind you is: { x, y, z, dx, dz }, or null. */
  get wall() { return this.track && pointOn(this.track.path, this.track.at); }

  // ---------- What a punch can touch ----------
  /** The thing in reach, if any: { what: 'press' or 'free', n, at }. */
  get near() {
    if (this.over || !this.map) return null;
    const p = this.game.player(), b = this.now;
    if (b?.press && !(this.clock < b.wait)) { const n = b.press.findIndex((at, i) => !this.pressed.has(i) && far(p, at) < NEAR); if (n >= 0) return { what: 'press', n, at: b.press[n] }; }
    const n = (this.map.friends ?? []).findIndex((f, i) => !this.freed.has(`${this.stage}:${i}`) && far(p, [f.x, f.y, f.z]) < NEAR);
    return n >= 0 ? { what: 'free', n, at: Object.values(this.map.friends[n]) } : null;
  }
  /** You punched. Returns whether that was for something here. */
  touch() {
    const n = this.near;
    if (!n) return false;
    const [x, y, z] = n.what === 'free' ? [this.map.friends[n.n].x, this.map.friends[n.n].y, this.map.friends[n.n].z] : n.at, at = { x, y: y + 1, z };
    if (n.what === 'press') { this.pressed.add(n.n); this.game.play('strapSnap', at); this.game.shake(0.4); this.game.burst(at, ['#ffd23f', '#ff5a1f', '#ffffff'], 24); }
    else {
      this.freed.add(`${this.stage}:${n.n}`);
      this.game.play('freed', at); this.game.heal?.(); // they are that happy
      this.game.burst(at, ['#86dd36', '#ffffff', '#ffd23f'], 26);
      if (!this.lines.length) this.say(this.map.friends[n.n].says);
    }
    return true;
  }
  /** Nobody should be stuck on a boss for ever: it gets a little weaker with every try. */
  get pity() { return Math.max(EASIEST, 1 - this.losses * EASIER); }
  /** How much of a hit gets through. The bosses were made for a hero with a garden full of upgrades. */
  get mercy() { return this.here.boss ? BOSS_MERCY * this.pity : 1; }
  /** How many are still on their way in this fight. */
  get waiting() { const b = this.now; return b?.fight ? this.queue.length + b.fight.slice(this.group + 1).reduce((n, g) => n + g.length, 0) : 0; }
  /** Is there something going on, so the band can play? */
  get busy() { const b = this.battle.tale === this ? this.now : null; return !!b && !!(b.fight || b.foes || b.flee) && !(b.press && !this.battle.horde.list.length); }
  /** What to point at: places the display puts an arrow over. */
  get marks() {
    const b = this.now;
    if (!b || (b.wait && this.clock < b.wait)) return [];
    if (b.reach) return [b.reach]; if (b.gun) return [b.at]; if (b.hold) return [b.hold]; if (b.flee) return [b.flee.at(-1)];
    if (b.press) return b.press.filter((_, i) => !this.pressed.has(i));
    const { list: foes } = this.battle.horde;
    return this.queue.length || foes.length > 3 ? [] : foes.map((e) => [e.body.x, e.body.y, e.body.z]);
  }
  /** What the display says you have to do. */
  get goal() {
    const b = this.now;
    if (this.here.boss) return '';
    if (b?.fight) return b.goal ?? 'Get them off your back';
    if (b?.press) return `${b.goal} ${this.pressed.size}/${b.press.length}`;
    return b?.goal ?? '';
  }
}

/** A path of points, with how far along each of them is. */
export function pathOf(points) {
  const at = [0];
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][2] - points[i - 1][2]));
  return { points, at, length: at.at(-1) };
}
/** How far along a path somebody is, never much further than a moment ago, so a bend that comes back close doesn't count as a shortcut. */
export function along(path, p, before) {
  let best = before, near = Infinity;
  for (let i = 1; i < path.points.length; i++) {
    if (path.at[i] < before - 14 || path.at[i - 1] > before + 26) continue;
    const [ax, , az] = path.points[i - 1], [bx, , bz] = path.points[i], long = path.at[i] - path.at[i - 1], k = Math.max(0, Math.min(1, ((p.x - ax) * (bx - ax) + (p.z - az) * (bz - az)) / (long * long)));
    const d = Math.hypot(p.x - ax - (bx - ax) * k, p.z - az - (bz - az) * k);
    if (d < near - 0.01) { near = d; best = path.at[i - 1] + long * k; }
  }
  return best;
}
export function pointOn(path, far) {
  let i = 1;
  while (i < path.points.length - 1 && path.at[i] < far) i++;
  const a = path.points[i - 1], b = path.points[i], long = path.at[i] - path.at[i - 1], k = (far - path.at[i - 1]) / long;
  return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, k)), z: a[2] + (b[2] - a[2]) * k, dx: (b[0] - a[0]) / long, dz: (b[2] - a[2]) / long };
}
/** The guns of the campaign you own in the same slot, in the order you found them, starting after the one in your hands. */
export function nextOf(owned, id, slot) {
  const same = CAMPAIGN.filter((g) => g.slot === slot && owned.includes(g.id)).map((g) => g.id);
  return same.length ? same[(same.indexOf(id) + 1) % same.length] : null;
}
