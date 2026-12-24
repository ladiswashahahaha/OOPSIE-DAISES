// How the swappable weapons work once they are fired: things that fly, bounce, pull and stick.
// Plain bullets are in main.js. No graphics in here: arsenalview.js draws what the lists say.
import { raycast, GRAVITY } from './world.js';
import { boostPlayer, pushPlayer } from './player.js';

const WASP = { speed: 46, turn: 9, life: 2.2, sight: 0.8 };   // turn: radians per second. sight: cosine of how wide they look
const SAW = { speed: 48, life: 4, again: 0.22 };              // again: seconds before it can cut the same enemy again
const PUMPKIN = { speed: 34, lift: 5, life: 5 };
const SCOOT = { speed: 62, lift: 2 };
const TOSS = { speed: 26, lift: 4 };
const HOOK = { speed: 27, time: 1.7, close: 2.4, heavy: 1.5 }; // heavy: enemies weighing more than this pull you instead
const DASH = { time: 0.26, grace: 0.32 };
const SLOW = 0.35;                                            // how fast things still move in molasses
export const NUKE = { fuse: 3, speed: 130, reach: 280 };        // fuse: seconds from landing until it goes off. speed: of the wave that hurts
const OPENING = { nuke: 'nukeArm', tulip: 'tulipOpen', jar: 'jarBreak', shroom: 'shroomGrow' };
const BANANA = { out: 0.65, speed: 62, home: 46, life: 4, catch: 1.7 }; // out: seconds before it turns round
const ARROW = { speed: 60, more: 70, drop: 7, life: 3 };         // more: extra speed with a full pull
const BURR = { speed: 85, life: 1.2, most: 60, trap: 9, near: 1.9 }; // trap: seconds that one on a wall waits. near: what sets it off
const MELON = { speed: 31, size: 0.55, life: 4.5, again: 0.7, more: 0.2 }; // more: how much stronger it gets with every hit
const GNOMES = 3;
const PIGEON = { speed: 27, life: 5 };
const REWIND = 3;                                             // seconds
const DRIFT = 3.5;                                            // how fast a bubble floats off, metres per second
const SHROOMS = 2;                                            // more than this and the oldest one wilts

