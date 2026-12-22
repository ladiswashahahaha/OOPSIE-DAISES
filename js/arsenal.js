// How the swappable weapons work once they are fired: things that fly, bounce, pull and stick.
// Plain bullets are in main.js. No graphics in here: arsenalview.js draws what the lists say.
import { raycast, GRAVITY } from './world.js';
import { boostPlayer, pushPlayer } from './player.js';

const WASP = { speed: 46, turn: 9, life: 2.2, sight: 0.8 };   // turn: radians per second. sight: cosine of how wide they look
const SAW = { speed: 48, life: 4, again: 0.22 };              // again: seconds before it can cut the same enemy again
const PUMPKIN = { speed: 34, lift: 5, life: 5 };
const TOSS = { speed: 26, lift: 4 };
const HOOK = { speed: 27, time: 1.7, close: 2.4, heavy: 1.5 }; // heavy: enemies weighing more than this pull you instead
const DASH = { time: 0.26, grace: 0.32 };
const SLOW = 0.35;                                            // how fast things still move in molasses
export const NUKE = { fuse: 3, speed: 130, reach: 280 };        // fuse: seconds from landing until it goes off. speed: of the wave that hurts
const OPENING = { nuke: 'nukeArm', tulip: 'tulipOpen', jar: 'jarBreak', shroom: 'shroomGrow' };
const SHROOMS = 2;                                            // more than this and the oldest one wilts

const size = (v) => Math.hypot(v.x, v.y, v.z);
const minus = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const along = (p, d, t) => ({ x: p.x + d.x * t, y: p.y + d.y * t, z: p.z + d.z * t });
const unit = (v) => { const l = size(v) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;

export class Arsenal {
  /**
   * game: { foes(), solids(), player(), floor(), strike(target, damage, at, crit, quiet), shove(e, dir, force), nudge(e, x, y, z), sound(name, at), burst,
   *   boom(at, radius, look), beam(from, to, colour), landed(g, at, hit), gadgets, guest()?: true if a friend's computer moves the enemies,
   *   nuke(at, left): a nuclear bomb ticks, left seconds to go, or goes off at 0,
   *   scorch(at)?: hands the harm it does to the battle, and returns true if there is one }
   */
  constructor(game) { this.game = game; this.shrooms = SHROOMS; this.reset(); }
  reset() { this.shots = []; this.fields = []; this.hook = null; this.dash = null; }

  /** A nuclear bomb is out there that hasn't gone off yet. */
  get armed() { return this.shots.some((s) => s.kind === 'nuke') || this.fields.some((f) => f.kind === 'nuke' && f.age < NUKE.fuse); }

  // ---------- Primaries and secondaries ----------
  /** Lets something fly. dir: a unit vector. power: how much harder it hits right now. */
  launch(g, from, dir, power) {
    const s = { ...along(from, dir, 0.5), kind: g.shot, g, power, dir: { ...dir }, age: 0 };
    if (g.shot === 'wasp') s.target = this.nearest(from, dir, WASP.sight, 70);
    if (g.shot === 'saw') { s.left = g.bounces; s.cut = new Map(); }
    if (g.shot === 'pumpkin') Object.assign(s, { vx: dir.x * PUMPKIN.speed, vy: dir.y * PUMPKIN.speed + PUMPKIN.lift, vz: dir.z * PUMPKIN.speed });
    this.shots.push(s);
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
    this.game.strike(target, damage, at, crit, quiet);
    if (g.burn && !target.look && target.alive !== false) this.game.gadgets.ignite(target, g.burn, at);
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
    this.carryOn(dt);
  }
  /** Whatever already left your hands. This goes on when you are knocked out: a bomb you threw still has to go off. */
  carryOn(dt) {
    const p = this.game.player();
    const flying = this.shots;
    this.shots = [];
    for (const s of flying) { s.age += dt; if (this[s.kind](s, dt, p)) this.shots.push(s); }
    for (const f of this.fields) { f.age += dt; f.left -= dt; if (f.kind === 'tulip') this.suck(f, dt); if (f.kind === 'shroom') this.bounce(f, p); if (f.kind === 'nuke') this.countdown(f, dt); }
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
    const { g } = s, at = along(met.at, met.normal, met.hit ? 0 : 0.2);
    this.game.boom(at, g.blast, 'pumpkin');
    this.game.burst(at, ['#f28a2a', '#ffb45a', '#6fae3c', '#ffe58a'], 34, 12, 1.6);
    this.game.sound('squash', at);
    this.game.gadgets.blast(at, g.blast, g.damage * s.power, g.shove);
    const foes = this.game.foes();
    if (met.hit && !foes.list.includes(met.hit.target)) this.game.strike(met.hit.target, g.damage * s.power, at);
    if (g.burn) for (const e of foes.list) if (e.alive && size(minus(foes.centre(e), at)) < g.blast) this.game.gadgets.ignite(e, g.burn);
    if (g.burn && met.hit && !met.hit.target.body && !met.hit.target.look) this.game.gadgets.ignite(met.hit.target, g.burn, at);
    const to = minus({ x: p.x, y: p.y + 1, z: p.z }, at), d = size(to);
    if (g.ride && d < g.blast) boostPlayer(p, unit({ x: to.x, y: Math.max(to.y, 0.3), z: to.z }), g.ride * (1 - 0.35 * (d / g.blast)));
    return false;
  }
  grow(kind, g, at, normal) {
    if (kind === 'shroom') { const mine = this.fields.filter((f) => f.kind === 'shroom'); if (mine.length >= this.shrooms) mine[0].left = 0; }
    this.fields.push({ kind, g, x: at.x, y: at.y, z: at.z, normal, age: 0, left: g.air.hold, radius: g.air.range, met: new Map() });
    this.game.sound(OPENING[kind], at);
    return false;
  }
  tulip(s, dt) { const met = this.fly(s, dt); return met || s.age > 0.9 ? this.grow('tulip', s.g, met ? along(met.at, met.normal, 1.1) : s, { x: 0, y: 1, z: 0 }) : true; }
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
      this.game.strike(e, nuke.damage, c, false, f.met.size > 1);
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
