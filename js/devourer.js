// The Devourer: how the second boss fights. No graphics in here; see devourermodel.js for its looks.
// It is a machine worm that swims through a path, and its body follows wherever its head has been.
// It reaches the rest of the game through `api`:
//   hurt, sound, shake, announce(text), warn(at, radius, seconds), splash(at), geyser(at),
//   burst(at, count, speed, size), crumble(slab), pop(at, radius), choked(), bossDone
import { raycast, raySphere } from './world.js';
import { peak } from './boss.js';
import { eatSlab, slabAt, stepSlabs, SPIRE } from './acidwell.js';

const TAU = Math.PI * 2;
export const HEAD = 4.2, GIRTH = 3.4, SPACING = 5.2; // metres: head and body radius, and from one segment to the next
const SEGMENTS = 18, TWIN = 8;                      // TWIN: how many break off when it splits
const HEALTH = 5000; // at level 1. Any boss can be the first one you meet
const PLATING = 190;        // damage that knocks the armour off one segment; what's underneath is a weak spot
const DEEP = 15;            // how far under the acid it swims
const TOUCH = { head: 36, body: 28 };
const MOST_EATEN = 5;       // never eat the whole arena
const RING = 50;            // where it rears up, outside the islands
const BOLT_RADIUS = 0.45, BOLT_SPEED = 15;
export const INHALE = { warn: 0.9, pull: 3.4, wind: 9.5, bite: 9, choke: 19 }; // seconds, seconds, m/s, metres, metres

const mix = (a, b, k) => a + (b - a) * k;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return { x: x / l, y: y / l, z: z / l }; };
const UP = { x: 0, y: 1, z: 0 }, DOWN = { x: 0, y: -1, z: 0 };

/** A smooth way through knots of { at, dir }. marks[i] is how far along knot i lies. */
export function curve(knots) {
  const points = [{ ...knots[0].at }], along = [0], marks = [0];
  for (let i = 1; i < knots.length; i++) {
    const a = knots[i - 1], b = knots[i], chord = far(a.at, b.at), n = Math.max(2, Math.ceil(chord));
    for (let j = 1; j <= n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 3 * t2 - 2 * t3, h3 = t3 - t2;
      const on = (k) => h0 * a.at[k] + h1 * chord * a.dir[k] + h2 * b.at[k] + h3 * chord * b.dir[k];
      const p = { x: on('x'), y: on('y'), z: on('z') };
      along.push(along.at(-1) + far(p, points.at(-1)));
      points.push(p);
    }
    marks.push(along.at(-1));
  }
  return { points, along, marks, length: along.at(-1) };
}

/** One worm: a head on a path, and a body of segments trailing behind it. */
class Worm {
  constructor(boss, at, dir, segments) {
    Object.assign(this, { boss, x: at.x, y: at.y, z: at.z, dir: { ...dir }, mouth: 0, gape: 0, path: null, went: 0, spot: 0 });
    this.trail = Array.from({ length: 140 }, (_, i) => ({ x: at.x - dir.x * (139 - i), y: at.y - dir.y * (139 - i), z: at.z - dir.z * (139 - i) })); // a point every metre, newest last
    this.segments = segments ?? Array.from({ length: SEGMENTS }, () => ({ boss, plating: PLATING, gone: false, x: at.x, y: at.y, z: at.z, dir: { ...dir } }));
    this.settle();
  }
  follow(knots) { this.path = curve([{ at: { x: this.x, y: this.y, z: this.z }, dir: this.dir }, ...knots]); this.went = 0; this.spot = 0; return this.path; }
  /** Moves the head along its path. Returns true at the end. */
  swim(distance) {
    const p = this.path;
    this.went = Math.min(p.length, this.went + distance);
    while (this.spot < p.along.length - 2 && p.along[this.spot + 1] < this.went) this.spot++;
    const a = p.points[this.spot], b = p.points[this.spot + 1], span = p.along[this.spot + 1] - p.along[this.spot] || 1, k = (this.went - p.along[this.spot]) / span;
    this.x = mix(a.x, b.x, k); this.y = mix(a.y, b.y, k); this.z = mix(a.z, b.z, k);
    const to = unit(b.x - a.x, b.y - a.y, b.z - a.z), e = Math.min(1, distance * 0.35); // no jerks where paths meet
    this.dir = unit(mix(this.dir.x, to.x, e), mix(this.dir.y, to.y, e), mix(this.dir.z, to.z, e));
    for (let last = this.trail.at(-1); far(this, last) >= 1; last = this.trail.at(-1)) {
      const d = far(this, last);
      this.trail.push({ x: last.x + (this.x - last.x) / d, y: last.y + (this.y - last.y) / d, z: last.z + (this.z - last.z) / d });
    }
    if (this.trail.length > 400) this.trail.splice(0, this.trail.length - 140);
    this.settle();
    return this.went >= p.length;
  }
  /** The place on its trail this far behind the head. */
  behind(distance) {
    const last = this.trail.at(-1), over = far(this, last);
    if (distance <= over) { const k = distance / (over || 1); return { x: mix(this.x, last.x, k), y: mix(this.y, last.y, k), z: mix(this.z, last.z, k) }; }
    const back = this.trail.length - 1 - (distance - over), i = Math.max(0, Math.floor(back)), a = this.trail[i], b = this.trail[Math.min(this.trail.length - 1, i + 1)], k = clamp(back - i, 0, 1);
    return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k) };
  }
  /** Lays the body along the trail. */
  settle() {
    this.segments.forEach((s, i) => {
      const at = this.behind(HEAD + SPACING * (i + 0.4)), ahead = this.behind(HEAD + SPACING * (i + 0.4) - 1.5);
      Object.assign(s, at);
      s.dir = unit(ahead.x - at.x, ahead.y - at.y, ahead.z - at.z);
    });
  }
  face(at, most) {
    const want = unit(at.x - this.x, at.y - this.y, at.z - this.z);
    this.dir = unit(mix(this.dir.x, want.x, most), mix(this.dir.y, want.y, most), mix(this.dir.z, want.z, most));
  }
}

