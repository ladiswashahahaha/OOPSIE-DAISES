// The gardener, when you would not stop: the secret boss you asked for. Only somebody who keeps pressing him in the first
// Garden gets to meet him here (see `poke` in battle.js), and they had thirty waves to prepare. So he is not fair at all,
// but everything he does still has a warning and a way out. He counts to three. After two he lets you win: you watch the sun
// go down together (`sunset`), and then it isn't over. No graphics in here; see grudgemodel.js for his looks.
import { raycast, raySphere } from './world.js';
import { TAU, apart, clamp, ease, flat, gap, mix, unit } from './boss.js';
import { Ordeal } from './ordeal.js';
import { HALF } from './allotment.js';
import { markFor } from './entrances.js';

const HEALTH = 9500;
const MIGHT = 1.4;
const EDGE = HALF - 3;
export const TALL = 10;                // how many times bigger than in The Garden he is
const SIZES = [1, 1.12, 1.3, 1.45];        // and in each part of the fight
const STRIDE = [11, 13.5, 16, 17];        // metres a second
const DIM = [0.42, 0.48, 0.58, 0.66];        // how dark it is in each part
const COUNT = ['ONE', 'TWO', 'THREE', 'THREE AND A HALF']; // he said he would
const HALVES = [0.5, 0, 0.5];          // how much health is left when each part ends. After the second one he is as good as beaten
const SMALL = 0.12;                    // his size in The Garden
/** Seconds: when he has shrunk, when it goes dark, when you both sit there, when you have won, and when you haven't. */
export const SUNSET = { falls: 3.2, dark: 4.7, seats: 5.3, won: 11, over: 18 };
export const SEAT = { x: 16, z: -HALF + 0.35, yaw: Math.atan2(-0.62, 0.72) }; // on the edge, looking into the sun: see scene.js
/** The rest of the static and the eyes: see TWIST in snap.js. */
export const TWISTED = 2.9;
/** The end, the real one: when he sits, when he says it, and when it is over. */
export const PEACE = { sits: 3.4, says: 4.6, over: 9.4 };
/** Pairs of eyes in the dark. They come at you one after another, and only one of them is him. */
export const PEEK = { wait: 1, every: 0.5, lock: 0.24, speed: 54, far: 34, r: 1.9, around: 15 };
export const BODY = [{ y: 1.5, r: 1.5 }, { y: 3.6, r: 2.1 }, { y: 5.4, r: 2 }];
export const HEAD = { y: 7.6, r: 1.7 };
/** Scooter swings: low ones to jump, high ones that come straight down and split the ground. */
export const SWING = { back: 0.42, lash: 0.15, every: 0.86, reach: 11.5, wide: 1.2, low: 1.05, parry: 0.14, slam: 3.6 };
export const RIDE = { aim: 0.6, lock: 0.2, speed: 46, far: 44, r: 2.9 };
export const HOSE = { wind: 0.6, time: 4.4, speed: 11.5, r: 1.35 };
export const BALL = { wind: 0.7, speed: 21, faster: 1.22, r: 1.5, high: 1.3, most: 44 };
export const HAT = { wind: 0.65, speed: 29, past: 14, r: 2.3 };
export const GONE = { noise: 0.22, away: 1.05, back: 0.5, near: 9 }; // static, nobody there, and the time you have once he is
const NOISE_WAIT = 7;                  // seconds between two lots of static at least
const SAYS = { sunset: 'The sunset in Tel Aviv is better. But this one is not bad.', dying: 'okay. now you know what you did.' };

