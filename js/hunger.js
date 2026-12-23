// The Hunger: something that has starved for so long that it tore itself open to have more mouth. It has no eyes, so it
// goes by what it hears. No graphics in here; see hungermodel.js and hungerbody.js for its looks.
// Every blow comes with a warning. When it listens, stand still: if it hears nobody it opens up, and that is your chance.
import { raySphere, raycast } from './world.js';
import { TAU, apart, clamp, ease, flat, gap, mix } from './boss.js';
import { Ordeal } from './ordeal.js';
import { markFor } from './entrances.js';
import { HALF, PILLARS, ROOF } from './larder.js';

const HEALTH = 7200;
const MIGHT = 1;
const EDGE = HALF - 3;
const SIZES = [1, 1.08, 1.2];        // in each part of the fight
const STEP = [9, 11.5, 13.5];        // metres a second
const DIM = [0.5, 0.6, 0.72];        // how dark it is
export const LIFT = [4.4, 1.7];      // how high his waist hangs: upright, and on his hands
export const HEAD = { y: 5.2, z: 0.1, r: 1.05 }, CHEST = [{ y: 2.4, r: 1.2 }, { y: 0.8, r: 0.95 }];
export const SLAP = { wait: 0.78, every: 0.62, r: 3.1 };
export const SWEEP = { wind: 0.85, lash: 0.5, every: 1.6, wide: 1.9, reach: 14, tall: 1.15, parry: 0.16 };
export const SWALLOW = { wind: 1, pull: 3, wind2: 0.6, speed: 9.5, bite: 3.6 };
export const CRAWL = { aim: 0.42, lock: 0.34, dash: 0.62, rest: 0.28, speed: 47, r: 2.3 };
export const LISTEN = { hush: 1.25, ends: 4.6, loud: 3.2, lunge: 0.42, dash: 0.6, open: 3.4 }; // loud: metres a second he can hear
export const HANG = { up: 0.55, over: 1.35, lock: 0.45, fall: 0.22, stay: 0.6, r: 5.4 };
const OPEN = { swallow: 1.35, lost: 1.9 }; // how much more it hurts him while his chest is open