export class Devourer {
  constructor(level, map, nav, api, player) {
    Object.assign(this, { level, map, nav, api });
    this.acid = map.lavaLevel;
    this.maxHealth = this.health = HEALTH * (1 + (level - 1) * 0.6) * peak(level).health;
    this.power = (0.8 + (level - 1) * 0.2) * peak(level).power;
    this.tempoBase = Math.min(1.4, 0.93 + (level - 1) * 0.07) + peak(level).tempo;
    this.enraged = false; this.alive = true; this.flash = 0; this.up = 1;
    this.time = 0; this.touchWait = 0; this.moves = 0; this.lastMove = '';
    this.blobs = []; this.bolts = []; this.puddles = []; this.chomps = []; // chomps: where its jaws just closed
    this.wind = 0;
    this.head = new Worm(this, { x: 30, y: this.acid - DEEP, z: 17 }, { x: -1, y: 0, z: 0 });
    this.twin = null;
    this.enter('intro');
  }
  get x() { return this.head.x; }
  get z() { return this.head.z; }
  get tempo() { return this.tempoBase * (this.enraged ? 1.25 : 1); }
  get worms() { return this.twin ? [this.head, this.twin] : [this.head]; }
  get deep() { return this.acid - DEEP; }
  enter(state) { this.state = state; this.clock = 0; this.did = 0; }
  /** True once, when the clock passes a moment. Moments must be asked for in order. */
  at(n, moment) { if (this.did > n || this.clock < moment) return false; this.did = n + 1; return true; }

  /** footing: the last ground the player stood on, so attacks aim at platforms and not thin air. */
  step(dt, player, footing) { this.think(dt, player, footing); this.carry(dt, player); this.harm(dt, player, footing); }
  /** What it decides and does. With friends, only one computer runs this; every computer runs the other two. */
  think(dt, player, footing) {
    this.time += dt;
    this.clock += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.wind = 0;
    const wet = this.worms.map((w) => w.y < this.acid);
    this[this.state](dt, player, footing);
    if (this.twin && this.alive) this.stepTwin(dt, player, footing);
    this.worms.forEach((w, i) => {
      w.mouth += clamp(w.gape - w.mouth, -dt * 7, dt * 3.5);
      if (wet[i] !== undefined && wet[i] !== w.y < this.acid) { this.api.geyser({ x: w.x, y: this.acid, z: w.z }); this.api.sound('breach', w); }
    });
  }
  /** Moves what it has already thrown, and brings eaten islands back. */
  carry(dt, player) {
    stepSlabs(this.map, dt, player);
    for (const w of this.worms) for (const s of w.segments) if (!s.gone && Math.abs(s.y - this.acid) < 2.5 && Math.random() < dt * 9) this.api.splash({ x: s.x, y: this.acid, z: s.z });
    this.stepBlobs(dt);
    this.stepPuddles(dt);
    this.stepBolts(dt);
    for (const c of this.chomps) c.life -= dt;
    this.chomps = this.chomps.filter((c) => c.life > 0);
  }
  /** What hits this player. */
  harm(dt, player, footing) {
    this.touchWait -= dt;
    player.wind = null;
    for (const c of this.chomps) {
      if (c.felt) continue;
      c.felt = true;
      if (flat(player, c) < 5.4 && player.y > c.y - 3 && player.y < c.y + 5) this.crush(player, c);
    }
    if (this.state === 'inhale') this.suck(player, footing); else this.fed = false;
    if (this.alive && this.state !== 'intro') this.touch(player);
    this.sting(dt, player);
    this.boltsHit(player);
  }