export class Grudge extends Ordeal {
  constructor(level, map, nav, api, player) {
    super(level, map, nav, api, HEALTH);
    this.power *= MIGHT; this.quick = 1.1; this.parts = HALVES;
    this.x = 0; this.y = 0; this.z = 0; this.size = SMALL; this.hidden = false; this.eyes = 0; this.lash = 0; this.high = 0; this.lean = 0;
    const from = map?.spawns?.length ? markFor(map, this) : player; this.home = Math.atan2(from.x, from.z); this.yaw = this.home + Math.PI; // he is watering something
    this.sent = 0; this.run = 0; this.lane = { on: 0, x: 0, z: 0, dx: 0, dz: 1, far: 0 };
    this.jet = { on: 0, x: 0, y: 0, z: 0 }; this.ball = { on: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, back: 0 }; this.hats = []; this.looks = [];
    this.noise = 0; this.quiet = 0; this.weed = 0; this.counted = false;
    this.enter('intro');
  }
  get turning() { return ['counts', 'sunset', 'notover']; }
  /** Nothing hurts anybody: he is down, as far as you know. */
  get resting() { return this.state === 'sunset' || this.state === 'notover'; }
  get open() { return !this.resting; }
  get tempo() { return this.resting ? 1 : super.tempo; }
  /** What his attacks go by. In the last part they get no longer, only quicker. */
  get force() { return Math.min(2, this.stage); }
  /** Turns a spot on his body into a spot in the world. */
  place(p) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), k = this.size; return { x: this.x + (p.x * c + p.z * s) * k, y: this.y + p.y * k, z: this.z + (p.z * c - p.x * s) * k }; }
  centre() { return this.place({ x: 0, y: HEAD.y, z: 0.3 }); }
  spout() { return this.place({ x: -1.2, y: 4.2, z: 4.8 }); }
  think(dt, player, footing) {
    super.think(dt, player, footing);
    this.noise = Math.max(0, this.noise - dt); this.quiet -= dt;
    if (!this.alive) return;
    if (this.state !== 'swing') this.lash = 0;
    if (this.state !== 'ride') this.lane.on = 0;
    if (this.state !== 'hose') this.jet.on = 0;
    if (this.state !== 'paddle') this.ball.on = 0;
    if (this.state !== 'peek') this.looks = [];
    this.spin(dt, player);
    if (this.stage === 3 && !['counts', 'dazed', 'vanish', 'peek'].includes(this.state) && (this.weed -= dt) <= 0) { this.weed = 2.1; for (const p of this.crowd ?? [player]) this.strike(p.x, p.z, p, 0.75, 3, 18); } // his garden is on his side
  }
  wipe() { super.wipe(); this.hats = []; this.looks = []; this.lash = 0; this.lane.on = this.jet.on = this.ball.on = 0; this.hidden = false; }
  turn(player, dt, rate) { this.yaw += clamp(gap(this.yaw, Math.atan2(player.x - this.x, player.z - this.z)), -rate * dt, rate * dt); }
  to(x, z) { this.x = clamp(x, -EDGE, EDGE); this.z = clamp(z, -EDGE, EDGE); }
  /** Heads for a place, but keeps this far from it. */
  go(p, speed, dt, stay = 0) { const dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz) || 1, most = clamp(d - stay, 0, speed * dt); this.to(this.x + (dx / d) * most, this.z + (dz / d) * most); this.stride = (this.stride ?? 0) + most; }
  /** His thorns. grudgemodel.js marks where they come up, because there are far too many for the usual circles. */
  strike(x, z, near, time, radius, damage) { this.strikes.push({ x, y: this.floor(x, z, near.y + 3), z, t: 0, time, radius, damage }); }
  get landing() { return 'thorns'; }
  walk(player, dt, much = 1) { this.go(player, STRIDE[this.stage] * this.tempoBase * much, dt, 6.5 * this.size); }
  static() { this.noise = GONE.noise; this.quiet = NOISE_WAIT; this.api.sound('static'); }

  /** How dark it is, from 0 to 1. Every computer works this out for itself. */
  get gloom() {
    if (!this.alive || this.state === 'sunset') return Math.max(0, DIM[this.stage] - this.clock * 0.13);
    if (this.state === 'notover') return 0.9;
    if (this.state === 'intro') return this.clock < 5.6 ? 1 - 0.3 * clamp((2.2 - this.clock) / 1.4, 0, 1) : mix(1, DIM[0], clamp((this.clock - 5.6) / 0.5, 0, 1));
    if (this.state === 'vanish' || this.state === 'peek') return this.hidden ? 0.92 : DIM[this.stage];
    return DIM[this.stage];
  }

  /** How low the sun is, from 0 to 1, or nothing when there isn't one. */
  get evening() { return this.state === 'sunset' && this.clock > SUNSET.seats - 0.25 ? clamp((this.clock - SUNSET.seats) / (SUNSET.over - SUNSET.seats), 0.001, 1) : !this.alive ? 0.35 * clamp((this.clock - 2) / 3, 0, 1) : 0; }
  /** How much of his garden is in flower. */
  get warmth() { return this.state === 'sunset' ? +(this.clock > SUNSET.seats - 0.25) : this.alive ? 0 : 0.8 * clamp((this.clock - 2) / 3, 0, 1); }
  get bloomed() { return this.state === 'sunset' ? clamp((this.clock - 1) / 3.5, 0, 1) : this.alive ? 0 : clamp((this.clock - PEACE.sits) / 3, 0, 1); }
  /** Is he sitting down? */
  get sits() { return (this.state === 'sunset' && this.clock > SUNSET.seats - 0.3) || (!this.alive && this.clock > PEACE.sits - 0.4); }
  get saying() { return this.state === 'sunset' ? (this.clock > 7 && this.clock < 10.4 ? SAYS.sunset : '') : !this.alive && this.clock > PEACE.says ? SAYS.dying : ''; }

  // ---------- Coming and going ----------
  /** He waters his plants, as small as ever. He stops. Then there are only the eyes, and they go up, and up. */
  intro(dt) {
    const c = this.clock;
    this.eyes = c > 2.4 ? 1 : 0; this.size = mix(SMALL, 1, ease(clamp((c - 3.4) / 1.9, 0, 1))); this.yaw = c > 2.2 ? this.home : this.home + Math.PI;
    if (this.at(0, 0.2)) this.api.sound('pour', this);
    if (this.at(1, 1.6)) this.api.sound('lightsout');
    if (this.at(2, 3.4)) this.api.sound('heartbeat');
    if (this.at(3, 4.2)) this.api.sound('heartbeat');
    if (this.at(4, 5.6)) { this.api.sound('roar', this); this.api.shake(0.8); }
    if (c > 5.6) this.api.shake(0.4);
    if (c > 7) { this.size = 1; this.enter('stalk'); }
  }
  /** Between two moves he comes over to you, and he is not strolling. */
  stalk(dt, player) {
    this.eyes = 1; this.lean = this.near(this.lean, 0.12, 6, dt); this.y = this.near(this.y, 0, 12, dt);
    this.turn(player, dt, 6); this.walk(player, dt);
    if (!this.counted) { this.counted = true; this.api.announce(COUNT[0]); }
    if (this.stage && this.at(0, 0.18)) this.fan(player, 5 + this.stage * 2, 0.8);
    if (this.clock < this.breather([0.62, 0.5, 0.42, 0.36][this.stage])) return;
    if (this.stage !== 1 && this.turns('counts')) return; // the second part ends in the sunset
    const d = flat(this, player);
    this.choose([...(d < 16 ? ['swing', 'swing'] : ['ride', 'hat']), 'swing', 'ride', 'hose', 'paddle', 'hat', 'bloom', 'figs', 'weeds', ...(this.quiet <= 0 ? ['vanish', 'vanish'] : []), ...(this.stage > 1 ? ['peek', 'peek'] : [])]);
  }
  /** You win. It is a lovely evening. He even moves up a bit. */
  sunset(dt) {
    const c = this.clock;
    if (this.at(0, 0)) { this.wipe(); this.hidden = false; }
    if (c < SUNSET.falls) this.shrink(dt, c, SIZES[1]);
    if (this.at(1, SUNSET.falls)) this.api.beaten();
    if (this.at(2, SUNSET.dark)) this.api.dark(true);
    if (this.at(3, SUNSET.seats - 0.2)) Object.assign(this, { x: SEAT.x - 1.35, y: 0, z: SEAT.z, yaw: SEAT.yaw + Math.PI, size: SMALL, lean: 0 });
    if (this.at(4, SUNSET.seats)) this.api.dark(false);
    if (c > SUNSET.over) this.enter('notover');
  }
  /** No, you don't. */
  notover() {
    if (this.at(0, 0)) this.hidden = true;
    if (this.at(1, TWISTED - 0.4)) { Object.assign(this, { x: 0, y: 0, z: 0, yaw: this.home, size: SIZES[1], stage: 2, eyes: 1, health: this.maxHealth, hidden: false, quiet: NOISE_WAIT }); }
    if (this.clock > TWISTED) this.enter('counts');
  }
  /** All the anger goes out of him, and there was never much else. */
  shrink(dt, c, from) {
    this.lean = 0.15 * Math.sin(c * 15) * (c < 2.6 ? 1 : 0); this.y = Math.max(0, this.y - dt * 12); this.api.shake(c < 2.6 ? 0.45 : 0);
    if (c < 2.6 && Math.floor(c * 6) > (this.puffs ?? 0)) { this.puffs = Math.floor(c * 6); this.api.burst(this.place({ x: (Math.random() - 0.5) * 4, y: 2 + Math.random() * 6, z: 1 }), 14, 9, 2); this.api.sound('pip', this); }
    this.size = mix(from, SMALL, ease(clamp((c - 1) / 1.9, 0, 1))); if (c > 2.8) this.eyes = 0;
    const near = (o, by) => this.x > o.x0 - by && this.x < o.x1 + by && this.z > o.z0 - by && this.z < o.z1 + by;
    if (this.map.solids.some((o) => o.y1 > 0.35 && o.y0 < 3 && near(o, 1.8))) { const l = Math.hypot(this.x, this.z) || 1; this.x -= (this.x / l) * dt * 9; this.z -= (this.z / l) * dt * 9; } // out from under the pots
  }
  dies() { if (this.stage === 1) { this.puffs = 0; this.enter('sunset'); } else { this.puffs = 0; super.dies(); } }
  damage(amount) { if (this.resting) return false; return super.damage(amount) && !this.alive; }
  /** He counts. Nobody in Tel Aviv ever heard him say three. */
  counts(dt, player) {
    if (this.at(0, 0)) { this.wipe(); this.api.sound('gong'); this.api.announce(COUNT[this.stage]); }
    this.turn(player, dt, 4); this.api.shake(0.5); this.y = this.near(this.y, 0, 12, dt);
    this.size = mix(SIZES[this.stage - 1], SIZES[this.stage], ease(clamp(this.clock / 1.1, 0, 1)));
    if (this.at(1, 1.2)) { this.api.sound('roar', this); this.api.shake(1); for (const v of this.force > 1 ? [22, 15, 10] : [20, 12]) this.ripple({ x: this.x, y: 0, z: this.z }, v, 14, 54, 5); }
    if (this.clock > 1.9) { this.quick = [1.1, 1.2, 1.25, 1.3][this.stage]; this.lastMove = 'weeds'; this.enter('weeds'); }
  }
  /** You hit him right where it hurts. */
  dazed(dt) {
    if (this.at(0, 0)) { this.api.announce('NOT MY GOOD SIDE!'); this.wipe(); }
    this.lean = this.near(this.lean, -0.4, 8, dt); this.y = this.near(this.y, 0, 9, dt);
    if (!this.dazedFor()) this.enter('stalk');
  }

  // ---------- Attacks ----------
  /** With the scooter. Low, high, low: jump the low ones, step out of the way of the high ones. Punch either as it lands. */
  swing(dt, player) {
    if (this.at(0, 0)) { this.sent = 0; this.high = 0; }
    const most = 3 + this.force + (this.level > 2 ? 1 : 0), start = this.sent * SWING.every, t = this.clock - start;
    if (t < SWING.back) {
      this.turn(player, dt, this.high && t > SWING.back - 0.16 ? 0.5 : 9); this.lash = 0; this.go(player, 24 * this.tempoBase, dt, 6 * this.size);
      if (this.at(1 + this.sent * 2, start + SWING.back - SWING.parry)) this.api.sound('glint', this);
    } else {
      this.lash = t < SWING.back + SWING.lash ? 1 : 0;
      if (this.at(2 + this.sent * 2, start + SWING.back)) {
        this.api.sound(this.high ? 'slam' : 'slice', this);
        if (this.high) { const at = this.place({ x: 0, y: 0, z: 8 }); at.y = 0; this.api.shake(0.7); this.ripple(at, 19, 12, 34, 2.5); if (this.force) this.row(at, this.yaw, 5, 0.1); }
      }
    }
    if (t > SWING.every) { this.sent++; this.high = this.force ? Math.round(Math.random()) : this.sent % 2; if (this.sent >= most) this.enter('stalk'); }
  }
  /** Straight through where you are. He has never once found a parking spot. */
  ride(dt, player) {
    if (this.at(0, 0)) { this.sent = 0; this.lane = { on: 0, x: this.x, z: this.z, dx: 0, dz: 1, far: 0 }; this.trail = 0; this.api.announce('PARKING!'); }
    const most = 3 + this.force, l = this.lane, whole = RIDE.aim + RIDE.lock, t = (this.run += dt * this.tempo);
    if (t < RIDE.aim) {
      const lead = this.sent % 2 ? 0.45 : 0.15, x = player.x + player.vx * lead - this.x, z = player.z + player.vz * lead - this.z, d = Math.hypot(x, z) || 1;
      this.turn(player, dt, 12); if (!l.on && t > 0.08) { l.on = 1; this.api.sound('zoom', this); }
      Object.assign(l, { x: this.x, z: this.z, dx: x / d, dz: z / d, far: Math.min(RIDE.far, d + 13) });
    } else if (t < whole) { this.yaw = Math.atan2(l.dx, l.dz); if (l.on < 2) { l.on = 2; this.api.sound('glint', this); } } else {
      if (l.on < 3) { l.on = 3; this.api.sound('charge', this); }
      const step = Math.min(l.far, RIDE.speed * this.tempoBase * dt), x = this.x, z = this.z;
      l.far -= step; this.to(x + l.dx * step, z + l.dz * step); this.trail += step;
      if (this.force && this.trail > 5) { this.trail = 0; for (const s of [-1, 1]) this.shoot({ x: this.x, y: 1, z: this.z }, { x: l.dz * s, y: 0, z: -l.dx * s }, 15, 10, 3); this.api.sound('pip', this); }
      if (l.far > 0.1 && (this.x !== x || this.z !== z)) return;
      this.run = 0; l.on = 0; this.trail = 0; this.api.sound('landHard', this); this.api.shake(0.4);
      if (this.force) this.ripple({ x: this.x, y: 0, z: this.z }, 18, 11, 26, 3);
      if (++this.sent >= most) this.enter('stalk');
    }
  }
  get riding() { return this.state === 'ride' && this.lane.on === 3; }
  /** The can. It follows you, and whatever gets wet grows. */
  hose(dt, player, footing) {
    const j = this.jet, most = HOSE.time + this.force * 0.7;
    if (this.at(0, 0)) { this.api.announce('YOU LOOK THIRSTY'); this.api.sound('pour', this); this.sent = 0; const a = this.yaw + (Math.random() < 0.5 ? 0.6 : -0.6); Object.assign(j, { on: 0, x: this.x + Math.sin(a) * 9, z: this.z + Math.cos(a) * 9, y: 0 }); }
    this.turn(player, dt, 7); this.walk(player, dt, 0.35);
    if (this.clock < HOSE.wind) { j.on = 0.5; return; }
    if (this.clock > HOSE.wind + most) { this.enter('stalk'); return; }
    j.on = 1;
    const x = player.x + player.vx * 0.12 - j.x, z = player.z + player.vz * 0.12 - j.z, d = Math.hypot(x, z) || 1, v = Math.min(d, (HOSE.speed + this.force * 1.3 + Math.max(0, d - 10) * 0.7) * this.tempoBase * dt);
    j.x += (x / d) * v; j.z += (z / d) * v; j.y = this.near(j.y, Math.max(0, footing.y), 6, dt);
    if (this.clock > HOSE.wind + this.sent * 0.2) { this.sent++; if (this.sent % 5 === 1) this.api.sound('pour', j); this.strike(j.x, j.z, { x: j.x, y: j.y, z: j.z }, 0.85, 2.3, 16); }
  }
  /** Paddle ball, the loudest thing on the beach. Send it back until he misses. */
  playsBall() { return this.state === 'paddle' && this.ball.on > 0; }
  serve(at, v) { const b = this.ball, from = this.place({ x: 2.4, y: 4.4, z: 3 }), u = unit(at.x - from.x, at.y + BALL.high - from.y, at.z - from.z); Object.assign(b, from, { on: 1, back: 0, v, vx: u.x * v, vy: u.y * v, vz: u.z * v }); this.api.sound('bowled', this); }
  returns() { const b = this.ball; if (b.on && !b.back) { b.back = 1; b.v = Math.min(BALL.most, b.v * BALL.faster); this.hits = (this.hits ?? 0) + 1; this.api.sound('bowled', b); } }
  paddle(dt, player) {
    const b = this.ball, need = 3 + this.force;
    if (this.at(0, 0)) { this.api.announce('PADDLE BALL!'); this.hits = 0; this.sent = 0; b.on = 0; this.api.sound('whirr', this); }
    this.turn(player, dt, 9); this.go(player, 9 * this.tempoBase, dt, 15);
    if (!b.on) { if (this.clock > BALL.wind + this.sent * 0.2 + (this.missed ?? 0)) { if (this.sent > 1 + this.force || this.clock > 14) { this.missed = 0; this.enter('stalk'); return; } this.sent++; this.serve(player, BALL.speed * this.tempoBase); } return; }
    if (this.force && this.clock > 1 && Math.floor(this.clock / 0.9) > (this.sprinkled ?? 0)) { this.sprinkled = Math.floor(this.clock / 0.9); this.fan(player, 5, 1.1); }
    if (b.back) {
      const to = this.place({ x: 0, y: 5, z: 0 }), u = unit(to.x - b.x, to.y - b.y, to.z - b.z), v = b.v * dt;
      Object.assign(b, { x: b.x + u.x * v, y: b.y + u.y * v, z: b.z + u.z * v });
      if (Math.hypot(to.x - b.x, to.y - b.y, to.z - b.z) < 3.2 * this.size + v) {
        if (this.hits >= need) { b.on = 0; this.api.sound('crit', this); this.api.burst(b, 20, 12, 2); this.missed = 0; this.dazes(); this.damage(this.maxHealth * 0.02); return; }
        this.serve(player, b.v); // he never misses the first few
      }
      return;
    }
    // It bends towards you a little, but it can't turn round.
    const u = unit(player.x - b.x, player.y + BALL.high - b.y, player.z - b.z), k = 1 - Math.exp(-2.2 * dt), l = Math.hypot(b.vx, b.vy, b.vz) || 1;
    if ((u.x * b.vx + u.y * b.vy + u.z * b.vz) / l > 0.35) { const n = unit(mix(b.vx / l, u.x, k), mix(b.vy / l, u.y, k), mix(b.vz / l, u.z, k)); Object.assign(b, { vx: n.x * b.v, vy: n.y * b.v, vz: n.z * b.v }); }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (flat(b, { x: 0, z: 0 }) > HALF + 16 || b.y < -3 || b.y > 40) { b.on = 0; this.missed = this.clock - BALL.wind - this.sent * 0.2 + 0.35; this.hits = 0; }
  }
  /** His hat, thrown flat. It goes past you, thinks better of it, and comes back. */
  hat(dt, player) {
    if (this.at(0, 0)) { this.sent = 0; this.hats = []; this.api.announce('HOLD MY HAT'); this.api.sound('whirr', this); }
    this.turn(player, dt, 8); this.walk(player, dt, 0.5);
    const most = 2 + this.force;
    if (this.sent < most && this.clock > HAT.wind + this.sent * 0.6) {
      const from = this.place({ x: 2, y: 4, z: 3 }), lead = this.sent % 2 ? 0.5 : 0, x = player.x + player.vx * lead - from.x, y = player.y + 0.9 - from.y, z = player.z + player.vz * lead - from.z, d = Math.hypot(x, y, z) || 1;
      this.sent++; this.hats.push({ ...from, dx: x / d, dy: y / d, dz: z / d, left: d + HAT.past, on: 1, passes: 1 + this.force }); this.api.sound('swoosh', from);
    }
    if (this.sent >= most && !this.hats.length) this.enter('stalk');
  }
  spin(dt, player) {
    for (const h of this.hats) {
      const v = HAT.speed * this.tempo * dt, home = this.place({ x: 1, y: 5, z: 1 });
      if (h.left <= 0) {
        if (h.passes > 1) { const u = unit(player.x - h.x, player.y + 0.9 - h.y, player.z - h.z); Object.assign(h, { dx: u.x, dy: u.y, dz: u.z, passes: h.passes - 1, left: Math.hypot(player.x - h.x, player.z - h.z) + HAT.past }); this.api.sound('swoosh', h); } else { const u = unit(home.x - h.x, home.y - h.y, home.z - h.z); Object.assign(h, { dx: u.x, dy: u.y, dz: u.z }); if (Math.hypot(home.x - h.x, home.y - h.y, home.z - h.z) < v + 1.6) { h.on = 0; continue; } }
      }
      h.left -= v; h.x += h.dx * v; h.y += h.dy * v; h.z += h.dz * v;
    }
    this.hats = this.hats.filter((h) => h.on);
  }
  /** Flowers, made of bullets. The gaps between the petals turn. */
  bloom(dt, player) {
    this.turn(player, dt, 5); this.walk(player, dt, 0.25);
    if (this.at(0, 0)) { this.sent = 0; this.api.announce('SPRING IS HERE'); this.way = Math.random() < 0.5 ? 1 : -1; this.api.sound('bloom', this); }
    const most = 7 + this.force * 3;
    if (this.sent < most && this.clock > 0.55 + this.sent * 0.42) {
      const k = this.sent++, n = 30 + this.force * 4, from = this.place({ x: 0, y: 2.6, z: 0 }), petals = 5;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + k * 0.17 * this.way, open = Math.cos((i / n) * TAU * petals); if (open < -0.55) continue; // between two petals
        const dy = player.y + 0.9 - from.y, far = Math.max(8, flat(from, player)); this.shoot(from, unit(Math.sin(a) * far, dy, Math.cos(a) * far), 13 + open * 3.5, 10, 5);
      }
      this.api.sound('spit', from);
    }
    if (this.clock > 0.55 + most * 0.42 + 0.2) this.enter('stalk');
  }
  /** Fig trees on every street. Look up. */
  figs(dt, player, footing) {
    this.turn(player, dt, 6); this.walk(player, dt, 0.6);
    if (this.at(0, 0)) { this.sent = 0; this.api.announce('FRESH FIGS'); }
    const most = 9 + this.force * 4;
    if (this.sent < most && this.clock > 0.4 + this.sent * 0.2) {
      const n = this.sent++, time = 1.05, lead = [0, 0.5, 1][n % 3] * time, a = Math.random() * TAU, off = n % 3 ? 2.2 : 0;
      this.lob(this.place({ x: n % 2 ? 1.5 : -1.5, y: 9, z: 0 }), footing.x + player.vx * lead + Math.sin(a) * off, footing.z + player.vz * lead + Math.cos(a) * off, footing, time, 9, 24, 4.6);
      if (n % 2) this.api.sound('toss', this);
    }
    if (this.clock > 0.4 + most * 0.2 + 0.4) this.enter('stalk');
  }
  /** Thorns that come up one after another, along a line. */
  row(from, a, count, wait) { for (let i = 0; i < count; i++) { const r = 5 + i * 3.6, x = from.x + Math.sin(a) * r, z = from.z + Math.cos(a) * r; if (Math.abs(x) < HALF && Math.abs(z) < HALF) this.strike(x, z, { x, y: 1, z }, 0.55 + i * wait, 2.4, 18); } }
  weeds(dt, player) {
    this.turn(player, dt, 6); this.walk(player, dt, 0.3);
    if (this.at(0, 0)) { this.sent = 0; this.api.announce('MIND THE WEEDS'); this.api.sound('quake', this); }
    const most = 3 + this.force;
    if (this.sent < most && this.clock > 0.45 + this.sent * 0.62) {
      const n = 5 + this.force * 2, lead = this.sent % 2 ? 0.6 : 0, a = Math.atan2(player.x + player.vx * lead - this.x, player.z + player.vz * lead - this.z) + (this.sent % 2 ? TAU / n / 2 : 0);
      this.sent++; for (let i = 0; i < n; i++) this.row(this, a + (i / n) * TAU, 7, 0.09);
      this.api.sound('landHard', this); this.api.shake(0.3);
    }
    if (this.clock > 0.45 + most * 0.62 + 0.35) this.enter('stalk');
  }
  /** You know this one. A blink of static, and he is not there. */
  vanish(dt, player) {
    if (this.at(0, 0)) { this.static(); this.hidden = true; this.wipe(); this.hidden = true; }
    if (this.at(1, 0.5)) this.api.sound('heartbeat');
    if (this.at(2, 0.85)) this.api.sound('heartbeat');
    if (this.clock < GONE.away) return;
    if (this.hidden) {
      const dx = player.x - this.x, dz = player.z - this.z, l = Math.hypot(dx, dz) || 1, far = GONE.near * this.size, spots = [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI].map((a) => { const s = Math.sin(a), c = Math.cos(a); return { x: player.x + ((dx * c + dz * s) / l) * far, z: player.z + ((dz * c - dx * s) / l) * far }; });
      const at = spots.find((p) => Math.abs(p.x) < EDGE && Math.abs(p.z) < EDGE) ?? spots.at(-1);
      this.to(at.x, at.z); this.hidden = false; this.yaw = Math.atan2(player.x - this.x, player.z - this.z); this.api.sound('breathing', this);
    }
    this.turn(player, dt, 6);
    if (this.clock > GONE.away + GONE.back) { const next = Math.random() < 0.6 ? 'swing' : 'ride'; this.lastMove = next; this.enter(next); }
  }
  /** Shots side by side. */
  fan(player, count, wide) {
    const from = this.place({ x: 0, y: 5, z: 2.4 }), a = Math.atan2(player.x - from.x, player.z - from.z), d = flat(from, player), dy = player.y + 0.9 - from.y;
    for (let i = 0; i < count; i++) { const b = a + (i / (count - 1) - 0.5) * wide; this.shoot(from, unit(Math.sin(b) * d, dy, Math.cos(b) * d), 23, 10); }
    this.api.sound('spit', from);
  }
  /** The lights go out. Eyes, all around you. */
  peek(dt, player) {
    if (this.at(0, 0)) {
      this.wipe(); this.static(); this.hidden = true; const n = 5 + this.stage, a = Math.random() * TAU;
      this.looks = Array.from({ length: n }, (_, i) => ({ x: clamp(player.x + Math.sin(a + i * 2.4) * PEEK.around, -HALF, HALF), z: clamp(player.z + Math.cos(a + i * 2.4) * PEEK.around, -HALF, HALF), y: Math.max(0, player.y), dx: 0, dz: 1, on: 0, far: PEEK.far }));
    }
    if (this.at(1, 0.5)) this.api.sound('heartbeat');
    if (this.at(2, 0.9)) this.api.sound('heartbeat');
    this.looks.forEach((l, i) => {
      const t = this.clock - 0.25 - i * 0.09, go = this.clock - PEEK.wait - i * PEEK.every;
      if (t < 0 || l.on > 2) return;
      if (go < 0) { const x = player.x + player.vx * (i % 2 ? 0.35 : 0) - l.x, z = player.z + player.vz * (i % 2 ? 0.35 : 0) - l.z, d = Math.hypot(x, z) || 1; if (go < -PEEK.lock) { l.dx = x / d; l.dz = z / d; l.y = this.near(l.y, Math.max(0, player.y), 5, dt); } if (go > -PEEK.lock && l.on < 1.5) this.api.sound('glint', l); l.on = go > -PEEK.lock ? 1.5 : 1; return; }
      if (l.on < 2) { l.on = 2; this.api.sound('swoosh', l); }
      const step = PEEK.speed * this.tempoBase * dt; l.x += l.dx * step; l.z += l.dz * step; l.far -= step;
      if (l.far <= 0) l.on = 3;
    });
    if (this.looks.some((l) => l.on < 3)) return;
    const last = this.looks.at(-1); this.to(last.x, last.z); this.hidden = false; this.looks = []; this.yaw = Math.atan2(player.x - this.x, player.z - this.z); this.api.sound('roar', this);
    this.ripple({ x: this.x, y: 0, z: this.z }, 20, 12, 40, 4); this.enter('stalk');
  }
  /** Which way he can see furthest. */
  clear() { const ways = Array.from({ length: 12 }, (_, i) => { const a = this.yaw + (i / 12) * TAU, d = { x: Math.sin(a), y: 0, z: Math.cos(a) }; return [raycast(this.map.solids, { x: this.x, y: 0.9, z: this.z }, d, 9)?.t ?? 9, a]; }); return ways.sort((a, b) => b[0] - a[0])[0][1]; }
  /** In the end he is as small as he always was. He sits down, and this time he means it. */
  dying(dt) {
    const c = this.clock;
    this.hidden = false;
    if (c < PEACE.sits) this.shrink(dt, c, SIZES[3]);
    if (this.at(0, PEACE.sits)) { this.size = SMALL; this.eyes = 0; this.lean = 0; this.y = 0; this.yaw = this.clear(); this.api.sound('mutter', this); }
    if (this.at(1, PEACE.says)) this.api.sound('mutter', this);
    if (this.at(2, PEACE.says + 1.4)) this.api.sound('mutter', this);
    if (c > PEACE.over) { this.enter('gone'); this.api.bossDone(); }
  }

  // ---------- What you can punch ----------
  get blow() {
    if (this.playsBall()) return this.ball.back ? null : { x: this.ball.x, y: this.ball.y, z: this.ball.z, reach: 5.5 };
    const h = this.state === 'hat' && this.hats[0]; if (h) return { x: h.x, y: h.y, z: h.z, reach: 5 };
    const t = this.clock - this.sent * SWING.every;
    return this.state === 'swing' && t > SWING.back - SWING.parry && t < SWING.back + SWING.lash ? { ...this.place({ x: 0, y: 4, z: 0 }), reach: (SWING.reach + 1.5) * this.size } : null;
  }
  /** A ball that comes back isn't a blow. */
  dazes() { if (this.playsBall() && !this.ball.back) { this.returns(); return; } super.dazes(); }

  // ---------- What hits this player ----------
  carry(dt, player) { super.carry(dt, player); this.touchWait -= dt; }
  harm(dt, player, footing) {
    super.harm(dt, player, footing);
    this.lashWait = (this.lashWait ?? 0) - dt; this.wetWait = (this.wetWait ?? 0) - dt; this.hatWait = (this.hatWait ?? 0) - dt; this.ballWait = (this.ballWait ?? 0) - dt;
    if (!this.alive || this.resting || this.spared > 0) return;
    if (this.lash > 0.5 && this.lashWait <= 0) {
      const d = flat(this, player), off = Math.abs(gap(this.yaw, Math.atan2(player.x - this.x, player.z - this.z)));
      const caught = this.high > 0.5 ? d < 13 * this.size && off * d < SWING.slam && off < 1.5 && player.y < this.y + 8 : d < SWING.reach * this.size && off < SWING.wide && player.y < this.y + SWING.low && player.y > this.y - 1.5;
      if (caught) { this.lashWait = 0.45; this.api.hurt((this.high > 0.5 ? 32 : 27) * this.power, this, { shove: 14, how: 'swing' }); }
    }
    if (this.jet.on > 0.8 && this.wetWait <= 0) {
      const from = this.spout(), j = this.jet, dx = j.x - from.x, dy = j.y - from.y, dz = j.z - from.z, k = clamp(((player.x - from.x) * dx + (player.y + 0.9 - from.y) * dy + (player.z - from.z) * dz) / (dx * dx + dy * dy + dz * dz || 1), 0, 1);
      if (apart(player, { x: from.x + dx * k, y: from.y + dy * k, z: from.z + dz * k }) < HOSE.r) { this.wetWait = 0.3; this.api.hurt(11 * this.power, from, { shove: 3, how: 'hose' }); }
    }
    if (this.hatWait <= 0) for (const h of this.hats) if (apart(player, h) < HAT.r) { this.hatWait = 0.4; this.api.hurt(25 * this.power, h, { shove: 8, how: 'hat' }); break; }
    if (this.hatWait <= 0) for (const l of this.looks) if (l.on > 1.8 && l.on < 3 && apart(player, { x: l.x, y: l.y + 1.3, z: l.z }) < PEEK.r) { this.hatWait = 0.4; this.api.hurt(28 * this.power, l, { shove: 12, how: 'eyes' }); break; }
    if (this.playsBall() && !this.ball.back && this.ballWait <= 0 && apart(player, this.ball) < BALL.r) { this.ballWait = 0.8; this.api.hurt(34 * this.power, this.ball, { shove: 14, how: 'ball' }); }
  }
  bump(dt, player) {
    if (!this.alive || this.resting || this.hidden || this.size < 0.5 || (this.riding && this.spared > 0)) return;
    const more = this.riding ? RIDE.r - BODY[1].r : 0;
    if (BODY.some((o) => { const c = this.place({ x: 0, y: o.y, z: 0 }); return Math.hypot(player.x - c.x, player.y + 0.9 - c.y, player.z - c.z) < (o.r + more) * this.size + 0.5; })) this.thrown(player, this, ['intro', 'dazed'].includes(this.state) ? 0 : this.riding ? 34 : 25, this.riding ? 24 : 17, 9);
  }

  // ---------- Being shot ----------
  hit(o, d, far) {
    if (!this.alive || this.resting || this.hidden || this.state === 'intro') return null;
    let best = null;
    const test = (c, r, crit) => { const t = raySphere(o, d, c, r * this.size); if (t !== null && t < (best?.t ?? far)) best = { t, target: this, crit, blocked: false }; };
    test(this.centre(), HEAD.r, true);
    for (const b of BODY) test(this.place({ x: 0, y: b.y, z: 0 }), b.r, false);
    return best;
  }
  // ---------- For players on other computers ----------
  pack() {
    const { state, clock, stage, sent, x, y, z, yaw, hidden, size, eyes, lash, high, lean, stride = 0, noise, enraged, health, maxHealth, jet, ball, lane } = this;
    return { state, clock, stage, sent, x, y, z, yaw, hidden, size, eyes, lash, high, lean, stride, noise, enraged, health, maxHealth, hot: this.flash > 0, jet: { ...jet }, ball: { on: ball.on, back: ball.back, x: ball.x, y: ball.y, z: ball.z }, lane: { ...lane }, hats: this.hats.map((h) => ({ x: h.x, y: h.y, z: h.z, on: 1 })), looks: this.looks.map(({ x, y, z, dx, dz, on }) => ({ x, y, z, dx, dz, on })) };
  }
  unpack({ hot, stage, sent, jet, ball, lane, ...rest }) {
    if (rest.state === 'dying' && this.alive) { this.alive = false; this.wipe(); }
    Object.assign(this, rest, { stage: Math.floor(stage), sent: Math.floor(sent), flash: hot ? 0.1 : 0 });
    Object.assign(this.jet, jet); Object.assign(this.ball, ball); Object.assign(this.lane, lane); this.lane.on = Math.floor(lane.on);
  }
  nameOf() { return ''; }
  part() { return this; }
  /** For his picture in the Index. */
  pose() { Object.assign(this, { x: 0, y: 0, z: 0, yaw: 0.3, size: 1, eyes: 1, state: 'stalk', clock: 0.1 }); }
}