export class Hunger extends Ordeal {
  constructor(level, map, nav, api, player) {
    super(level, map, nav, api, HEALTH);
    this.power *= MIGHT;
    this.x = 0; this.y = 0; this.z = 0; this.size = 1; this.low = 1; this.tilt = 0; this.gape = 0; this.up = 0; this.arc = 0; this.side = 1; this.sent = 0; this.plane = 0; // plane: how high up his arm sweeps
   
    const from = map?.spawns?.length ? markFor(map, this) : player; this.home = Math.atan2(from.x, from.z); this.yaw = this.home + 2.5; // he is busy with something in the middle of the room
    this.lane = 0; this.laneX = 0; this.laneZ = 0; this.laneDx = 0; this.laneDz = 1; this.laneFar = 0; // where he is about to go: 1 aiming, 2 locked, 3 on his way
    this.noise = 0; this.rate = 0;
    this.enter('intro');
  }
  get turning() { return ['hungrier', 'starving']; }
  /** How far his chest is torn open. The part after next it never closes again. */
  get torn() { return Math.max(this.gape, this.stage > 1 ? 0.45 : this.stage ? 0.15 : 0); }
  get lift() { return mix(LIFT[0], LIFT[1], this.low); }
  get lean() { return mix(0.06, 1.05, this.low) + this.tilt; }
  /** Turns a spot on him, measured from his waist, into a spot in the world. */
  place(p) {
    const c = Math.cos(this.lean), s = Math.sin(this.lean), y = p.y * c - (p.z ?? 0) * s, z = p.y * s + (p.z ?? 0) * c, a = Math.sin(this.yaw), b = Math.cos(this.yaw), k = this.size, x = p.x ?? 0;
    return { x: this.x + (x * b + z * a) * k, y: this.y + this.up + (this.lift + y) * k, z: this.z + (z * b - x * a) * k };
  }
  centre() { return this.place(HEAD); }
  think(dt, player, footing) {
    super.think(dt, player, footing);
    if (!this.alive) return;
    this.noise = Math.max(0, this.noise - dt);
    if (!this.nest || flat(this.nest, player) > 5) this.nest = { x: player.x, z: player.z, since: 0 }; else this.nest.since += dt; // how long you have been in the same place
    if (this.state !== 'hang') { this.y = this.near(this.y, clamp(footing.y - 4, 0, 1.6), 3, dt); this.up = this.near(this.up, 0, 9, dt); }
    if (this.lane !== 3 && this.up < 4) for (const [x, z] of PILLARS) { // round the pillars, not through them
      const dx = this.x - x, dz = this.z - z, d = Math.hypot(dx, dz) || 0.01, room = 3 * this.size;
      if (d < room) { const k = Math.min(1, dt * 14) * (room - d) / d; this.x += dx * k; this.z += dz * k; const way = Math.sign(dx * (player.z - z) - dz * (player.x - x)) || 1; if (this.state === 'prowl' || this.state === 'slap') { this.x -= (dz / d) * way * 9 * dt; this.z += (dx / d) * way * 9 * dt; } }
    }
    if (!['crawl', 'lunge'].includes(this.state)) this.lane = 0;
    if (this.state !== 'sweep') this.arc = 0;
    const to = this.state === 'swallow' && this.clock > SWALLOW.wind * 0.4 && this.clock < SWALLOW.wind + SWALLOW.pull ? 1 : this.state === 'lost' && this.clock < LISTEN.open ? 1 : this.state === 'dazed' ? 0.7 : ['scream', 'hungrier', 'starving'].includes(this.state) ? 0.5 : 0;
    this.gape = this.near(this.gape, to, to ? 6 : 9, dt);
  }
  wipe() { super.wipe(); this.lane = 0; this.arc = 0; }
  turn(player, dt, rate) { this.yaw += clamp(gap(this.yaw, Math.atan2(player.x - this.x, player.z - this.z)), -rate * dt, rate * dt); }
  go(p, speed, dt, stay = 0) {
    const dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz) || 1, most = clamp(d - stay, 0, speed * dt);
    this.x = clamp(this.x + (dx / d) * most, -EDGE, EDGE); this.z = clamp(this.z + (dz / d) * most, -EDGE, EDGE);
  }
  stand(dt, low = 0, tilt = 0, rate = 7) { this.low = this.near(this.low, low, rate, dt); this.tilt = this.near(this.tilt, tilt, rate, dt); }
  /** How dark it is, from 0 to 1. Every computer works this out for itself. */
  get gloom() {
    if (!this.alive) return Math.max(0.25, 0.6 - this.clock * 0.08);
    const base = DIM[this.stage], c = this.clock;
    if (this.state === 'intro') return c < 5.4 ? 0.8 : mix(0.8, base, clamp((c - 5.4) / 1.2, 0, 1));
    if (this.state === 'listen') return mix(base, 0.86, ease(clamp(c / 0.7, 0, 1)));
    if (this.state === 'lunge') return 0.8;
    return base;
  }

  // ---------- Coming and going ----------
  /** He hangs over something on the floor, with his back to you. Then he smells you. */
  intro(dt) {
    const c = this.clock, rise = ease(clamp((c - 2.9) / 1.5, 0, 1));
    this.low = 1 - rise; this.yaw = this.home + 2.5 * (1 - ease(clamp((c - 2) / 1.3, 0, 1)));
    this.tilt = 0.12 * Math.sin(c * 9) * (c < 1.7 ? 1 : 0) - 0.42 * ease(clamp((c - 5.1) / 0.4, 0, 1)) * (1 - ease(clamp((c - 6.5) / 0.4, 0, 1)));
    this.gape = ease(clamp((c - 4.9) / 0.6, 0, 1)) * (1 - 0.9 * ease(clamp((c - 6.4) / 0.5, 0, 1)));
    if (this.at(0, 0.3)) this.api.sound('gnaw', this);
    if (this.at(1, 1.1)) this.api.sound('gnaw', this);
    if (this.at(2, 1.8)) this.api.sound('sniff', this);
    if (this.at(3, 2.9)) this.api.sound('bonecrack', this);
    if (this.at(4, 3.6)) this.api.sound('bonecrack', this);
    if (this.at(5, 4.7)) this.api.sound('tear', this);
    if (this.at(6, 5.4)) this.api.sound('starve', this);
    if (c > 5.4 && c < 6.6) this.api.shake(0.5);
    if (c > 7) { this.low = 0; this.tilt = 0; this.enter('prowl'); }
  }
  /** Between two moves he comes over to you. */
  prowl(dt, player, footing) {
    this.stand(dt); this.turn(player, dt, 4.5); this.go(player, STEP[this.stage] * this.tempoBase, dt, 6.5 * this.size);
    if (this.stage > 1 && this.at(0, 0.2)) this.spit(player, 5, 0.7);
    if (this.clock < this.breather([0.85, 0.65, 0.5][this.stage])) return;
    if (this.turns(this.stage ? 'starving' : 'hungrier')) return;
    const d = flat(this, player), calm = !this.strikes.length && !this.blobs.length;
    if (d > 27 && this.lastMove !== 'crawl') { this.lastMove = 'crawl'; this.enter('crawl'); return; }
    const ledge = footing.y > 3.5, floor = ledge ? ['slap', 'slap', 'retch', 'roots', 'sweep'] : ['crawl', 'crawl', 'scream']; // no use crawling at somebody on a shelf
    if (this.nest.since > 7) { this.choose(['slap', 'slap', 'roots', 'retch', ...(this.stage ? ['hang'] : [])]); return; } // somebody has settled in
    this.choose([...(d < 15 ? ['slap', 'sweep', 'sweep'] : ['retch', 'roots']), 'slap', 'sweep', 'retch', 'roots', ...floor, 'swallow', 'swallow', ...(calm && this.rate-- <= 0 ? ['listen', 'listen', 'listen'] : []), ...(this.stage ? ['hang', 'hang'] : [])]);
    if (this.state === 'listen') this.rate = 3;
  }
  grow(k) { this.size = mix(SIZES[this.stage - 1], SIZES[this.stage], ease(clamp(k, 0, 1))); }
  hungrier(dt, player) {
    if (this.at(0, 0)) { this.wipe(); this.api.announce('STILL HUNGRY'); this.api.sound('tear', this); }
    this.stand(dt, 0, -0.4); this.turn(player, dt, 4); this.api.shake(0.35); this.grow(this.clock / 1.2);
    if (this.at(1, 0.7)) { this.api.sound('starve', this); this.ripple({ x: this.x, y: 0, z: this.z }, 16, 16, 44, 4); }
    if (this.clock > 1.8) { this.size = SIZES[1]; this.quick = 1.1; this.lastMove = 'hang'; this.enter('hang'); }
  }
  /** Whatever is in there gives up on him and pulls him open for good. */
  starving(dt, player) {
    if (this.at(0, 0)) { this.wipe(); this.api.announce('STARVING'); this.api.sound('tear', this); }
    this.stand(dt, 0, -0.5); this.turn(player, dt, 4); this.api.shake(0.6); this.grow((this.clock - 0.5) / 1.1);
    if (this.at(1, 0.8)) this.api.sound('starve', this);
    if (this.at(2, 1.3)) for (const v of [20, 12]) this.ripple({ x: this.x, y: 0, z: this.z }, v, 16, 48, 4);
    if (this.clock > 2.2) { this.size = SIZES[2]; this.quick = 1.2; this.lastMove = 'crawl'; this.enter('crawl'); }
  }
  /** You hit him where it hurts. */
  dazed(dt) { if (this.at(0, 0)) this.wipe(); this.stand(dt, 0.25, -0.55); if (!this.dazedFor()) this.enter('prowl'); }

  // ---------- Attacks ----------
  /** One hand after the other. His arms reach a lot further than you think. */
  slap(dt, player, footing) {
    if (this.at(0, 0)) this.sent = 0;
    const most = 4 + this.stage * 2 + (this.level > 3 ? 1 : 0);
    this.stand(dt, 0.12, 0.12); this.turn(player, dt, 3); this.go(player, 8 * this.tempoBase, dt, 7 * this.size);
    if (this.sent < most && this.clock > this.sent * SLAP.every) {
      const lead = this.sent % 3 === 2 ? 0.55 : 0; // the third one is where you are going
      this.strike(clamp(footing.x + player.vx * lead, -EDGE, EDGE), clamp(footing.z + player.vz * lead, -EDGE, EDGE), footing, SLAP.wait / this.tempo, SLAP.r, 23); this.sent++;
    }
    if (this.clock > most * SLAP.every + SLAP.wait + 0.35) this.enter('prowl');
  }
  /** An arm along the floor, all the way round. Jump. */
  sweep(dt, player, footing) {
    if (this.at(0, 0)) { this.sent = 0; this.plane = 0; this.side = Math.random() < 0.5 ? 1 : -1; }
    const most = 2 + this.stage, t = this.clock - this.sent * SWEEP.every; this.stand(dt, 0.45, 0.1);
    if (t < SWEEP.wind) { if (t < SWEEP.wind - 0.42) this.plane = this.near(this.plane, footing.y > 3.5 ? footing.y : 0, 14, dt); this.arc = SWEEP.wide * this.side; this.turn(player, dt, 5); this.go(player, 9 * this.tempoBase, dt, 7 * this.size); if (this.at(1 + this.sent * 2, this.sent * SWEEP.every + SWEEP.wind - 0.42)) this.api.sound('creak', this); }
    else { if (this.at(2 + this.sent * 2, this.sent * SWEEP.every + SWEEP.wind)) this.api.sound('drag', this); this.arc = SWEEP.wide * this.side * (1 - 2 * clamp((t - SWEEP.wind) / SWEEP.lash, 0, 1)); }
    if (t > SWEEP.every) { this.sent++; this.side *= -1; if (this.sent >= most) this.enter('prowl'); }
  }
  get sweeping() { const t = this.clock - this.sent * SWEEP.every; return this.state === 'sweep' && t > SWEEP.wind && t < SWEEP.wind + SWEEP.lash; }
  /** His chest opens like a door, and everything in the room wants to be inside. Get behind a pillar, or run. Or shoot. */
  swallow(dt, player) {
    if (this.at(0, 0)) { this.api.announce('OPEN WIDE'); this.api.sound('tear', this); }
    if (this.at(1, SWALLOW.wind)) this.api.sound('inhale', this);
    this.stand(dt, 0, -0.16); this.turn(player, dt, this.clock < SWALLOW.wind ? 5 : 1.4);
    if (this.clock > SWALLOW.wind && this.clock < SWALLOW.wind + SWALLOW.pull) this.api.shake(0.2);
    if (this.clock > SWALLOW.wind + SWALLOW.pull + SWALLOW.wind2) this.enter('prowl');
  }
  get pulling() { return this.state === 'swallow' && this.clock > SWALLOW.wind && this.clock < SWALLOW.wind + SWALLOW.pull; }
  /** Better out than in. */
  retch(dt, player, footing) {
    this.stand(dt, 0.1, this.clock < 0.6 ? -0.35 : 0.35, 9); this.turn(player, dt, 4);
    if (this.at(0, 0)) { this.sent = 0; this.api.sound('gurgle', this); }
    const most = 2 + this.stage;
    if (this.sent < most && this.clock > 0.65 + this.sent * 0.7) {
      this.api.sound('retch', this); const from = () => this.place({ x: (Math.random() - 0.5) * 0.5, y: 4.4, z: 0.9 });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + this.sent, r = i ? 4.2 + Math.random() * 3 : 0; this.lob(from(), clamp(footing.x + player.vx * 0.5 + Math.sin(a) * r, -EDGE, EDGE), clamp(footing.z + player.vz * 0.5 + Math.cos(a) * r, -EDGE, EDGE), footing, (1.05 + Math.random() * 0.2) / this.tempo, 4 + Math.random() * 2, 24, 3); }
      this.sent++;
    }
    if (this.clock > 0.65 + most * 0.7 + 0.5) this.enter('prowl');
  }
  /** What he spits on the way: slow, wide apart, and worth punching. */
  spit(player, n, wide) {
    const from = this.place({ x: 0, y: 4.5, z: 1 }), dx = player.x - from.x, dy = player.y + 1 - from.y, dz = player.z - from.z, l = Math.hypot(dx, dy, dz), a = Math.atan2(dx, dz), f = Math.hypot(dx, dz) / l;
    for (let i = 0; i < n; i++) { const b = a + ((i / (n - 1)) - 0.5) * wide; this.shoot(from, { x: Math.sin(b) * f, y: dy / l, z: Math.cos(b) * f }, 20 * this.tempoBase, 13, 5); } this.api.sound('spit', this);
  }
  /** He gets down on his hands. You will wish he hadn't. */
  crawl(dt, player) {
    if (this.at(0, 0)) { this.sent = 0; this.api.sound('bonecrack', this); }
    const whole = CRAWL.aim + CRAWL.lock + CRAWL.dash + CRAWL.rest, t = this.clock - this.sent * whole; this.stand(dt, 1, 0.12 * Math.sin(this.clock * 24) * +(t > CRAWL.aim + CRAWL.lock), 11);
    if (t < CRAWL.aim) this.aimAt(player, dt, 1);
    else if (t < CRAWL.aim + CRAWL.lock) this.lane = 2;
    else if (t < whole - CRAWL.rest) this.dash(dt, CRAWL.speed, 'scuttle');
    else this.lane = 0;
    if (t > whole) { this.sent++; if (this.sent >= 2 + this.stage) this.enter('prowl'); }
  }
  aimAt(p, dt, mark) {
    this.turn(p, dt, 13); const dx = Math.sin(this.yaw), dz = Math.cos(this.yaw), from = { x: this.x, y: 1.5, z: this.z };
    Object.assign(this, { lane: mark, laneX: this.x, laneZ: this.z, laneDx: dx, laneDz: dz, laneFar: Math.min(31, (raycast(this.map.solids, from, { x: dx, y: 0, z: dz }, 40)?.t ?? 40) - 1.6) });
  }
  dash(dt, speed, name) {
    if (this.lane !== 3) { this.lane = 3; this.api.sound(name, this); }
    const left = this.laneFar - Math.hypot(this.x - this.laneX, this.z - this.laneZ), go = clamp(speed * dt * this.tempo, 0, Math.max(0, left));
    this.x = clamp(this.x + this.laneDx * go, -EDGE, EDGE); this.z = clamp(this.z + this.laneDz * go, -EDGE, EDGE);
  }
  /** What hangs out of him goes into the floor. It comes up again closer to you. */
  roots(dt, player, footing) {
    this.stand(dt, 0.3, 0.05); this.turn(player, dt, 2);
    if (this.at(0, 0)) { this.sent = 0; this.api.sound('gurgle', this); }
    if (this.at(1, 0.45)) {
      const a = Math.atan2(player.x - this.x, player.z - this.z), n = 3 + this.stage; this.api.sound('squelch', this);
      for (let l = 0; l < n; l++) for (let i = 0; i < 9; i++) { const b = a + (l - (n - 1) / 2) * 0.36, r = 5 + i * 3.1, x = this.x + Math.sin(b) * r, z = this.z + Math.cos(b) * r; if (Math.abs(x) < EDGE && Math.abs(z) < EDGE) this.strike(x, z, footing, (0.6 + i * 0.085) / this.tempo, 1.75, 20); }
    }
    if (this.clock > 1.7 && this.sent < 3 + this.stage && this.clock > 1.7 + this.sent * 0.42) { this.sent++; this.strike(footing.x + player.vx * 0.2, footing.z + player.vz * 0.2, footing, 0.66 / this.tempo, 2.2, 20); }
    if (this.clock > 1.9 + (3 + this.stage) * 0.42 + 0.5) this.enter('prowl');
  }
  /** Three rings along the floor. */
  scream(dt, player) {
    this.stand(dt, 0, -0.45); this.turn(player, dt, 3);
    if (this.at(0, 0)) { this.sent = 0; this.api.sound('sniff', this); }
    if (this.at(1, 0.6)) this.api.sound('starve', this);
    if (this.clock > 0.75) this.api.shake(0.3);
    if (this.sent < 3 + this.stage && this.clock > 0.8 + this.sent * 0.52) { this.sent++; this.ripple({ x: this.x, y: 0, z: this.z }, 19, 19, 46, 3); if (this.stage) this.spit(player, 3, 0.5); }
    if (this.clock > 0.8 + (3 + this.stage) * 0.52 + 0.5) this.enter('prowl');
  }
  /** The light goes and he holds his breath. He cannot see you. Whoever moves, he hears. */
  listen(dt, player) {
    if (this.at(0, 0)) { this.wipe(); this.api.announce('DON\'T MOVE'); this.api.sound('hush', this); this.noise = 0; }
    if (this.at(1, LISTEN.hush)) this.api.sound('sniff', this);
    if (this.at(2, 2.4)) this.api.sound('heartbeat');
    if (this.at(3, 3.1)) this.api.sound('sniff', this);
    if (this.at(4, 4)) this.api.sound('heartbeat');
    this.stand(dt, 0.72, 0.2 + 0.1 * Math.sin(this.clock * 1.7), 3); this.turn(player, dt, 1.6); this.go(player, 5.5, dt, 7.8 * this.size);
    if (this.clock < LISTEN.hush) return;
    const crowd = this.crowd ?? [player], heard = crowd.find((p) => Math.hypot(p.vx, p.vy, p.vz) > LISTEN.loud) ?? (this.noise > 0 ? crowd.reduce((a, b) => (flat(this, a) < flat(this, b) ? a : b)) : null);
    if (heard) { this.heard = heard; this.enter('lunge'); } else if (this.clock > LISTEN.ends) this.enter('lost');
  }
  /** There you are. */
  lunge(dt, player) {
    if (this.at(0, 0)) { this.api.announce('HEARD YOU'); this.api.sound('starve', this); this.lane = 0; }
    this.stand(dt, 1, 0, 13); this.api.shake(0.3);
    if (this.clock < LISTEN.lunge * 0.55) this.aimAt(this.heard ?? player, dt, 1);
    else if (this.clock < LISTEN.lunge) this.lane = 2;
    else if (this.clock < LISTEN.lunge + LISTEN.dash) this.dash(dt, CRAWL.speed * 1.15, 'scuttle');
    else { this.lane = 0; if (this.clock > LISTEN.lunge + LISTEN.dash + 0.4) this.enter('prowl'); }
  }
  /** Nobody there. He lets himself go for a moment. */
  lost(dt) {
    if (this.at(0, 0)) { this.api.announce('NOW'); this.api.sound('tear', this); }
    this.stand(dt, 0, -0.3, 5); if (this.clock > LISTEN.open * this.tempo) this.enter('prowl');
  }
  /** Up into the dark. Look at the floor. */
  hang(dt, player, footing) {
    const whole = HANG.up + HANG.over + HANG.lock + HANG.fall + HANG.stay, most = 1 + this.stage;
    if (this.at(0, 0)) this.sent = 0;
    const t = this.clock - this.sent * whole, top = ROOF + 4;
    if (t < HANG.up) { this.stand(dt, 0, 0); this.up = top * ease(t / HANG.up); if (this.at(1 + this.sent * 3, this.sent * whole)) this.api.sound('climb', this); }
    else if (t < HANG.up + HANG.over) { this.up = top; this.x = this.near(this.x, clamp(footing.x + player.vx * 0.25, -EDGE, EDGE), 9, dt); this.z = this.near(this.z, clamp(footing.z + player.vz * 0.25, -EDGE, EDGE), 9, dt); }
    else if (t < HANG.up + HANG.over + HANG.lock) { if (this.at(2 + this.sent * 3, this.sent * whole + HANG.up + HANG.over)) { this.api.warn({ x: this.x, y: 0, z: this.z }, HANG.r * this.size, (HANG.lock + HANG.fall) / this.tempo); this.api.sound('creak', this); } }
    else if (t < whole - HANG.stay) { this.low = 0.6; this.up = top * (1 - ease((t - HANG.up - HANG.over - HANG.lock) / HANG.fall)); }
    else { this.up = 0; if (this.at(3 + this.sent * 3, this.sent * whole + whole - HANG.stay)) { this.api.sound('slam', this); this.api.shake(0.9); this.fell = 1; this.ripple({ x: this.x, y: 0, z: this.z }, 18, 18, 40, 4); this.api.burst({ x: this.x, y: 0.5, z: this.z }, 30, 14, 2.4); } }
    if (t > whole) { this.sent++; this.fell = 0; if (this.sent >= most) { this.up = 0; this.enter('prowl'); } }
  }
  /** He finally gets hold of something to eat. It is him. */
  dying(dt) {
    const c = this.clock; this.lane = 0; this.arc = 0; this.up = this.near(this.up, 0, 9, dt);
    this.gape = this.near(this.gape, 1, 5, dt); this.low = this.near(this.low, 0.15, 4, dt); this.tilt = 0.2 * Math.sin(c * 21) * (c < 2.6 ? 1 : 0) + 0.9 * ease(clamp((c - 1.6) / 1.6, 0, 1));
    if (this.at(0, 0)) this.api.sound('starve', this);
    if (this.at(1, 1.2)) this.api.sound('tear', this);
    if (this.at(2, 2)) this.api.sound('gnaw', this);
    if (this.at(3, 2.8)) { this.api.sound('gnaw', this); this.api.sound('bonecrack', this); }
    this.api.shake(c < 3.6 ? 0.4 : 0); this.size = SIZES[2] * (1 - ease(clamp((c - 2.2) / 1.5, 0, 1)) * 0.97);
    if (this.at(4, 3.7)) { this.api.sound('squelch', this); this.api.burst({ x: this.x, y: 1.6, z: this.z }, 60, 15, 3); }
    if (c > 4.6) { this.enter('gone'); this.api.bossDone(); }
  }

  // ---------- What you can punch ----------
  /** A hand as it comes down, or an arm as it comes round. */
  get blow() {
    if (this.state === 'slap') { const s = this.strikes.find((o) => o.t > o.time - SWEEP.parry && o.t < o.time + 0.05); return s ? { x: s.x, y: s.y + 1.8, z: s.z, reach: 5.2 } : null; }
    if (!this.sweeping) return null;
    const a = this.yaw + this.arc, p = this.prey; if (!p) return null;
    const d = clamp(flat(this, p), 2, SWEEP.reach * this.size); return { x: this.x + Math.sin(a) * d, y: this.plane + 1, z: this.z + Math.cos(a) * d, reach: 5.2 };
  }
  damage(amount) {
    if (!this.alive) return false;
    this.noise = 0.3; // that, he heard
    return super.damage(amount * (this.pulling ? OPEN.swallow : this.state === 'lost' ? OPEN.lost : 1));
  }

  // ---------- What hurts ----------
  get landing() { return this.state === 'slap' ? 'slam' : 'squelch'; }
  harm(dt, player, footing) {
    super.harm(dt, player, footing); this.prey = player;
    if (!this.alive) return;
    this.sweepWait = (this.sweepWait ?? 0) - dt; const was = this.lastArc ?? 0; this.lastArc = this.arc;
    if (this.sweeping && this.sweepWait <= 0 && !(this.spared > 0)) {
      const d = flat(this, player), a = gap(this.yaw, Math.atan2(player.x - this.x, player.z - this.z)), low = Math.min(was, this.arc) - 0.1, high = Math.max(was, this.arc) + 0.1;
      if (Math.abs(was) <= SWEEP.wide + 0.01 && d < SWEEP.reach * this.size && a > low && a < high && player.y - this.plane < SWEEP.tall && player.y > this.plane - 2) { this.sweepWait = 0.5; const s = Math.cos(this.yaw + a) * -this.side, c = Math.sin(this.yaw + a) * this.side; this.api.hurt(25 * this.power, { x: player.x - s, z: player.z - c }, { shove: 11, how: 'sweep' }); }
    }
    if (this.pulling) this.pull(player);
    if (this.state === 'hang' && this.fell && !this.hitBy) { this.hitBy = true; const d = flat(this, player); if (d < HANG.r * this.size && player.y < 4.5) this.api.hurt(38 * this.power, this, { shove: 14, how: 'drop' }); }
    if (!this.fell) this.hitBy = false;
  }
  /** Towards his chest. A pillar in between takes the wind out of it. */
  pull(player) {
    const c = this.place({ x: 0, y: 1.6, z: 0.4 }), dx = c.x - player.x, dy = c.y - player.y - 0.9, dz = c.z - player.z, d = Math.hypot(dx, dy, dz) || 1;
    if (d > 1.5 && raycast(this.map.solids, { x: player.x, y: player.y + 0.9, z: player.z }, { x: dx / d, y: dy / d, z: dz / d }, d - 1)) return;
    const k = clamp((this.clock - SWALLOW.wind) * 2, 0, 1) * clamp(1.35 - d / 60, 0.45, 1) * SWALLOW.speed;
    player.wind = { x: (dx / d) * k, y: player.grounded ? 0 : (dy / d) * k * 0.6, z: (dz / d) * k };
    if (Math.hypot(dx, dz) < SWALLOW.bite * this.size) this.thrown(player, this, 36, 20, 9, 'swallow');
  }
  bump(dt, player) {
    if (!this.alive || this.up > 5) return;
    const dash = this.lane === 3, wide = dash ? CRAWL.r * this.size : 0;
    if (dash && flat(this, player) < wide + 0.5 && player.y - this.y < 3.6) { this.thrown(player, this, this.state === 'lunge' ? 36 : 27, 19, 9); return; }
    for (const o of [...CHEST, HEAD]) { const c = this.place(o); if (Math.hypot(player.x - c.x, player.y + 0.9 - c.y, player.z - c.z) < o.r * this.size + 0.5) { this.thrown(player, this, ['intro', 'dazed', 'lost'].includes(this.state) ? 0 : 22, 17, 8); return; } }
    if (Math.hypot(player.x - this.x, player.z - this.z) < 0.9 * this.size + 0.4 && player.y < this.y + this.lift * this.size) this.thrown(player, this, ['intro', 'dazed', 'lost'].includes(this.state) ? 0 : 18, 15, 8); // you walked into his insides
  }

  // ---------- Being shot ----------
  hit(o, d, far) {
    let best = null;
    if (!this.alive || this.state === 'intro' || this.up > ROOF - 4) return null;
    const test = (p, crit) => { const t = raySphere(o, d, this.place(p), p.r * this.size); if (t !== null && t < (best?.t ?? far)) best = { t, target: this, crit, blocked: false }; };
    test(HEAD, true); for (const p of CHEST) test(p, this.gape > 0.6);
    return best;
  }
  // ---------- For players on other computers ----------
  pack() {
    const { state, clock, stage, sent, x, y, z, yaw, size, low, tilt, gape, up, arc, plane, side, lane, laneX, laneZ, laneDx, laneDz, laneFar, enraged, health, maxHealth } = this;
    return { state, clock, stage, sent, x, y, z, yaw, size, low, tilt, gape, up, arc, plane, side, lane, laneX, laneZ, laneDx, laneDz, laneFar, enraged, health, maxHealth, hot: this.flash > 0, fell: this.fell ? 1 : 0 };
  }
  unpack({ hot, stage, sent, side, lane, fell, ...rest }) {
    if (rest.state === 'dying' && this.alive) { this.alive = false; this.wipe(); }
    Object.assign(this, rest, { stage: Math.floor(stage), sent: Math.floor(sent), side: side < 0 ? -1 : 1, lane: Math.floor(lane), fell: fell >= 1, flash: hot ? 0.1 : 0 });
  }
  nameOf() { return ''; }
  part() { return this; }
  /** For his picture in the Index. */
  pose() { Object.assign(this, { x: 0, y: 0, z: 0, yaw: 0.15, low: 0, tilt: 0, gape: 0.1, state: 'prowl', clock: 1, size: 1, stage: 0 }); }
}