  // ---------- Coming and going ----------
  /** Bursts out of the acid, swallows the stairs, then rears up over the gap it made. */
  intro(dt, player) {
    const w = this.head, s = this.map.stairs;
    this.api.shake(this.clock > 5.6 ? 0.5 : 0.2);
    if (this.at(0, 0)) this.api.sound('rumble');
    if (this.clock < 1.8 && Math.floor(this.clock * 12) !== Math.floor((this.clock - dt) * 12)) this.api.geyser({ x: mix(38, 12, this.clock / 1.8), y: this.acid, z: s.z + (Math.random() - 0.5) * 5 }); // a wake, coming for the stairs
    if (this.at(1, 1.7)) w.follow([
      { at: { x: 15, y: this.deep, z: s.z }, dir: unit(-0.3, 1, 0) }, { at: { x: 0, y: 5, z: s.z }, dir: { x: -1, y: 0, z: 0 } }, { at: { x: -14, y: this.deep, z: s.z }, dir: DOWN },
      { at: { x: -6, y: this.deep - 6, z: s.z }, dir: { x: 1, y: 0, z: 0 } }, { at: { x: 0, y: 2, z: s.z - 1 }, dir: UP }, { at: { x: 0, y: 8.5, z: s.z + 1.5 }, dir: unit(0, -0.25, 1) },
    ]);
    if (this.did >= 2) {
      const lunge = w.went < w.path.marks[3];
      w.gape = lunge || this.clock > 5.6 ? 1 : 0;
      w.swim((lunge ? 40 : 26) * dt);
      if (!s.gone && w.went >= w.path.marks[2] - 4) { this.eat(s, true); this.api.sound('chomp'); }
      if (w.went >= w.path.length) w.face({ x: player.x, y: player.y + 1, z: player.z }, dt * 4);
    }
    if (this.at(2, 5.7)) this.api.sound('screech');
    if (this.clock > 7.2) { w.gape = 0; this.leave(w); this.enter('dive'); }
  }
  /** Drops back into the acid from wherever it was rearing. */
  leave(w) {
    const side = { x: w.dir.z, z: -w.dir.x }, d = w.dir;
    w.follow([{ at: { x: w.x + d.x * 5, y: w.y + 0.5, z: w.z + d.z * 5 }, dir: unit(d.x * 0.6 + side.x * 0.5, -0.8, d.z * 0.6 + side.z * 0.5) }, { at: { x: w.x + d.x * 5 + side.x * 5, y: this.deep, z: w.z + d.z * 5 + side.z * 5 }, dir: DOWN }]);
  }
  dive(dt, player, footing) {
    if (this.head.swim(34 * this.tempo * dt)) this.next(player, footing);
  }
  /** Picks what to do next. There is no waiting around in between. */
  next(player, footing) {
    if (!this.enraged && this.health < this.maxHealth * 0.45) { this.enraged = true; this.after = 'split'; this.rearUp(this.head, footing); this.enter('rear'); return; }
    const near = Math.hypot(footing.x, footing.z) < 14; // on the spire
    const high = footing.y > SPIRE.top - 1 || player.y > footing.y + 14; // or trying to stay out of reach
    const pool = near && !high ? ['coil', 'coil', 'inhale', 'spew'] : high ? ['charge', 'charge', 'charge', 'inhale', 'spew'] : ['breach', 'breach', 'breach', 'charge', 'charge', 'inhale', 'inhale', 'spew', 'coil'];
    const pick = this.moves === 0 && !near ? ['breach'] : pool.filter((m) => m !== this.lastMove);
    const move = pick[Math.floor(Math.random() * pick.length)];
    this.lastMove = move; this.moves++;
    if (move === 'breach' || move === 'charge') { this.again = this.enraged ? 1 : 0; this.plan(this.head, move, player, footing); this.enter('hunt'); }
    else if (move === 'coil') { this.climb(this.head); this.enter('coil'); }
    else { this.after = move; this.rearUp(this.head, footing); this.enter('rear'); }
  }