const size = (v) => Math.hypot(v.x, v.y, v.z);
const minus = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const along = (p, d, t) => ({ x: p.x + d.x * t, y: p.y + d.y * t, z: p.z + d.z * t });
const unit = (v) => { const l = size(v) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;

export class Arsenal {
  /**
   * game: { foes(), solids(), player(), floor(), strike(target, damage, at, crit, quiet, by), shove(e, dir, force), nudge(e, x, y, z), sound(name, at), burst,
   *   boom(at, radius, look), beam(from, to, colour), landed(g, at, hit), gadgets, guest()?: true if a friend's computer moves the enemies,
   *   warp(e, at): puts an enemy somewhere else, place(at, health): puts you somewhere else, health(): yours,
   *   caught(g): a banana is back in your hand, streak(from, to, colour): a line of light,
   *   look()?: { from, dir }, where your eyes are and where they point,
   *   nuke(at, left): a nuclear bomb ticks, left seconds to go, or goes off at 0,
   *   scorch(at)?: hands the harm it does to the battle, and returns true if there is one }
   */
  constructor(game) { this.game = game; this.shrooms = SHROOMS; this.reset(); }
  reset() { this.shots = []; this.fields = []; this.hook = null; this.dash = null; this.trail = []; this.clock = 0; }

  /** A nuclear bomb is out there that hasn't gone off yet. */
  get armed() { return this.shots.some((s) => s.kind === 'nuke') || this.fields.some((f) => f.kind === 'nuke' && f.age < NUKE.fuse); }

  // ---------- Primaries and secondaries ----------
  /** Lets something fly. dir: a unit vector. power: how much harder it hits right now. drawn: how far a bow was pulled, 0 to 1. */
  launch(g, from, dir, power, drawn = 1) {
    const s = { ...along(from, dir, 0.5), kind: g.shot, g, power, dir: { ...dir }, age: 0 };
    if (g.shot === 'wasp') s.target = this.nearest(from, dir, WASP.sight, 70);
    if (g.shot === 'saw') { s.left = g.bounces; s.cut = new Map(); }
    if (g.shot === 'pumpkin') Object.assign(s, { vx: dir.x * PUMPKIN.speed, vy: dir.y * PUMPKIN.speed + PUMPKIN.lift, vz: dir.z * PUMPKIN.speed });
    if (g.shot === 'post') Object.assign(s, { vx: dir.x * PUMPKIN.speed * 1.15, vy: dir.y * PUMPKIN.speed * 1.15 + 3, vz: dir.z * PUMPKIN.speed * 1.15 });
    if (g.shot === 'wheel') s.cut = new Map();
    if (g.shot === 'scoot') Object.assign(s, { vx: dir.x * SCOOT.speed, vy: dir.y * SCOOT.speed + SCOOT.lift, vz: dir.z * SCOOT.speed });
    if (g.shot === 'banana') s.cut = new Set();
    if (g.shot === 'arrow') { const v = ARROW.speed + ARROW.more * drawn; Object.assign(s, { vx: dir.x * v, vy: dir.y * v, vz: dir.z * v, met: new Set(), drawn, left: drawn > 0.95 ? g.pierce : 1, power: power * (g.draw.least + (1 - g.draw.least) * drawn ** 1.5) }); }
    if (g.shot === 'melon') Object.assign(s, { vx: dir.x * MELON.speed, vy: dir.y * MELON.speed + 1, vz: dir.z * MELON.speed, cut: new Map(), hits: 0 });
    if (g.shot === 'gnome') Object.assign(s, { vx: dir.x * TOSS.speed, vy: dir.y * TOSS.speed + TOSS.lift, vz: dir.z * TOSS.speed });
    if (g.shot === 'pigeon') s.look = () => this.game.look?.();
    this.shots.push(s);
    return s;
  }
  /** The enemy closest to a direction, in sight. narrow: cosine of how far off it may be. */
  nearest(from, dir, narrow, far, not = null) {
    const foes = this.game.foes();
    let best = null, most = narrow;
    for (const e of foes.list) {
      if (!e.alive || e.appear > 0 || not?.has(e)) continue;
      const to = minus(foes.centre(e), from), d = size(to), k = dot(to, dir) / (d || 1);
      if (d < far && k > most && this.game.gadgets.clear(from, foes.centre(e))) { best = e; most = k; }
    }
    return best;
  }
  hurt(target, g, damage, at, crit = false, quiet = false) {
    damage = this.game.gadgets.shot?.(g, target, damage, crit, at) ?? damage;
    this.game.strike(target, damage, at, crit, quiet, g.id);
    if (g.burn && !target.look && target.alive !== false) this.game.gadgets.ignite(target, g.burn, at, g.id);
  }
  /** Lightning Rod: hits what you aim at, or the enemy closest to it, and jumps on from there. Returns where it went. */
  bolt(g, from, dir, power) {
    const foes = this.game.foes(), wall = raycast(this.game.solids(), from, dir, 120), straight = foes.hit(from, dir, wall?.t ?? 120, true);
    const first = straight ?? (() => { const e = this.nearest(from, dir, 0.985, 60); return e && { target: e, t: size(minus(foes.centre(e), from)), helped: true }; })();
    const end = first ? (first.helped ? foes.centre(first.target) : along(from, dir, first.t)) : along(from, dir, wall?.t ?? 120), path = [end];
    if (!first) return path;
    const seen = new Set([first.target]);
    let damage = g.damage * power, at = end;
    this.hurt(first.target, g, damage * (first.crit ? 1.5 : 1), end, first.crit);
    if (first.target.body) this.game.shove(first.target, { x: dir.x, y: 0.2, z: dir.z }, g.shove);
    this.game.landed(g, end, first);
    for (let i = 0; i < g.chain.more; i++) {
      let next = null, far = g.chain.range;
      for (const e of foes.list) {
        if (!e.alive || seen.has(e) || e.appear > 0) continue;
        const c = foes.centre(e), d = size(minus(c, at));
        if (d < far && this.game.gadgets.clear(at, c)) { next = { e, c }; far = d; }
      }
      if (!next) break;
      seen.add(next.e); damage *= g.chain.share; at = next.c; path.push(at);
      this.hurt(next.e, g, damage, at);
    }
    return path;
  }
  /** Snapdragon: one lick of fire over everything in front of you, less further away. Returns how far it got. */
  breathe(g, from, dir, power) {
    const foes = this.game.foes(), { range, width } = g.cone;
    let quiet = false; // one hit marker for each lick, however many it burns
    for (const e of [...foes.list]) {
      if (!e.alive) continue;
      const c = foes.centre(e), to = minus(c, from), d = size(to), way = unit(to);
      if (d > range || (d > 1.5 && dot(way, dir) < width) || !this.game.gadgets.clear(from, c)) continue;
      if (foes.shielded?.(e, way)) { this.game.sound('clang', c); continue; }
      const push = g.shove / (e.weight ?? 1); // a plain push: a real shove would interrupt them ten times a second
      this.game.nudge(e, way.x * push, 0, way.z * push);
      this.hurt(e, g, g.damage * power * (1 - 0.4 * (d / range)), c, false, quiet); quiet = true;
    }
    const wall = raycast(this.game.solids(), from, dir, range), big = foes.hit(from, dir, wall?.t ?? range);
    if (big && !foes.list.includes(big.target)) this.hurt(big.target, g, g.damage * power, along(from, dir, big.t), false, quiet);
    return big && !foes.list.includes(big.target) ? big.t : wall?.t ?? range;
  }

  // ---------- Gadgets ----------
  /** Uses the gadget in your hand. Returns false when it does nothing, so the charge isn't lost. */
  use(g, from, dir) {
    if (g.use === 'hook') return this.cast(g, from, dir);
    if (g.use === 'swap') return this.swap(g, from, dir);
    if (g.use === 'rewind') return this.rewind(g);
    if (g.use === 'dash') {
      const p = this.game.player();
      boostPlayer(p, dir, g.push);
      if (dir.y > -0.35) pushPlayer(p, 0, Math.max(0, 2.5 - p.vy), 0); // a dash along the floor skims over it
      this.dash = { time: DASH.time, g, dir: { ...dir }, met: new Set() };
      this.game.gadgets.grace = Math.max(this.game.gadgets.grace, DASH.grace);
      return true;
    }
    this.shots.push({ ...along(from, dir, 0.5), kind: g.use, g, dir: { ...dir }, age: 0, vx: dir.x * TOSS.speed, vy: dir.y * TOSS.speed + TOSS.lift, vz: dir.z * TOSS.speed });
    return true;
  }
  cast(g, from, dir) {
    const foes = this.game.foes(), { range, force } = g.air, wall = raycast(this.game.solids(), from, dir, range);
    let hit = foes.hit(from, dir, wall?.t ?? range);
    if (!hit && !wall) { const e = this.nearest(from, dir, 0.975, range); if (e) hit = { target: e, t: size(minus(foes.centre(e), from)) }; }
    if (!hit && !wall) return false;
    const e = hit && foes.list.includes(hit.target) ? hit.target : null;
    if (e) this.touch(e, g);
    if (e && (e.weight ?? 1) <= HOOK.heavy) { // light enough to reel in
      const at = foes.centre(e), to = minus(from, at), d = size(to);
      this.game.shove(e, unit({ x: to.x, y: to.y + d * 0.22, z: to.z }), Math.min(force * 1.25, 7 + d * 1.1) * (e.weight ?? 1));
      this.hook = { target: e, at, time: 0.35, g, reel: true };
    } else this.hook = { target: e, at: e ? foes.centre(e) : along(from, dir, hit?.t ?? wall.t), time: HOOK.time, g, reel: false, slow: 0, far: Infinity };
    this.game.sound('hooked', this.hook.at);
    return true;
  }
  /** Switcheroo: you there, them here. Both keep the speed they had. */
  swap(g, from, dir) {
    const foes = this.game.foes(), wall = raycast(this.game.solids(), from, dir, g.air.range), hit = foes.hit(from, dir, wall?.t ?? g.air.range);
    const e = hit && foes.list.includes(hit.target) ? hit.target : this.nearest(from, dir, 0.97, g.air.range);
    if (!e?.body || !this.game.place) return false;
    const p = this.game.player(), here = { x: p.x, y: p.y + 0.05, z: p.z }, there = { x: e.body.x, y: e.body.y + 0.05, z: e.body.z };
    this.game.warp(e, here); this.game.place(there);
    this.touch(e, g);
    for (const at of [here, there]) this.game.burst({ x: at.x, y: at.y + 1, z: at.z }, ['#ffffff', '#ff5fb0', '#5fe0ff'], 22, 8, 1);
    this.game.streak?.({ x: here.x, y: here.y + 1, z: here.z }, { x: there.x, y: there.y + 1, z: there.z }, '#ff5fb0');
    this.game.sound('swap', there);
    this.game.gadgets.grace = Math.max(this.game.gadgets.grace, 0.35); // time to see where you are
    return true;
  }
  /** Sundial: back along your own trail. */
  rewind(g) {
    const [spot] = this.trail, p = this.game.player(), foes = this.game.foes();
    if (!spot || !this.game.place) return false;
    const at = { x: p.x, y: p.y + 1, z: p.z };
    for (const e of foes.list) {
      const to = minus(foes.centre(e), at), d = size(to);
      if (!e.alive || !e.body || d > g.air.range) continue;
      const flat = Math.hypot(to.x, to.z) || 1;
      this.game.shove(e, { x: to.x / flat, y: 0.4, z: to.z / flat }, g.air.force);
      this.touch(e, g);
    }
    this.game.boom(at, g.air.range, 'pop');
    for (const t of this.trail.filter((_, i) => i % 4 === 0)) this.game.burst({ x: t.x, y: t.y + 1, z: t.z }, ['#ffd23f', '#fff3a0'], 1, 1, 0.8);
    this.game.place(spot, spot.health);
    this.trail = [];
    return true;
  }
  /** What frost and pollen do, for whatever a gadget got hold of. */
  touch(e, g) {
    if (g.air.chill) this.game.gadgets.chill(e, g.air.chill);
    if (g.air.mark) this.game.gadgets.mark(e, g.air.mark);
  }
  letGo() { this.hook = null; }

  // ---------- Every step ----------
  /** Before enemies and bullets move: remembers where everything stuck in molasses is. */
  before() {
    const jars = this.fields.filter((f) => f.kind === 'jar'), foes = this.game.foes();
    this.stuck = [];
    if (!jars.length) return;
    const inside = (c) => jars.find((f) => size(minus(c, f)) < f.radius);
    if (!this.game.guest?.()) for (const e of foes.list) { const jar = e.alive && inside(foes.centre(e)); if (jar) { this.stuck.push([e.body, { x: e.body.x, y: e.body.y, z: e.body.z }]); this.touch(e, jar.g); } }
    for (const s of foes.horde?.shots ?? []) if (inside(s)) this.stuck.push([s, { x: s.x, y: s.y, z: s.z }]);
  }
  /** After they moved: takes most of it back. */
  after() {
    for (const [b, was] of this.stuck) {
      if (Math.hypot(b.x - was.x, b.y - was.y, b.z - was.z) > 2) continue; // it was moved somewhere else entirely
      for (const k of ['x', 'y', 'z']) b[k] = was[k] + (b[k] - was[k]) * SLOW;
    }
  }
  step(dt, jump) {
    const p = this.game.player();
    if (this.hook) this.pull(dt, p, jump);
    if (this.dash) this.barge(dt, p);
    this.clock += dt;
    if (this.game.place && this.clock - (this.trail.at(-1)?.time ?? -1) >= 0.05) this.trail.push({ x: p.x, y: p.y, z: p.z, health: this.game.health(), time: this.clock });
    while (this.trail.length && this.clock - this.trail[0].time > REWIND) this.trail.shift();
    this.carryOn(dt);
  }
  /** Whatever already left your hands. This goes on when you are knocked out: a bomb you threw still has to go off. */
  carryOn(dt) {
    const p = this.game.player();
    const flying = this.shots;
    this.shots = [];
    for (const s of flying) { s.age += dt; if (this[s.kind](s, dt, p)) this.shots.push(s); }
    for (const f of this.fields) { f.age += dt; f.left -= dt; if (f.kind === 'tulip') this.suck(f, dt); if (f.kind === 'shroom') this.bounce(f, p); if (f.kind === 'nuke') this.countdown(f, dt); if (f.kind === 'prickle') this.cling(f); if (f.kind === 'gnome') this.guard(f, dt); if (f.kind === 'bubble') this.float(f, dt, p); }
    this.fields = this.fields.filter((f) => f.left > 0);
  }
  pull(dt, p, jump) {
    const h = this.hook, foes = this.game.foes();
    h.time -= dt;
    if (h.target) { if (!h.target.alive) { this.hook = null; return; } h.at = foes.centre(h.target); }
    if (h.time <= 0) { this.hook = null; return; }
    if (h.reel) return;
    const to = minus(h.at, { x: p.x, y: p.y + 1, z: p.z }), far = size(to), dir = unit(to);
    h.slow = far > h.far - 3 * dt ? h.slow + dt : 0; h.far = far; // getting nowhere: something is in the way
    if (far < HOOK.close || h.slow > 0.2 || (jump && h.time < HOOK.time - 0.12)) {
      if (far < HOOK.close + 1 || jump) pushPlayer(p, 0, Math.max(0, 7 - p.vy), 0); // hop up onto the ledge
      this.hook = null; return;
    }
    // Keeps any speed you already have that way, and swings the rest of it round towards the hook.
    const pace = Math.max(HOOK.speed * (h.g.air.force / 24), p.vx * dir.x + p.vy * dir.y + p.vz * dir.z), k = 1 - Math.exp(-9 * dt);
    p.vx += (dir.x * pace - p.vx) * k; p.vy += (dir.y * pace - p.vy) * k + GRAVITY * dt; p.vz += (dir.z * pace - p.vz) * k;
    Object.assign(p, { grounded: false, sliding: false, support: null, jumped: true, flight: null });
  }
  barge(dt, p) {
    const d = this.dash, foes = this.game.foes(), chest = { x: p.x, y: p.y + 1, z: p.z }, { air } = d.g;
    d.time -= dt;
    for (const e of foes.list) {
      if (!e.alive || d.met.has(e)) continue;
      const to = minus(foes.centre(e), chest);
      if (size(to) > air.range) continue;
      d.met.add(e);
      const flat = Math.hypot(to.x, to.z) || 1;
      if (!foes.punted?.(e, { x: to.x / flat, y: 0, z: to.z / flat })) this.game.shove(e, unit({ x: to.x / flat + d.dir.x, y: 0.4, z: to.z / flat + d.dir.z }), air.force);
      this.touch(e, d.g);
      this.game.sound('shoved', chest);
    }
    if (air.sweep) this.sweep(chest, air.range);
    if (d.time <= 0) this.dash = null;
  }
  /** Crosswind: bullets near here are gone without bursting. */
  sweep(at, range) { for (const s of this.game.foes().horde?.shots ?? []) if (size(minus(s, at)) < range) { s.health = 0; this.game.burst(s, ['#ffffff', '#8fe6ff'], 2, 4, 0.7); } }

  // ---------- Things in the air: each returns whether it flies on ----------
  wasp(s, dt) {
    const foes = this.game.foes();
    if (s.age > WASP.life) return false;
    if (!s.target?.alive) s.target = s.age > 0.1 ? this.nearest(s, s.dir, 0.2, 30) : s.target;
    if (s.target?.alive) { // turns towards it, no faster than a wasp can
      const want = unit(minus(foes.centre(s.target), s)), angle = Math.acos(Math.max(-1, Math.min(1, dot(want, s.dir)))), k = angle < 1e-3 ? 1 : Math.min(1, (WASP.turn * dt) / angle);
      s.dir = unit({ x: s.dir.x + (want.x - s.dir.x) * k, y: s.dir.y + (want.y - s.dir.y) * k, z: s.dir.z + (want.z - s.dir.z) * k });
    }
    const far = WASP.speed * dt, wall = raycast(this.game.solids(), s, s.dir, far), hit = foes.hit(s, s.dir, wall?.t ?? far, true), at = along(s, s.dir, hit?.t ?? wall?.t ?? far);
    Object.assign(s, at);
    if (hit?.blocked) this.game.sound('clang', at);
    else if (hit) this.hurt(hit.target, s.g, s.g.damage * s.power, at);
    if (hit || wall) { this.game.landed(s.g, at, hit); this.game.burst(at, ['#ffc21a', '#17131d'], 3, 3, 0.5); return false; }
    return true;
  }
  saw(s, dt) {
    const foes = this.game.foes();
    if (s.age > SAW.life) return false;
    const far = SAW.speed * dt, wall = raycast(this.game.solids(), s, s.dir, far), reach = wall?.t ?? far;
    for (const e of [...foes.list]) { // wide enough to cut what it only just passes
      if (!e.alive || (s.cut.get(e) ?? -1) > s.age) continue;
      const c = foes.centre(e), to = minus(c, s), t = Math.max(0, Math.min(reach, dot(to, s.dir))), near = along(s, s.dir, t);
      if (Math.hypot(near.x - c.x, near.z - c.z) > 1.05 || Math.abs(near.y - c.y) > 1.2) continue;
      s.cut.set(e, s.age + SAW.again);
      if (foes.shielded?.(e, s.dir)) return this.rebound(s, { x: -s.dir.x, y: 0, z: -s.dir.z }, near);
      this.hurt(e, s.g, s.g.damage * s.power, near);
      this.game.shove(e, { x: s.dir.x, y: 0.2, z: s.dir.z }, s.g.shove);
      this.game.landed(s.g, near, { target: e });
    }
    const big = foes.hit(s, s.dir, reach, true);
    if (big && !foes.list.includes(big.target)) {
      const at = along(s, s.dir, big.t);
      this.hurt(big.target, s.g, s.g.damage * s.power, at);
      if (!big.target.look) { this.game.landed(s.g, at, big); return this.rebound(s, { x: -s.dir.x, y: 0.25, z: -s.dir.z }, along(at, s.dir, -0.6)); }
    }
    Object.assign(s, along(s, s.dir, wall ? Math.max(0, wall.t - 0.05) : far));
    return wall ? this.rebound(s, wall.normal, s) : true;
  }
  rebound(s, normal, at) {
    const n = unit(normal), k = 2 * dot(s.dir, n);
    Object.assign(s, { x: at.x, y: at.y, z: at.z });
    s.dir = unit({ x: s.dir.x - n.x * k, y: s.dir.y - n.y * k, z: s.dir.z - n.z * k });
    this.game.sound('sawBounce', at);
    this.game.burst(at, ['#ffffff', '#ffd23f', '#ffb13d'], 6, 7, 0.6);
    return --s.left >= 0;
  }
  banana(s, dt, p) {
    const foes = this.game.foes(), body = s.home?.() ?? p, hand = { x: body.x, y: body.y + 1.2, z: body.z };
    if (s.age > BANANA.life) return false;
    if (!s.back && s.age > BANANA.out) { s.back = true; s.cut.clear(); }
    if (s.back) {
      const to = minus(hand, s);
      if (size(to) < BANANA.catch) { this.game.caught?.(s.g); return false; }
      s.dir = unit(to);
    }
    const far = dt * (s.back ? Math.min(BANANA.home, 12 + (s.age - BANANA.out) * 130) : 6 + BANANA.speed * (1 - s.age / BANANA.out));
    const wall = s.back ? null : raycast(this.game.solids(), s, s.dir, far), reach = wall?.t ?? far; // on its way home nothing stops it
    for (const e of [...foes.list]) {
      if (!e.alive || s.cut.has(e)) continue;
      const c = foes.centre(e), t = Math.max(0, Math.min(reach, dot(minus(c, s), s.dir))), near = along(s, s.dir, t);
      if (Math.hypot(near.x - c.x, near.z - c.z) > 1.1 || Math.abs(near.y - c.y) > 1.25) continue;
      s.cut.add(e);
      if (!s.back && foes.shielded?.(e, s.dir)) { this.game.sound('clang', near); s.age = Math.max(s.age, BANANA.out); break; } // comes back into its back
      this.hurt(e, s.g, s.g.damage * s.power, near);
      this.game.nudge(e, s.dir.x * s.g.shove, 0, s.dir.z * s.g.shove);
      this.game.landed(s.g, near, { target: e });
    }
    const big = foes.hit(s, s.dir, reach, true);
    if (big && !foes.list.includes(big.target) && !s.cut.has(big.target)) {
      const at = along(s, s.dir, big.t);
      s.cut.add(big.target);
      this.hurt(big.target, s.g, s.g.damage * s.power, at); this.game.landed(s.g, at, big);
      if (!s.back && !big.target.look) s.age = Math.max(s.age, BANANA.out);
    }
    Object.assign(s, along(s, s.dir, Math.max(0, reach - (wall ? 0.05 : 0))));
    if (wall) { s.age = Math.max(s.age, BANANA.out); this.game.burst(s, ['#ffe14a', '#ffffff'], 4, 5, 0.6); }
    return true;
  }
  arrow(s, dt) {
    const foes = this.game.foes();
    s.vy -= ARROW.drop * dt;
    const v = Math.hypot(s.vx, s.vy, s.vz), dir = s.dir = { x: s.vx / v, y: s.vy / v, z: s.vz / v }, far = v * dt, wall = raycast(this.game.solids(), s, dir, far);
    let gone = 0;
    while (true) { // goes on through the ones it hits
      const hit = foes.hit(along(s, dir, gone), dir, (wall?.t ?? far) - gone, true);
      if (!hit) break;
      gone += hit.t;
      const at = along(s, dir, gone);
      if (hit.blocked) { this.game.sound('clang', at); this.game.burst(at, ['#ffffff', '#ffd23f'], 5, 6, 0.6); return false; }
      if (!s.met.has(hit.target)) {
        s.met.add(hit.target);
        this.hurt(hit.target, s.g, s.g.damage * s.power * (hit.crit ? s.g.crit : 1), at, hit.crit);
        if (hit.target.body) this.game.nudge(hit.target, dir.x * s.g.shove * s.drawn / (hit.target.weight ?? 1), 0, dir.z * s.g.shove * s.drawn / (hit.target.weight ?? 1));
        this.game.landed(s.g, at, hit);
        if (!hit.target.look && (--s.left <= 0 || !hit.target.body)) return false;
      }
      gone += 0.05;
      if (gone >= (wall?.t ?? far)) break;
    }
    if (wall) { const at = along(s, dir, wall.t); this.game.burst(at, ['#cd7b56', '#ffffff'], 5, 4, 0.6); this.game.landed(s.g, at, null); return false; }
    Object.assign(s, along(s, dir, far));
    return s.age < ARROW.life;
  }
  burr(s, dt) {
    const foes = this.game.foes(), far = BURR.speed * dt, wall = raycast(this.game.solids(), s, s.dir, far), hit = foes.hit(s, s.dir, wall?.t ?? far, true), at = along(s, s.dir, hit?.t ?? wall?.t ?? far);
    Object.assign(s, at);
    if (!hit && !wall) return s.age < BURR.life;
    if (hit?.blocked) { this.game.sound('clang', at); return false; }
    const on = hit && !hit.target.look ? hit.target : null;
    if (hit) this.hurt(hit.target, s.g, s.g.damage * s.power, at);
    this.game.landed(s.g, at, hit);
    if (hit && !on) return false;
    const stuck = this.fields.filter((f) => f.kind === 'prickle' && !f.done);
    if (stuck.length >= BURR.most) stuck[0].left = 0;
    if (on) for (const f of stuck) if (f.on === on) f.left = s.g.stick.hold; // every new one makes them all hold on longer
    this.fields.push({ kind: 'prickle', g: s.g, power: s.power, ...at, on, off: on ? minus(at, foes.centre(on)) : null, dir: s.dir, age: 0, left: on ? s.g.stick.hold : BURR.trap });
    return false;
  }
  /** A burr that is stuck to someone, or waits on a wall. */
  cling(f) {
    if (f.done) return;
    const foes = this.game.foes(), { on } = f;
    if (on) {
      if (on.alive !== false) Object.assign(f, along(foes.centre(on), f.off, 1));
      if (f.left <= 0 || on.alive === false) this.pop(this.fields.filter((o) => o.kind === 'prickle' && o.on === on && !o.done));
    } else if (f.left > 0 && f.age > 0.25 && foes.list.some((e) => e.alive && !(e.appear > 0) && size(minus(foes.centre(e), f)) < BURR.near)) this.pop([f]);
  }
  /** Sets off every burr that is out there. Returns whether there were any. */
  popBurrs() {
    const all = this.fields.filter((f) => f.kind === 'prickle' && !f.done);
    for (const on of new Set(all.map((f) => f.on ?? f))) this.pop(all.filter((f) => (f.on ?? f) === on));
    return all.length > 0;
  }
  /** Some burrs in one place go off together. */
  pop(burrs) {
    if (!burrs.length) return;
    const foes = this.game.foes(), { g, on } = burrs[0], at = on && on.alive !== false ? foes.centre(on) : { x: burrs[0].x, y: burrs[0].y, z: burrs[0].z }, { share, near, blast } = g.stick;
    let sum = 0;
    for (const f of burrs) { f.done = true; f.left = 0; sum += g.damage * share * f.power; this.game.burst(f, ['#d8ff8a', '#7dbf3a', '#ffe58a'], 4, 7, 0.8); }
    this.game.sound('burrPop', at);
    this.game.boom(at, blast, 'pop');
    if (on && on.alive !== false) this.hurt(on, g, sum, at, burrs.length > 7);
    for (const e of [...foes.list]) if (e !== on && e.alive) { const c = foes.centre(e); if (size(minus(c, at)) < blast) this.hurt(e, g, sum * (on ? near : 1), c, false, true); }
  }
  melon(s, dt) {
    const foes = this.game.foes(), solids = this.game.solids(), down = { x: 0, y: -1, z: 0 };
    s.vy -= GRAVITY * dt;
    let flat = Math.hypot(s.vx, s.vz);
    const dir = unit({ x: s.vx, y: 0, z: s.vz }), far = flat * dt;
    for (const e of [...foes.list]) {
      if (!e.alive || (s.cut.get(e) ?? -1) > s.age) continue;
      const c = foes.centre(e), t = Math.max(0, Math.min(far, dot(minus(c, s), dir))), near = along(s, dir, t);
      if (Math.hypot(near.x - c.x, near.z - c.z) > 1.25 || Math.abs(near.y - c.y) > 1.5) continue;
      s.cut.set(e, s.age + MELON.again);
      this.game.shove(e, unit({ x: dir.x + (c.x - near.x) * 0.5, y: 0.7, z: dir.z + (c.z - near.z) * 0.5 }), s.g.shove);
      this.hurt(e, s.g, s.g.damage * s.power * (1 + MELON.more * s.hits++), c); // round a shield, or right over it
      this.game.landed(s.g, near, { target: e });
      this.game.sound('bowled', near);
    }
    const big = flat && foes.hit(s, dir, far + MELON.size);
    if (big && !foes.list.includes(big.target)) return this.splat(s, big.target);
    const wall = flat && raycast(solids, s, dir, far + MELON.size);
    if (wall && wall.normal.y < 0.5) { // bounces off, a little slower
      const n = unit({ x: wall.normal.x, y: 0, z: wall.normal.z }), k = 1.75 * (s.vx * n.x + s.vz * n.z);
      if (k < 0) { s.vx -= n.x * k; s.vz -= n.z * k; this.game.sound('bowled', s); }
    } else { s.x += s.vx * dt; s.z += s.vz * dt; }
    const drop = Math.max(0, -s.vy * dt), floor = raycast(solids, { x: s.x, y: s.y + 0.3, z: s.z }, down, 0.3 + MELON.size + drop);
    if (floor && s.vy <= 0) { s.y += 0.3 + MELON.size - floor.t; s.vy = s.vy < -7 ? -s.vy * 0.35 : 0; } else {
      const roof = s.vy > 0 && raycast(solids, s, { x: 0, y: 1, z: 0 }, s.vy * dt + MELON.size);
      if (roof) s.vy = 0; else s.y += s.vy * dt;
    }
    flat = Math.hypot(s.vx, s.vz);
    s.dir = unit({ x: s.vx, y: 0, z: s.vz }); s.roll = (s.roll ?? 0) + (flat * dt) / MELON.size;
    if (s.y < this.game.floor()) return false;
    return s.age > MELON.life || flat < 2 ? this.splat(s) : true;
  }
  /** What is left of a melon. target: the boss it ran into. */
  splat(s, target = null) {
    const { g } = s, hurt = g.damage * s.power * (1 + MELON.more * s.hits);
    this.game.boom(s, g.blast, 'pumpkin'); this.game.sound('squash', s);
    this.game.burst(s, ['#ff4a5a', '#ff7a7a', '#2f7a34', '#17131d'], 34, 11, 1.5);
    if (target) this.hurt(target, g, hurt, { x: s.x, y: s.y, z: s.z });
    this.game.gadgets.blast(s, g.blast, hurt * 0.35, g.shove * 0.6, undefined, g.id);
    return false;
  }
  gnome(s, dt) {
    const met = this.fly(s, dt);
    if (!met) return s.y > this.game.floor();
    const floor = !met.hit && met.normal.y > 0.5 ? met.at : (() => { const from = along(met.at, met.normal, met.hit ? 0 : 0.4), d = raycast(this.game.solids(), from, { x: 0, y: -1, z: 0 }, 40); return d && { x: from.x, y: from.y - d.t, z: from.z }; })();
    if (!floor) return false;
    const { g } = s, { shots, every } = g.turret, mine = this.fields.filter((f) => f.kind === 'gnome' && f.left > 0);
    if (mine.length >= (this.gnomes ?? GNOMES)) mine[0].left = Math.min(mine[0].left, 0.3);
    this.fields.push({ kind: 'gnome', g, power: s.power, x: floor.x, y: floor.y, z: floor.z, age: 0, shots, wait: 0.35, left: shots * every + 6, look: { ...s.dir } });
    this.game.sound('gnomeLand', floor);
    return false;
  }
  /** Moves something thrown. Returns what it ran into, if anything: { at, normal, hit }. */
  fly(s, dt) {
    s.vy -= GRAVITY * 0.8 * dt;
    const speed = Math.hypot(s.vx, s.vy, s.vz), dir = { x: s.vx / speed, y: s.vy / speed, z: s.vz / speed }, far = speed * dt;
    const wall = raycast(this.game.solids(), s, dir, far), hit = this.game.foes().hit(s, dir, wall?.t ?? far), at = along(s, dir, hit?.t ?? wall?.t ?? far);
    Object.assign(s, at); s.dir = dir;
    return hit || wall ? { at, normal: hit ? { x: 0, y: 1, z: 0 } : wall.normal, hit } : null;
  }
  pumpkin(s, dt, p) {
    const met = this.fly(s, dt);
    if (!met) return s.age < PUMPKIN.life && s.y > this.game.floor();
    return this.burstOpen(s, met, p, 'pumpkin', ['#f28a2a', '#ffb45a', '#6fae3c', '#ffe58a'], 'squash');
  }
  /** What Chompers spits out: whoever it ate, in a hurry. */
  gulp(s, dt, p) {
    const met = this.fly(s, dt);
    if (!met) return s.age < PUMPKIN.life && s.y > this.game.floor();
    return this.burstOpen(s, met, p, 'pop', ['#c1121f', '#8fd06a', '#e9e0d2', '#ffe58a'], 'squash');
  }
  /** The Attachment: an envelope with a grenade in it. */
  post(s, dt, p) {
    const met = this.fly(s, dt);
    if (!met) return s.age < PUMPKIN.life && s.y > this.game.floor();
    return this.burstOpen(s, met, p, 'pumpkin', ['#f4ead0', '#ffffff', '#86dd36', '#e2323c'], 'boom');
  }
  /** The Loading Circle: rolls on through the air, keeps hold of whoever it touches and grinds them. */
  wheel(s, dt) {
    const foes = this.game.foes(), { speed, life, radius, every, pull } = s.g.wheel;
    let busy = false;
    for (const e of [...foes.list]) {
      if (!e.alive || e.appear > 0) continue;
      const c = foes.centre(e), to = minus(s, c), d = size(to);
      if (d > radius + 0.9) continue;
      busy = true;
      const bite = (s.cut.get(e) ?? -1) <= s.age, far = this.game.guest?.(), k = pull * (far ? every : dt) / (e.weight ?? 1);
      if (e.body && !e.event && (bite || !far)) this.game.nudge(e, to.x * k, 0, to.z * k); // on a friend's computer: only with every bite, that is enough messages
      if (!bite) continue;
      s.cut.set(e, s.age + every);
      this.hurt(e, s.g, s.g.damage * s.power, c, false, true);
      this.game.landed(s.g, c, { target: e });
    }
    const far = speed * (busy ? 0.25 : 1) * dt, big = foes.hit(s, s.dir, far + radius);
    if (big && !foes.list.includes(big.target) && !big.target.look) { // a boss: it stays there and grinds
      busy = true;
      if ((s.cut.get('boss') ?? -1) <= s.age) { s.cut.set('boss', s.age + every); this.hurt(big.target, s.g, s.g.damage * s.power, along(s, s.dir, big.t), false, true); }
    } else {
      const wall = raycast(this.game.solids(), s, s.dir, far + 0.5);
      if (wall) { s.age = Math.max(s.age, life - 0.6); if (s.age >= life) return false; } else Object.assign(s, along(s, s.dir, far));
    }
    if (Math.floor(s.age / every) !== Math.floor((s.age - dt) / every)) this.game.sound(busy ? 'grind' : 'whirr', s);
    if (s.age < life) return true;
    this.game.burst(s, ['#ffffff', '#5f9cff', '#c8d8ff'], 14, 8, 1);
    return false;
  }
  /** THE CAPS LOCK: one blast over everything in front of you. Bullets don't survive it. */
  shout(g, from, dir, power) {
    const foes = this.game.foes(), { range, width } = g.shout;
    for (const e of [...foes.list]) {
      if (!e.alive || e.appear > 0) continue;
      const c = foes.centre(e), to = minus(c, from), d = size(to), way = unit(to);
      if (d > range || (d > 2 && dot(way, dir) < width) || !this.game.gadgets.clear(from, c)) continue;
      if (e.body) this.game.shove(e, unit({ x: dir.x, y: 0.35, z: dir.z }), g.shove);
      this.hurt(e, g, g.damage * power * (1 - 0.45 * (d / range)), c, false, true);
    }
    const wall = raycast(this.game.solids(), from, dir, range), big = foes.hit(from, dir, wall?.t ?? range);
    if (big && !foes.list.includes(big.target) && !big.target.look) this.hurt(big.target, g, g.damage * power * (1 - 0.45 * (big.t / range)), along(from, dir, big.t));
    for (const [of, key] of [[foes.horde, 'shots'], [foes.boss, 'bolts'], [foes.boss, 'blobs']]) for (const s of of?.[key] ?? []) {
      const to = minus(s, from), d = size(to);
      if (d > range || (d > 2 && dot(unit(to), dir) < width)) continue;
      if (key === 'shots') s.health = 0; else if (key === 'bolts') s.life = 0; else continue;
      this.game.burst(s, ['#ffffff', '#ff7a62'], 2, 4, 0.7);
    }
  }
  /** A scooter without anybody on it. */
  scoot(s, dt, p) {
    const met = this.fly(s, dt);
    if (!met) return s.age < PUMPKIN.life && s.y > this.game.floor();
    return this.burstOpen(s, met, p, 'pumpkin', ['#86dd36', '#ffffff', '#4b485c', '#ff7a1c'], 'scootCrash');
  }
  /** Turns towards what its owner is looking at, no faster than a pigeon can. */
  pigeon(s, dt, p) {
    const { g } = s, eyes = s.look?.();
    if (eyes) {
      const { from, dir } = eyes, wall = raycast(this.game.solids(), from, dir, 90), hit = this.game.foes().hit(from, dir, wall?.t ?? 90);
      const far = size(minus(s, from)), t = Math.max(hit?.t ?? wall?.t ?? 90, wall || hit ? 0 : far + 12); // open air: just that way
      const want = unit(minus(along(from, dir, t), s)), angle = Math.acos(Math.max(-1, Math.min(1, dot(want, s.dir)))), k = angle < 1e-3 ? 1 : Math.min(1, (g.steer.turn * dt) / angle);
      s.dir = unit({ x: s.dir.x + (want.x - s.dir.x) * k, y: s.dir.y + (want.y - s.dir.y) * k, z: s.dir.z + (want.z - s.dir.z) * k });
    }
    const far = PIGEON.speed * dt, wall = raycast(this.game.solids(), s, s.dir, far), hit = this.game.foes().hit(s, s.dir, wall?.t ?? far), at = along(s, s.dir, hit?.t ?? wall?.t ?? far);
    Object.assign(s, at);
    if (!hit && !wall && s.age < PIGEON.life) return s.y > this.game.floor();
    const met = { at, normal: hit || !wall ? { x: 0, y: 1, z: 0 } : wall.normal, hit };
    return this.burstOpen({ ...s, power: s.power * (1 + g.steer.more * Math.min(1, s.age / g.steer.time)) }, met, p, 'pop', ['#ffffff', '#c8c6d8', '#8d8aa0', '#ff8a5a'], 'cooBoom');
  }
  /** Goes off against whatever it met. */
  burstOpen(s, met, p, look, colours, sound) {
    const { g } = s, at = along(met.at, met.normal, met.hit ? 0 : 0.2);
    this.game.boom(at, g.blast, look);
    this.game.burst(at, colours, 34, 12, 1.6);
    this.game.sound(sound, at);
    this.game.gadgets.blast(at, g.blast, g.damage * s.power, g.shove, undefined, g.id);
    const foes = this.game.foes();
    if (met.hit && !foes.list.includes(met.hit.target)) this.game.strike(met.hit.target, g.damage * s.power, at, false, false, g.id);
    if (g.burn) for (const e of foes.list) if (e.alive && size(minus(foes.centre(e), at)) < g.blast) this.game.gadgets.ignite(e, g.burn, undefined, g.id);
    if (g.burn && met.hit && !met.hit.target.body && !met.hit.target.look) this.game.gadgets.ignite(met.hit.target, g.burn, at, g.id);
    const to = minus({ x: p.x, y: p.y + 1, z: p.z }, at), d = size(to);
    if (g.ride && d < g.blast) boostPlayer(p, unit({ x: to.x, y: Math.max(to.y, 0.3), z: to.z }), g.ride * (1 - 0.35 * (d / g.blast)));
    return false;
  }
  grow(kind, g, at, normal) {
    if (kind === 'shroom') { const mine = this.fields.filter((f) => f.kind === 'shroom'); if (mine.length >= this.shrooms) mine[0].left = 0; }
    this.fields.push({ kind, g, x: at.x, y: at.y, z: at.z, normal, age: 0, left: g.air.hold, radius: g.air.range, met: new Map() });
    if (OPENING[kind]) this.game.sound(OPENING[kind], at);
    return false;
  }
  tulip(s, dt) { const met = this.fly(s, dt); return met || s.age > 0.9 ? this.grow('tulip', s.g, met ? along(met.at, met.normal, 1.1) : s, { x: 0, y: 1, z: 0 }) : true; }
  bubble(s, dt) {
    const met = this.fly(s, dt);
    if (!met && s.age < 0.5) return true;
    this.grow('bubble', s.g, met ? along(met.at, met.normal, 1.2) : s, { x: 0, y: 1, z: 0 });
    const flat = Math.hypot(s.vx, s.vz) || 1, turned = met && !met.hit && met.normal.y < 0.5; // off a wall it goes straight up
    Object.assign(this.fields.at(-1), { dx: turned ? 0 : (s.vx / flat) * DRIFT, dz: turned ? 0 : (s.vz / flat) * DRIFT, riders: new Set() });
    return false;
  }
  jar(s, dt) { const met = this.fly(s, dt); return met ? this.grow('jar', s.g, along(met.at, met.normal, 0.6), met.normal) : s.y > this.game.floor(); }
  /** Falls down next to an enemy it hits. Over the edge or high in the air it goes off where it is. */
  nuke(s, dt) {
    const met = this.fly(s, dt);
    return met || s.age > 2.5 || s.y < this.game.floor() + 8 ? this.grow('nuke', s.g, met ? along(met.at, met.normal, 0.1) : s, { x: 0, y: 1, z: 0 }) : true;
  }
  shroom(s, dt) {
    const met = this.fly(s, dt);
    if (!met) return s.y > this.game.floor();
    if (!met.hit) return this.grow('shroom', s.g, met.at, met.normal);
    // Hit someone first: the mushroom drops to the floor under them.
    const down = raycast(this.game.solids(), met.at, { x: 0, y: -1, z: 0 }, 6);
    return down ? this.grow('shroom', s.g, along(met.at, { x: 0, y: -1, z: 0 }, down.t), down.normal) : false;
  }

  // ---------- Things that stay a while ----------
  /** A gnome on duty: shoots at whoever is closest. */
  guard(f, dt) {
    const foes = this.game.foes(), { turret, damage } = f.g, eye = { x: f.x, y: f.y + 0.95, z: f.z };
    f.kick = Math.max(0, (f.kick ?? 0) - dt * 6);
    if ((f.wait -= dt) > 0 || f.left < 0.3) return;
    let best = null, far = turret.range;
    for (const e of foes.list) { if (!e.alive || e.appear > 0) continue; const c = foes.centre(e), d = size(minus(c, eye)); if (d < far && this.game.gadgets.clear(eye, c)) { best = e; far = d; } }
    if (!best && foes.heart && size(minus(foes.centre(foes.heart), eye)) < turret.range * 1.6) best = foes.heart;
    if (!best) { f.wait = 0.1; return; }
    const c = foes.centre(best), at = { x: c.x, y: c.y, z: c.z };
    f.look = unit(minus(at, eye)); f.wait = turret.every; f.kick = 1;
    this.game.sound('gnomeShot', eye);
    this.game.streak?.(along(eye, f.look, 0.5), at, '#ff7a62');
    this.hurt(best, f.g, (damage / turret.shots) * f.power, at, false, true);
    if (--f.shots <= 0) { f.left = 0.3; this.game.burst(eye, ['#dc3a34', '#f2eee4', '#4d62a4'], 16, 7, 1); this.game.sound('gnomeDone', eye); }
  }
  /** A bubble on its way up, with everyone who got into it. */
  float(f, dt, p) {
    const foes = this.game.foes(), { force, sweep } = f.g.air, solids = this.game.solids(), blocked = (dir, far) => raycast(solids, f, dir, far);
    const open = Math.min(1, f.age / 0.25);
    if (!blocked({ x: 0, y: 1, z: 0 }, f.radius * 0.7 + force * dt)) f.y += force * open * dt;
    if (f.dx || f.dz) { const way = unit({ x: f.dx, y: 0, z: f.dz }); if (blocked(way, f.radius * 0.7)) f.dx = f.dz = 0; else { f.x += f.dx * open * dt; f.z += f.dz * open * dt; } }
    for (const e of foes.list) {
      if (!e.alive || e.appear > 0 || e.body === p) continue;
      const to = minus(f, foes.centre(e)), d = size(to);
      if (d > f.radius * 1.15) continue;
      const b = e.body, k = 1 - Math.exp(-9 * dt), hold = 3.5 / Math.max(1, e.weight ?? 1);
      e.leap = null;
      b.vx += (f.dx + to.x * hold - b.vx) * k; b.vy += (force + to.y * hold - b.vy) * k + GRAVITY * dt; b.vz += (f.dz + to.z * hold - b.vz) * k;
      Object.assign(b, { grounded: false, support: null, jumped: true, flight: null });
      if (!f.met.has(e)) { f.met.set(e, 0); this.touch(e, f.g); }
    }
    const up = f.y - (p.y + 1);
    if (Math.hypot(f.x - p.x, up, f.z - p.z) < f.radius && p.vy < force + 3) { // you too, but you can walk out or jump
      p.vy += (force + up * 2.5 - p.vy) * (1 - Math.exp(-7 * dt)) + GRAVITY * dt;
      Object.assign(p, { grounded: false, support: null, flight: null });
    }
    if (sweep) this.sweep(f, f.radius);
    if (f.left <= dt && !f.done) { f.done = true; this.game.sound('bubblePop', f); this.game.burst(f, ['#ffffff', '#bfefff', '#ffc8f0'], 26, 7, 0.8); }
  }
  suck(f, dt) {
    const foes = this.game.foes(), { force, sweep } = f.g.air;
    for (const e of foes.list) {
      if (!e.alive || e.appear > 0) continue;
      const c = foes.centre(e), to = minus(f, c), d = size(to);
      if (d > f.radius || !this.game.gadgets.clear(f, c)) continue;
      const b = e.body, way = unit(to), pace = Math.min(force, d * 5) / Math.max(1, e.weight), k = 1 - Math.exp(-10 * dt);
      e.leap = null;
      b.vx += (way.x * pace - b.vx) * k; b.vy += (way.y * pace - b.vy) * k + GRAVITY * dt; b.vz += (way.z * pace - b.vz) * k;
      Object.assign(b, { grounded: false, support: null, jumped: true, flight: null });
      if (!f.met.has(e)) { f.met.set(e, 0); this.touch(e, f.g); }
    }
    if (sweep) this.sweep(f, f.radius);
  }
  /** Ticks, goes off, and then hurts everyone as the wave gets to them. */
  countdown(f, dt) {
    const left = Math.ceil(NUKE.fuse - f.age), foes = this.game.foes(), { nuke, air } = f.g;
    if (left > 0) { if (left !== f.tick) { f.tick = left; this.game.nuke?.(f, left); } return; }
    if (f.tick) { f.tick = 0; this.game.nuke?.(f, 0); f.handed = !!this.game.scorch?.(f); }
    const far = (f.age - NUKE.fuse) * NUKE.speed;
    if (far > NUKE.reach) return;
    this.sweep(f, far);
    if (f.handed) return; // with friends only the host knows every enemy, so fallout.js does the rest
    for (const e of [...foes.list]) {
      if (!e.alive || f.met.has(e)) continue;
      const c = foes.centre(e), to = minus(c, f), d = size(to);
      if (d > far || d < far - NUKE.speed * dt - 6) continue; // whoever turns up behind the wave is safe
      f.met.set(e, 0);
      if (e.body) { this.game.shove(e, unit({ x: to.x, y: Math.abs(to.y) + d * 0.4, z: to.z }), air.force); }
      this.game.strike(e, nuke.damage, c, false, f.met.size > 1, f.g.id);
    }
  }
  bounce(f, p) {
    if (f.age < 0.08) return;
    const { force, range } = f.g.air, foes = this.game.foes();
    const hop = (b, who, weight, high) => {
      if ((f.met.get(who) ?? -1) > f.age) return false;
      const x = b.x - f.x, z = b.z - f.z, y = Math.max(b.y, Math.min(b.y + high, f.y)) - f.y;
      if (Math.hypot(x, y, z) > range) return false;
      f.met.set(who, f.age + 0.3); f.squash = f.age;
      const n = f.normal, up = n.y < 0.5 ? 0.6 : 0; // off a wall you also go up
      boostPlayer(b, unit({ x: n.x, y: n.y + up, z: n.z }), (force * (n.y < -0.5 ? 0.6 : 1)) / Math.sqrt(weight));
      this.game.sound('boing', f);
      return true;
    };
    hop(p, p, 1, p.height);
    for (const e of foes.list) if (e.alive && e.body !== p && !(e.appear > 0) && hop(e.body, e, e.weight ?? 1, 1.4)) { e.leap = null; this.touch(e, f.g); }
  }
}