  // ---------- Breach and charge: either worm can do these ----------
  plan(w, kind, player, footing) {
    if (kind === 'breach' && slabAt(this.map, footing)) this.planBreach(w, footing); else this.planCharge(w, player, footing);
  }
  /** Straight up through the ground you are standing on, and away over the edge. */
  planBreach(w, footing) {
    const t = { ...footing }, out = Math.atan2(t.z, t.x) + (Math.random() - 0.5) * 1.1, c = Math.cos(out), s = Math.sin(out);
    const path = w.follow([
      { at: { x: t.x, y: this.deep, z: t.z }, dir: UP }, { at: t, dir: UP },
      { at: { x: t.x + c * 13, y: t.y + 17, z: t.z + s * 13 }, dir: { x: c, y: 0, z: s } }, { at: { x: t.x + c * 27, y: this.deep, z: t.z + s * 27 }, dir: DOWN },
    ]);
    const wait = 1.45 / this.tempo;
    w.job = { kind: 'breach', at: t, hit: path.marks[2], quick: path.marks[2] / wait, bitten: false };
    this.api.warn({ ...t, y: t.y + 0.05 }, 5.6, wait);
    this.api.sound('rumble');
  }
  /** Straight through where you are, at your height, like a train. */
  planCharge(w, player, footing) {
    const air = player.y > footing.y + 6, floor = air ? player.y - 2.5 : footing.y, p = { x: player.x + player.vx * 0.5, y: Math.max(floor, this.acid + 2) + HEAD - 0.4, z: player.z + player.vz * 0.5 };
    const r = Math.hypot(p.x, p.z);
    let a = Math.atan2(p.z, p.x) + Math.PI / 2 + (Math.random() - 0.5) * 0.5;
    if (r < 12) a = Math.random() * TAU;
    if (Math.random() < 0.5) a += Math.PI;
    const d = { x: Math.cos(a), y: 0, z: Math.sin(a) }, on = (k, y = p.y) => ({ x: p.x + d.x * k, y, z: p.z + d.z * k });
    const path = w.follow([
      { at: on(-58, this.deep), dir: unit(d.x, 0.9, d.z) }, { at: on(-36), dir: d }, { at: on(36), dir: d }, { at: on(60, this.deep), dir: DOWN },
    ]);
    w.job = { kind: 'charge', at: p, hit: (path.marks[2] + path.marks[3]) / 2, quick: path.marks[1] / (0.8 / this.tempo), from: on(-46), to: on(46), start: path.marks[1], bitten: false };
    this.api.sound('horn');
  }
  /** Carries out what was planned. Returns true when it is back under. */
  run(w, dt, player) {
    const j = w.job;
    if (j.kind === 'breach') {
      const done = w.swim((w.went < j.hit ? j.quick : 36 * this.tempo) * dt);
      w.gape = w.went < j.hit ? 1 : 0;
      this.api.shake(w.went < j.hit ? 0.2 : 0.3);
      if (!j.bitten && w.went >= j.hit) {
        j.bitten = true;
        const s = slabAt(this.map, j.at);
        if (s) this.eat(s);
        this.api.sound('chomp'); this.api.shake(1);
        this.chomps.push({ x: j.at.x, y: j.at.y, z: j.at.z, life: 0.1 });
      }
      return done;
    }
    const done = w.swim((w.went < j.start ? j.quick : 46 * this.tempo) * dt);
    if (w.went < j.hit) this.api.shake(0.18);
    else j.bitten = true;
    if (w.y > this.acid) for (const s of this.map.slabs) { // whatever is in the way gets eaten too
      if (!s.gone && s.solids.some((o) => w.x > o.x0 - 1.5 && w.x < o.x1 + 1.5 && w.z > o.z0 - 1.5 && w.z < o.z1 + 1.5 && w.y > o.y0 - 1 && w.y < o.y1 + 1)) this.eat(s);
    }
    return done;
  }
  crush(player, from) {
    this.touchWait = 0.9;
    this.api.hurt(TOUCH.head * this.power, from, { shove: 9, how: 'charge' });
    player.vy = Math.max(player.vy, 15); player.flight = null;
    Object.assign(player, { grounded: false, jumped: true, support: null });
  }
  eat(s, forever = false) {
    if (!forever && this.map.slabs.filter((o) => o.gone && !o.forever).length >= MOST_EATEN) return;
    this.api.crumble(s, forever);
    eatSlab(s, forever);
    this.puddles = this.puddles.filter((p) => p.slab !== s);
  }
  hunt(dt, player, footing) {
    if (!this.run(this.head, dt, player)) return;
    if (this.again-- > 0) { this.plan(this.head, this.head.job.kind, player, footing); return; }
    this.head.job = null;
    this.next(player, footing);
  }
  /** After the split, the loose tail hunts on its own while the head carries on. */
  stepTwin(dt, player, footing) {
    const w = this.twin;
    if (w.job) { if (this.run(w, dt, player)) { w.job = null; w.rest = 2.2 / this.tempoBase; } return; }
    w.gape = 0;
    if (w.path && w.went < w.path.length) w.swim(30 * dt);
    w.rest -= dt;
    if (w.rest <= 0 && this.state !== 'split' && this.head.job?.kind !== 'breach') this.plan(w, w.breached ? 'charge' : 'breach', player, footing), w.breached = !w.breached;
  }

  // ---------- Rearing up: inhale and spew ----------
  rearUp(w, footing) {
    const r = Math.hypot(footing.x, footing.z), a = Math.atan2(footing.z, footing.x) + (Math.random() - 0.5) * 0.3, out = r < 14 ? 17.5 : Math.max(RING, r + 14);
    const c = Math.cos(a), s = Math.sin(a), y = Math.max(footing.y + 7.5, this.acid + 13);
    const path = w.follow([
      { at: { x: c * out, y: this.deep, z: s * out }, dir: UP }, { at: { x: c * (out + 1), y: y - 5, z: s * (out + 1) }, dir: UP }, { at: { x: c * (out - 4), y, z: s * (out - 4) }, dir: unit(-c, -0.3, -s) },
    ]);
    this.rising = path.marks[1];
  }
  rear(dt, player) {
    const w = this.head;
    if (w.swim((w.went < this.rising ? Math.max(40, this.rising / 0.9) : 28 * this.tempo) * dt)) this.enter(this.after);
  }
  /** Drags you towards its mouth. An air blast down its throat makes it choke. */
  inhale(dt, player) {
    const w = this.head, { warn, pull } = INHALE;
    w.gape = 1;
    w.face({ x: player.x, y: player.y + 0.9, z: player.z }, dt * 3);
    if (this.at(0, 0)) this.api.sound('alarm');
    if (this.at(1, warn)) this.api.sound('inhale');
    if (this.clock > warn && this.clock < warn + pull) { this.wind = this.pullOn(player); this.api.shake(0.22); }
    if (this.clock > warn + pull + 0.35) { w.gape = 0; this.leave(w); this.enter('dive'); }
  }
  /** How strongly it drags at someone, 0 to 1. */
  pullOn(player) { return clamp((this.clock - INHALE.warn) * 2, 0, 1) * clamp(1.35 - far(this.head, player) / 70, 0.35, 1); }
  suck(player, footing) {
    const w = this.head, { warn, pull, wind, bite } = INHALE;
    if (this.fed || this.clock <= warn || this.clock >= warn + pull) return;
    const to = unit(w.x - player.x, w.y - player.y - 0.9, w.z - player.z), push = wind * (this.enraged ? 1.15 : 1) * this.pullOn(player);
    player.wind = { x: to.x * push, y: player.grounded ? 0 : to.y * push * 0.6, z: to.z * push };
    if (far(w, player) >= bite || this.touchWait > 0) return;
    this.touchWait = 1.4; this.fed = true; // chewed, then spat back out over the arena
    this.api.sound('chomp');
    this.api.hurt(42 * this.power, w, { how: 'bite' });
    const back = unit(footing.x * 0.8 - player.x, 0, footing.z * 0.8 - player.z);
    Object.assign(player, { vx: back.x * 19, vy: 15, vz: back.z * 19, grounded: false, jumped: true, support: null });
    this.swallow();
  }
  /** Its mouth is full: it stops inhaling. */
  swallow() { this.clock = INHALE.warn + INHALE.pull; }
  /** Called for every shot of the air blaster. */
  airBlast(from, aim) {
    const w = this.head;
    if (!['inhale', 'spew'].includes(this.state) || w.mouth < 0.4) return;
    const d = far(from, w), to = unit(w.x - from.x, w.y - from.y, w.z - from.z);
    if (d > INHALE.choke || to.x * aim.x + to.y * aim.y + to.z * aim.z < 0.86) return;
    this.enter('choke');
    this.api.sound('gag');
    this.api.announce('IT CHOKES!');
    this.api.choked();
  }
  choke(dt, player) {
    const w = this.head;
    if (this.at(0, 0)) w.follow([{ at: { x: w.x + w.dir.x * 3, y: w.y - 4, z: w.z + w.dir.z * 3 }, dir: unit(w.dir.x, -0.7, w.dir.z) }]);
    w.gape = 0.75 + 0.25 * Math.sin(this.clock * 17);
    w.swim(9 * dt);
    if (Math.random() < dt * 14) this.api.burst(w, 3, 9, 1.4);
    if (this.clock > 4.6) { this.api.sound('screech'); w.gape = 0; this.leave(w); this.enter('dive'); }
  }
  /** Throws up acid all over the place. What lands on a platform stays there for a while. */
  spew(dt, player, footing) {
    const w = this.head, volley = 11 + Math.min(4, this.level) + (this.enraged ? 6 : 0);
    w.gape = 1;
    w.face({ x: player.x, y: player.y + 5, z: player.z }, dt * 3);
    if (this.at(0, 0)) { this.api.sound('gurgle'); this.thrown = 0; }
    if (this.thrown < volley && this.clock > 0.75 + this.thrown * 0.13) {
      const n = this.thrown++, a = Math.random() * TAU, r = n % 4 ? 3 + Math.random() * 10 : 0;
      const x = footing.x + Math.cos(a) * r + (n % 4 ? 0 : player.vx * 0.9), z = footing.z + Math.sin(a) * r + (n % 4 ? 0 : player.vz * 0.9);
      this.lob({ x: w.x + w.dir.x * 4, y: w.y + w.dir.y * 4, z: w.z + w.dir.z * 4 }, x, z, footing);
      this.api.sound('lob', w);
    }
    if (this.clock > 0.75 + volley * 0.13 + 0.7) { w.gape = 0; this.leave(w); this.enter('dive'); }
  }
  lob(from, x, z, near) {
    const y = Math.max(this.nav.ground(x, z, near.y + 4), this.acid), time = 1.55 / this.tempo;
    this.blobs.push({ from, to: { x, y, z }, t: 0, time, x: from.x, y: from.y, z: from.z });
    if (y > this.acid) this.api.warn({ x, y: y + 0.05, z }, 3.2, time);
  }

  // ---------- Coil: up the spire, firing as it goes ----------
  climb(w) {
    const a0 = Math.atan2(w.z, w.x), turn = Math.random() < 0.5 ? 1 : -1, knots = [], R = 13.6;
    const on = (a, y, r = R) => ({ x: Math.cos(a) * r, y, z: Math.sin(a) * r });
    for (let i = 0; i <= 18; i++) { // two and a bit times round
      const a = a0 + (turn * i * TAU) / 8, k = i / 18;
      knots.push({ at: on(a, mix(this.deep, SPIRE.top + 5, k)), dir: unit(-Math.sin(a) * turn, 0.25, Math.cos(a) * turn) });
    }
    const end = a0 + (turn * 19.5 * TAU) / 8;
    knots.push({ at: on(end, SPIRE.top + 3, 17.5), dir: unit(-Math.sin(end) * turn, -0.8, Math.cos(end) * turn) }, { at: on(end + turn * 0.4, this.deep, 17.5), dir: DOWN });
    w.follow(knots);
    this.volleys = 0;
    this.api.sound('rumble');
    this.api.warn({ x: 0, y: 2.05, z: 0 }, 11, 1.3);
  }
  coil(dt, player, footing) {
    const w = this.head;
    this.api.shake(0.15);
    if (this.clock > 2 + this.volleys * (0.85 / this.tempo) && w.went < w.path.length * 0.9) this.broadside(this.volleys++, player, footing);
    if (w.swim(this.approach(w, 43 * this.tempo, 2) * dt)) this.next(player, footing);
  }
  /** How fast to climb. It may have chased someone far out of the arena, so however long the way back is, it takes no more than `most` seconds. */
  approach(w, speed, most) { return w.went < w.path.marks[1] ? Math.max(speed, w.path.marks[1] / most) : speed; }
  /** A ring of bolts with gaps to slip through, at the height you are standing, plus one from the body aimed at you. */
  broadside(n, player, footing) {
    this.api.sound('spit', this.head);
    const y = footing.y + (n % 3 === 2 ? 0.7 : 1.1), count = 20 + Math.min(8, this.level) + (this.enraged ? 6 : 0);
    if (Math.hypot(player.x, player.z) > 15) for (let i = 0; i < count; i++) {
      const a = ((i + (n % 2) / 2) / count) * TAU, c = Math.cos(a), s = Math.sin(a);
      this.bolts.push({ x: c * 14, y, z: s * 14, vx: c * BOLT_SPEED, vy: 0, vz: s * BOLT_SPEED, life: 4 });
    }
    const shown = this.head.segments.filter((s) => !s.gone && s.y > this.acid + 1);
    for (let i = 0; i < (this.enraged ? 3 : 2) && shown.length; i++) {
      const from = shown[Math.floor(Math.random() * shown.length)], to = unit(player.x - from.x, player.y + 0.9 - from.y, player.z - from.z), v = BOLT_SPEED * 1.35;
      this.bolts.push({ x: from.x, y: from.y, z: from.z, vx: to.x * v, vy: to.y * v, vz: to.z * v, life: 4 });
    }
  }

  // ---------- Splitting in two ----------
  split(dt, player) {
    const w = this.head;
    w.gape = 1;
    this.api.shake(0.45);
    w.face({ x: player.x, y: player.y + 4, z: player.z }, dt * 3);
    if (this.at(0, 0)) this.api.sound('screech');
    if (this.at(1, 0.9)) {
      const cut = w.segments.length - TWIN, loose = w.segments.splice(cut), from = loose[0];
      this.twin = new Worm(this, from, from.dir, loose);
      this.twin.trail = w.trail.slice(0, Math.max(100, w.trail.length - Math.round(HEAD + SPACING * cut)));
      this.twin.rest = 2.6;
      this.twin.follow([{ at: { x: from.x, y: this.deep, z: from.z }, dir: DOWN }]);
      this.api.pop({ x: from.x, y: Math.max(from.y, this.acid + 1), z: from.z }, 9);
      this.api.announce('IT SPLITS IN TWO');
    }
    if (this.clock > 2) { w.gape = 0; this.leave(w); this.enter('dive'); }
  }

  // ---------- The end ----------
  dying(dt, player) {
    const all = this.worms.flatMap((w) => w.segments).reverse(), left = all.filter((s) => !s.gone);
    this.api.shake(0.5);
    if (this.did === 0) { this.did = 1; this.api.sound('screech'); this.climb(this.head); this.popWait = 0.7; }
    for (const w of this.worms) w.gape = 0.5 + 0.5 * Math.sin(this.clock * 20);
    this.head.swim(this.approach(this.head, this.head.y < this.acid ? 60 : 30, 0.8) * dt); // the end has to be seen
    this.popWait -= dt;
    if (this.popWait <= 0 && left.length) { // it bursts from the tail forwards
      this.popWait = 4.2 / all.length;
      const s = left[0];
      s.gone = true;
      this.api.pop({ x: s.x, y: Math.max(s.y, this.acid + 1), z: s.z }, 6);
    } else if (!left.length && this.popWait <= -0.3) {
      this.api.pop(this.head, 14); this.api.sound('slam');
      for (const s of this.map.slabs) s.wait = Math.min(s.wait, 0.3);
      this.enter('gone'); this.up = 0;
      this.api.bossDone();
    }
  }
  gone() {}

  // ---------- Things it leaves in the world ----------
  stepBlobs(dt) {
    for (const b of this.blobs) {
      b.t += dt / b.time;
      const k = Math.min(1, b.t);
      b.x = mix(b.from.x, b.to.x, k); b.z = mix(b.from.z, b.to.z, k); b.y = mix(b.from.y, b.to.y, k) + 56 * k * (1 - k);
      if (k < 1) continue;
      const slab = slabAt(this.map, b.to);
      if (b.to.y <= this.acid) this.api.splash(b.to);
      else {
        this.api.explosion(b.to, 3.2, null, { damage: 15 * this.power, how: 'blob' });
        if (Math.abs(this.nav.ground(b.to.x, b.to.z, b.to.y + 0.3) - b.to.y) < 0.1) this.puddles.push({ ...b.to, r: 2.6, life: 6, slab });
      }
    }
    this.blobs = this.blobs.filter((b) => b.t < 1);
    if (this.puddles.length > 24) this.puddles.shift();
  }
  stepPuddles(dt) {
    for (const p of this.puddles) p.life -= dt;
    this.puddles = this.puddles.filter((p) => p.life > 0);
  }
  sting(dt, player) {
    this.stingWait = (this.stingWait ?? 0) - dt;
    for (const p of this.puddles) {
      if (this.stingWait > 0 || !player.grounded || flat(p, player) > p.r || Math.abs(player.y - p.y) > 0.6) continue;
      this.stingWait = 0.5;
      this.api.hurt(8 * this.power, p, { how: 'puddle' });
    }
  }
  stepBolts(dt) {
    for (const b of this.bolts) {
      b.life -= dt;
      const v = Math.hypot(b.vx, b.vy, b.vz), wall = raycast(this.map.solids, b, { x: b.vx / v, y: b.vy / v, z: b.vz / v }, v * dt);
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (wall) b.life = 0;
    }
    this.bolts = this.bolts.filter((b) => b.life > 0);
  }
  boltsHit(player) {
    for (const b of this.bolts) {
      if (flat(b, player) < 0.4 + BOLT_RADIUS && b.y > player.y - BOLT_RADIUS && b.y < player.y + player.height + BOLT_RADIUS) {
        b.life = 0; this.api.spent?.(b);
        this.api.hurt(12 * this.power, { x: b.x - b.vx, z: b.z - b.vz }, { how: 'bolt' });
      }
    }
    this.bolts = this.bolts.filter((b) => b.life > 0);
  }
  /** Touching any part of it hurts a lot and throws you off, so hugging it is a bad idea. */
  touch(player) {
    if (this.touchWait > 0) return;
    const c = { x: player.x, y: player.y + 0.9, z: player.z };
    for (const w of this.worms) {
      const head = far(c, w) < HEAD + 0.5, part = head ? w : w.segments.find((s) => !s.gone && far(c, s) < GIRTH + 0.5);
      if (!part) continue;
      this.touchWait = 0.8;
      const away = unit(c.x - part.x, 0, c.z - part.z);
      this.api.hurt((head ? TOUCH.head : TOUCH.body) * this.power, { x: player.x - away.x, z: player.z - away.z }, { shove: 20, how: 'touch' });
      return;
    }
  }
  bump() { return null; } // it deals with that itself, above

  // ---------- For players on other computers ----------
  /** Everything needed to draw it and be hit by it. Bolts, blobs and chomps are sent when they appear. */
  pack() {
    const { state, clock, up, wind, enraged, health, maxHealth, time } = this, at = (p) => [p.x, p.y, p.z];
    return {
      state, clock, up, wind, enraged, health, maxHealth,
      worms: this.worms.map((w) => ({
        at: at(w), dir: at(w.dir), mouth: w.mouth, gape: w.gape, hot: w.flash > time,
        job: w.job ? { kind: w.job.kind, bitten: w.job.bitten, from: w.job.from && at(w.job.from), to: w.job.to && at(w.job.to) } : null,
        body: w.segments.map((s) => [s.x, s.y, s.z, s.dir.x, s.dir.y, s.dir.z]), look: w.segments.map((s) => (s.gone ? 'g' : s.plating > 0 ? 'p' : 'b') + (s.flash > time ? '!' : '')).join(' '),
      })),
    };
  }
  unpack(s) {
    const at = ([x, y, z]) => ({ x, y, z }), { worms, ...rest } = s;
    if (s.state === 'dying' && this.alive) { this.alive = false; this.bolts = []; this.blobs = []; this.puddles = []; }
    Object.assign(this, rest);
    const all = this.worms.flatMap((w) => w.segments); // the same pieces in the same order, however they are divided
    if (worms.length > 1) this.twin ??= { boss: this, segments: [] };
    this.worms.forEach((w, n) => {
      const p = worms[n], looks = p.look.split(' ');
      Object.assign(w, at(p.at), { dir: at(p.dir), mouth: p.mouth, gape: p.gape, flash: p.hot ? this.time + 1 : 0, job: p.job && { ...p.job, from: p.job.from && at(p.job.from), to: p.job.to && at(p.job.to) } });
      w.segments = all.splice(0, p.body.length);
      w.segments.forEach((o, i) => {
        const [x, y, z, dx, dy, dz] = p.body[i], look = looks[i];
        Object.assign(o, { x, y, z, dir: { x: dx, y: dy, z: dz }, gone: look[0] === 'g', plating: look[0] === 'p' ? 1 : 0, flash: look.endsWith('!') ? this.time + 1 : 0 });
      });
    });
  }
  /** Names for its parts, so two computers can mean the same one. */
  nameOf(part) { const n = this.worms.indexOf(part); return n >= 0 ? `w${n}` : `s${this.worms.flatMap((w) => w.segments).indexOf(part)}`; }
  part(name) { return name[0] === 'w' ? this.worms[name.slice(1)] : this.worms.flatMap((w) => w.segments)[name.slice(1)]; }

  // ---------- Being shot ----------
  hit(o, d, reach) {
    if (!this.alive || this.state === 'intro') return null;
    let best = null;
    if (d.y < 0) reach = Math.min(reach, Math.max(0, (o.y - this.acid) / -d.y)); // the acid stops bullets
    const test = (target, r, crit) => { const t = raySphere(o, d, target, r); if (t !== null && t < (best?.t ?? reach)) best = { t, target, crit, blocked: false }; };
    for (const w of this.worms) {
      if (w.y > this.acid - 2) test(w, HEAD, w.mouth > 0.4 || this.state === 'choke');
      for (const s of w.segments) if (!s.gone && s.y > this.acid - 2) test(s, s.plating > 0 ? GIRTH : GIRTH * 0.86, s.plating <= 0);
    }
    return best;
  }
  /** part: the segment or head that was hit. Returns true when this finished it off. */
  damage(amount, part) {
    if (!this.alive) return false;
    this.health = Math.max(0, this.health - amount);
    if (part) part.flash = this.time + 0.09;
    if (part?.plating > 0) {
      part.plating -= amount;
      if (part.plating <= 0) { this.api.unplate(part); this.api.sound('clang', part); }
    }
    if (this.health > 0) return false;
    this.alive = false; this.bolts = []; this.blobs = []; this.puddles = [];
    for (const w of this.worms) w.job = null;
    this.enter('dying');
    return true;
  }
}
