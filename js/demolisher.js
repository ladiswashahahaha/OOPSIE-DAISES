// The Demolisher: how the boss fights. No graphics in here; see bossmodel.js for its looks.
// It reaches the rest of the game through `api`:
//   hurt, explosion, sound, shake, announce(text), warn(at, radius, seconds), spit(from), geyser(at), minionsLeft(), splash, bossDone
import { raySphere, raycast } from './world.js';
import { peak } from './boss.js';

const TAU = Math.PI * 2;
export const SCALE = 1.18; // how big it is; the positions below are for 1
export const DEPTH = 36 * SCALE; // how far down it hides
const REACH = 47;
export const WAVE_HEIGHT = 1.1; // clear this and the shockwave passes under you
export const SWEEP_HEIGHT = 0.9;  // and this, for the arm
export const BEAM = { warn: 1.2, fire: 3, reach: 90, width: 1.5 }; // seconds of warning, seconds of firing, metres
const BEAM_TURN = 0.5;           // radians per second: slower than a player who keeps moving
const TOUCH = { damage: 40, out: 17, up: 10 }; // for touching its body: health lost, launch speed
const HEALTH = 4200;

// Positions on its body: x to its left/right, y above the lava, z forward.
export const BODY = {
  head: { x: 0, y: 22, z: 3, r: 3.7 },
  mouth: { x: 0, y: 19.6, z: 7 },
  hatch: { x: 0, y: 25.2, z: 2.4 }, // opens on top of the head for the lava beam
  balls: [{ x: 0, y: 9, z: 0, r: 7.8 }, { x: 0, y: 14, z: 1, r: 6.8 }, { x: 12, y: 15, z: 0, r: 4.6 }, { x: -12, y: 15, z: 0, r: 4.6 }],
  shoulder: { x: 12, y: 15, z: 1 },
  rest: { x: 17, y: 6, z: 10 },
};
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const mix = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class Demolisher {
  constructor(level, map, nav, api, player) {
    Object.assign(this, { level, map, nav, api });
    this.lava = map.lavaLevel;
    this.maxHealth = this.health = HEALTH * (1 + (level - 1) * 0.6) * peak(level).health;
    this.power = (1 + (level - 1) * 0.2) * peak(level).power;
    this.tempoBase = Math.min(1.6, 1 + (level - 1) * 0.1) + peak(level).tempo;
    this.screams = level > 1 ? [0.8, 0.5, 0.2] : [0.75, 0.45]; // health at which it calls for help
    this.enraged = false; this.alive = true; this.flash = 0;
    this.up = 0; this.mouth = 0;
    this.berth = [...map.berths].sort((a, b) => flat(b, player) - flat(a, player))[0]; // rises across the lake, where you can see all of it
    this.x = this.berth.x; this.z = this.berth.z; this.yaw = Math.atan2(player.x - this.x, player.z - this.z);
    this.fists = [-1, 1].map((side) => ({ side, ...this.place({ ...BODY.rest, x: BODY.rest.x * side }) }));
    this.arm = null;
    this.beam = null; this.hatch = 0;
    this.waves = []; this.blobs = [];
    this.moves = 0; this.lastMove = '';
    this.enter('intro');
  }
  get tempo() { return this.tempoBase * (this.enraged ? 1.4 : 1); }
  get exposed() { return this.alive && this.up > 0.55 && this.state !== 'intro'; }

  /** Turns a spot on its body into a spot in the world. */
  place(p) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    return { x: this.x + (p.x * c + p.z * s) * SCALE, y: this.lava + p.y * SCALE - (1 - this.up) * DEPTH, z: this.z + (p.z * c - p.x * s) * SCALE };
  }
  enter(state) { this.state = state; this.clock = 0; this.did = 0; }
  /** True once, when the clock passes a moment. Moments must be asked for in order. */
  at(n, moment) { if (this.did > n || this.clock < moment) return false; this.did = n + 1; return true; }
  turn(player, dt, rate) {
    const want = Math.atan2(player.x - this.x, player.z - this.z), gap = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
    this.yaw += clamp(gap, -rate * dt, rate * dt);
  }
  moveFist(f, to, rate, dt) { const k = 1 - Math.exp(-rate * dt); f.x = mix(f.x, to.x, k); f.y = mix(f.y, to.y, k); f.z = mix(f.z, to.z, k); }
  restFists(dt, except) {
    for (const f of this.fists) if (f !== except) this.moveFist(f, this.place({ ...BODY.rest, x: BODY.rest.x * f.side, y: BODY.rest.y + Math.sin(this.time * 1.3 + f.side) }), this.up < 1 ? 20 : 4, dt);
  }

  /** footing: the last ground the player stood on, so attacks aim at platforms and not thin air. */
  step(dt, player, footing) { this.think(dt, player, footing); this.carry(dt, player); this.harm(dt, player, footing); }
  /** What it decides and does. With friends, only one computer runs this; every computer runs the other two. */
  think(dt, player, footing) {
    this.time = (this.time ?? 0) + dt;
    this.clock += dt * (['intro', 'dying', 'hidden'].includes(this.state) ? 1 : this.tempo);
    this.flash = Math.max(0, this.flash - dt);
    this[this.state](dt, player, footing);
  }
  /** Moves what it has already thrown. */
  carry(dt) { this.stepWaves(dt); this.stepBlobs(dt); }
  /** What hits this player. Touching its body is in bump(). */
  harm(dt, player) { this.armHits(player); this.wavesHit(player); this.beamHits(dt, player); }

  // ---------- Coming and going ----------
  intro(dt, player) {
    this.turn(player, dt, 9);
    this.up = this.clock < 2.2 ? 0.62 * ease(this.clock / 2.2) : mix(0.62, 1, ease(clamp((this.clock - 3.2) / 2.6, 0, 1))); // eyes first, then the rest
    if (this.at(0, 0)) this.api.sound('rumble');
    if (this.at(1, 3.2)) this.api.sound('rumble');
    if (this.at(2, 5.8)) this.api.sound('roar');
    this.mouth = this.clock > 5.7 ? Math.sin(clamp((this.clock - 5.7) / 1.2, 0, 1) * Math.PI) : 0;
    this.api.shake(this.clock > 5.7 ? 0.5 : 0.22);
    if (this.clock > 5.3) for (const f of this.fists) this.moveFist(f, this.place({ x: 20 * f.side, y: 27, z: 5 }), 5, dt); // up they go for the roar
    else this.restFists(dt);
    if (this.clock > 7) this.enter('idle');
  }
  idle(dt, player) {
    this.turn(player, dt, 1.6);
    this.restFists(dt);
    if (this.clock < 0.9) return;
    if (!this.enraged && this.health < this.maxHealth * 0.3) { this.enraged = true; this.enter('rage'); return; }
    if (this.screams.length && this.health < this.maxHealth * this.screams[0]) { this.screams.shift(); this.enter('scream'); return; }
    const far = flat(this, player) > REACH - 2;
    if (this.above(player) && Math.random() < 0.8) { this.lastMove = 'erupt'; this.enter('erupt'); return; } // no camping up there
    if (this.moves >= 4 || (far && this.lastMove === 'barrage')) { this.moves = 0; this.lastMove = 'sink'; this.enter('sink'); return; }
    const pick = (far ? ['barrage'] : ['slam', 'slam', 'sweep', 'sweep', 'barrage', 'barrage', 'erupt']).filter((m) => far || m !== this.lastMove);
    this.lastMove = pick[Math.floor(Math.random() * pick.length)];
    this.moves++;
    this.enter(this.lastMove);
  }
  rage(dt) {
    if (this.at(0, 0)) { this.api.sound('roar'); this.api.announce('ENRAGED'); }
    this.mouth = Math.sin(clamp(this.clock / 2, 0, 1) * Math.PI);
    this.api.shake(0.45);
    for (const f of this.fists) this.moveFist(f, this.place({ x: 20 * f.side, y: 27, z: 5 }), 5, dt);
    if (this.clock > 2) this.enter('idle');
  }
  sink(dt) {
    if (this.at(0, 0)) this.api.sound('rumble');
    this.up = 1 - ease(clamp(this.clock / 1.3, 0, 1));
    this.api.shake(0.2);
    this.restFists(dt);
    if (this.clock > 1.3) this.enter('hidden');
  }
  hidden(dt, player, footing) {
    this.up = 0;
    this.restFists(dt);
    if (this.api.minionsLeft() > 0) { this.magma(dt, player, footing); return; }
    if (this.clock < 1.2) return;
    // Surface somewhere else, on the player's side of the lake more often than not.
    const others = this.map.berths.filter((b) => b !== this.berth).sort((a, b) => flat(a, player) - flat(b, player));
    this.berth = others[Math.floor(Math.random() * 4)];
    this.x = this.berth.x; this.z = this.berth.z;
    this.yaw = Math.atan2(player.x - this.x, player.z - this.z);
    this.enter('rise');
  }
  rise(dt, player) {
    if (this.at(0, 0)) this.api.sound('rumble');
    this.turn(player, dt, 2);
    this.up = ease(clamp(this.clock / 1.4, 0, 1));
    this.api.shake(0.3);
    this.restFists(dt);
    if (this.clock > 1.4) this.enter('idle');
  }

  // ---------- Attacks ----------
  slam(dt, player, footing) {
    const f = this.fist ??= this.fists[Math.floor(Math.random() * 2)];
    if (this.clock < 0.85) { // follows you, then commits
      this.turn(player, dt, 1.2);
      const d = flat(this, footing) || 1, k = Math.min(1, REACH / d);
      this.aim = { x: this.x + (footing.x - this.x) * k, y: footing.y, z: this.z + (footing.z - this.z) * k };
    }
    if (this.clock < 1.1) this.moveFist(f, { x: mix(this.x, this.aim.x, 0.8), y: this.aim.y + 19, z: mix(this.z, this.aim.z, 0.8) }, 7 * this.tempo, dt);
    if (this.at(0, 0.85)) this.api.warn(this.aim, 6, 0.4 / this.tempo);
    if (this.clock >= 1.1 && this.clock < 1.25) this.moveFist(f, { ...this.aim, y: this.aim.y + 2.6 }, 26 * this.tempo, dt);
    if (this.at(1, 1.25)) {
      Object.assign(f, this.aim, { y: this.aim.y + 2.6 });
      this.api.sound('slam'); this.api.shake(1);
      this.api.explosion(this.aim, 6, null, { damage: 32 * this.power, quiet: true, how: 'slam' });
      this.ripples = (this.enraged ? 3 : 1) + (this.level > 2 ? 1 : 0);
      this.rippleWait = 0;
    }
    if (this.did >= 2 && this.ripples > 0) {
      this.rippleWait -= dt;
      if (this.rippleWait <= 0) { this.ripples--; this.rippleWait = 0.55; this.waves.push({ ...this.aim, r: 4, speed: 17 * Math.min(1.35, this.tempo), hit: false }); }
    }
    this.restFists(dt, f);
    if (this.clock > 1.9 && !this.ripples) {
      this.fist = null; this.did = 0;
      if (this.enraged && !this.again) { this.again = true; this.enter('slam'); } else { this.again = false; this.enter('idle'); }
    }
  }
  sweep(dt, player, footing) {
    if (this.at(0, 0)) {
      const f = this.fists[Math.floor(Math.random() * 2)];
      const d = flat(this, footing);
      this.arm = { fist: f, middle: Math.atan2(footing.x - this.x, footing.z - this.z), y: footing.y, length: clamp(d + 7, 30, REACH + 4), angle: 0, live: false };
      this.api.sound('charge');
    }
    const a = this.arm, wide = 1.25, side = a.fist.side;
    const k = clamp((this.clock - 1.1) / 1.7, 0, 1); // 0 while it draws back
    a.angle = a.middle + side * mix(wide, -wide, k);
    a.live = k > 0 && k < 1;
    const lift = k === 0 ? 5 * (1 - clamp((this.clock - 0.6) / 0.4, 0, 1)) : 0;
    const at = (r, y) => ({ x: this.x + Math.sin(a.angle) * r, y, z: this.z + Math.cos(a.angle) * r });
    this.moveFist(a.fist, at(a.length, a.y - 1.6 + lift), k > 0 ? 40 : 7, dt);
    a.elbow = at(18, a.y - 1 + lift); // low enough that its top edge is what you have to clear
    if (this.at(1, 1.1)) this.api.sound('swoosh');
    if (a.live) this.api.shake(0.25);
    this.restFists(dt, a.fist);
    if (this.clock > 3.1) {
      this.arm = null;
      if (this.enraged && !this.again) { this.again = true; this.enter('sweep'); } else { this.again = false; this.enter('idle'); }
    }
  }
  armHits(player) {
    const a = this.arm;
    if (!a?.live) { this.armHit = false; return; }
    const d = flat(this, player), angle = Math.atan2(player.x - this.x, player.z - this.z) - a.angle;
    const off = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) * d;
    if (!this.armHit && off < 1.6 && d > 10 && d < a.length + 2 && player.y < a.y + SWEEP_HEIGHT && player.y + player.height > a.y - 1) {
      this.armHit = true;
      const push = -a.fist.side; // the way the arm is travelling
      this.api.hurt(28 * this.power, { x: player.x - Math.cos(a.angle) * push, z: player.z + Math.sin(a.angle) * push }, { shove: 17, how: 'sweep' });
    }
  }
  barrage(dt, player, footing) {
    this.turn(player, dt, 1);
    for (const f of this.fists) this.moveFist(f, this.place({ x: 19 * f.side, y: 17, z: 7 }), 5, dt);
    if (this.at(0, 0)) {
      this.api.sound('charge');
      this.volley = 5 + Math.min(5, this.level) + (this.enraged ? 6 : 0);
      this.thrown = 0;
    }
    if (this.clock > 0.8 && this.thrown < this.volley && this.clock > 0.8 + this.thrown * 0.17) this.throwBlob(player, footing, this.thrown++);
    if (this.clock > 0.8 + this.volley * 0.17 + 0.9) this.enter('idle');
  }
  /** Normally scattered around you; when enraged it also closes a ring around you. */
  throwBlob(player, footing, n) {
    let x, z;
    if (n % 4 === 0) { x = footing.x + player.vx * 0.9; z = footing.z + player.vz * 0.9; }
    else {
      const ring = this.enraged && n > 4, a = ring ? (n / 6) * TAU : Math.random() * TAU, r = ring ? 7 : 3 + Math.random() * 9;
      x = footing.x + Math.cos(a) * r; z = footing.z + Math.sin(a) * r;
    }
    const from = this.place({ ...BODY.shoulder, x: BODY.shoulder.x * (n % 2 ? 1 : -1), y: BODY.shoulder.y + 5 });
    this.lob(from, x, z, footing, 1.7 / this.tempo, 18, 16);
    this.api.sound('lob');
  }
  /** Sends one lump of magma in an arc and marks where it will land. */
  lob(from, x, z, near, time, lift, damage) {
    const y = Math.max(this.nav.ground(x, z, near.y + 4), this.lava);
    this.blobs.push({ from, to: { x, y, z }, t: 0, time, lift, damage, x: from.x, y: from.y, z: from.z });
    if (y > this.lava) this.api.warn({ x, y, z }, 3.8, time);
  }
  /** While its enemies are out, it keeps spitting magma up from under the lava. */
  magma(dt, player, footing) {
    this.magmaWait = (this.magmaWait ?? 1.5) - dt * this.tempo;
    if (this.magmaWait > 0) return;
    this.magmaWait = 1.9;
    const from = { x: this.x, y: this.lava, z: this.z };
    this.api.geyser(from);
    this.api.sound('lob');
    this.lob(from, footing.x + player.vx * 0.8, footing.z + player.vz * 0.8, footing, 2, 24, 12);
    for (let i = 0; i < 1 + Math.min(3, this.level); i++) {
      const a = Math.random() * TAU, r = 5 + Math.random() * 9;
      this.lob(from, footing.x + Math.cos(a) * r, footing.z + Math.sin(a) * r, footing, 1.9 + Math.random() * 0.5, 24, 12);
    }
  }
  /** Is the player hanging around over its head? */
  above(player) { const h = this.place(BODY.head); return player.y > h.y - 4 && flat(player, h) < 24; }
  /** The top of its head opens and a beam of lava shoots out, chasing anyone above while lava rains on everyone else. */
  erupt(dt, player, footing) {
    this.turn(player, dt, 0.5);
    for (const f of this.fists) this.moveFist(f, this.place({ x: 18 * f.side, y: 13, z: 9 }), 5, dt);
    const { warn, fire, reach } = BEAM, from = this.place(BODY.hatch);
    if (this.at(0, 0)) { this.api.sound('alarm'); this.beam = { dir: { x: 0, y: 1, z: 0 }, live: false, length: 0, from }; this.drops = 0; }
    const b = this.beam;
    b.from = from;
    this.hatch = clamp(this.clock / 0.6, 0, 1) * clamp((warn + fire + 0.5 - this.clock) * 3, 0, 1);
    if (this.at(1, warn)) { this.api.sound('beam'); b.live = true; }
    if (this.clock > warn + fire) b.live = false;
    if (b.live) {
      this.api.shake(0.35);
      this.aimBeam(b, player, BEAM_TURN * this.tempo * dt);
      const wall = raycast(this.map.solids, from, b.dir, reach);
      b.length = Math.min(wall?.t ?? reach, b.length + 160 * dt);
      const total = 9 + Math.min(6, this.level * 2) + (this.enraged ? 5 : 0);
      if (this.drops < total && this.clock > warn + 0.3 + this.drops * ((fire - 0.5) / total)) { // half near the player, half anywhere
        const n = this.drops++, spots = this.map.spots, s = spots[Math.floor(Math.random() * spots.length)];
        const a = Math.random() * TAU, r = Math.random() * 10;
        const at = n % 2 ? { x: s.x, y: s.y, z: s.z } : footing;
        this.lob(from, at.x + Math.cos(a) * r, at.z + Math.sin(a) * r, at, 2.1, 22, 16);
      }
    }
    if (this.clock > warn + fire + 0.5) { this.beam = null; this.hatch = 0; this.moves++; this.enter('idle'); }
  }
  beamHits(dt, player) {
    const b = this.beam;
    this.beamWait = (this.beamWait ?? 0) - dt;
    if (!b?.live) return;
    const { from } = b, dx = player.x - from.x, dy = player.y + player.height / 2 - from.y, dz = player.z - from.z;
    const along = clamp(dx * b.dir.x + dy * b.dir.y + dz * b.dir.z, 0, b.length);
    const off = Math.hypot(dx - b.dir.x * along, dy - b.dir.y * along, dz - b.dir.z * along);
    if (this.beamWait <= 0 && off < BEAM.width + 0.7) { this.beamWait = 0.25; this.api.hurt(11 * this.power, from, { burn: true, how: 'beam' }); }
  }
  /** Swings the beam towards the player, but never so low that it would cut through its own shoulders. */
  aimBeam(b, player, most) {
    const dx = player.x - b.from.x, dy = Math.max(player.y + 0.9 - b.from.y, 0.15 * flat(player, b.from)), dz = player.z - b.from.z, len = Math.hypot(dx, dy, dz) || 1;
    const want = { x: dx / len, y: dy / len, z: dz / len };
    const gap = Math.acos(clamp(want.x * b.dir.x + want.y * b.dir.y + want.z * b.dir.z, -1, 1));
    const k = gap < 1e-4 ? 1 : Math.min(1, most / gap);
    const x = mix(b.dir.x, want.x, k), y = mix(b.dir.y, want.y, k), z = mix(b.dir.z, want.z, k), l = Math.hypot(x, y, z) || 1;
    b.dir = { x: x / l, y: y / l, z: z / l };
  }
  scream(dt, player) {
    this.turn(player, dt, 1);
    if (this.at(0, 0)) { this.api.sound('roar'); this.toSpit = 4 + this.level * 2; this.spat = 0; }
    this.mouth = clamp(this.clock * 3, 0, 1) * clamp((3.2 - this.clock) * 4, 0, 1);
    this.api.shake(0.4);
    for (const f of this.fists) this.moveFist(f, this.place({ x: 21 * f.side, y: 20, z: 3 }), 5, dt);
    if (this.clock > 0.8 && this.spat < this.toSpit && this.clock > 0.8 + this.spat * (2 / this.toSpit)) { this.spat++; this.api.spit(this.place(BODY.mouth)); }
    if (this.clock > 3.2) { this.mouth = 0; this.moves = 0; this.enter('sink'); }
  }
  dying(dt) {
    this.api.shake(0.5);
    if (Math.floor(this.clock * 6) > this.did) {
      this.did++;
      const b = BODY.balls[this.did % 4];
      const p = this.place({ x: b.x + (Math.random() - 0.5) * 12, y: b.y + (Math.random() - 0.5) * 12, z: 7 });
      this.api.explosion(p, 5, null, { damage: 0 });
    }
    this.mouth = 0.5 + 0.5 * Math.sin(this.clock * 20);
    this.up = 1 - 0.98 * ease(clamp((this.clock - 1.5) / 3.5, 0, 1));
    for (const f of this.fists) this.moveFist(f, this.place({ x: 14 * f.side, y: 26 + Math.sin(this.clock * 15) * 3, z: 8 }), 6, dt);
    if (this.clock > 5) { this.enter('gone'); this.api.bossDone(); }
  }
  gone() { this.up = 0; }

  // ---------- Things it leaves in the world ----------
  stepWaves(dt) {
    for (const w of this.waves) w.r += w.speed * dt;
    this.waves = this.waves.filter((w) => w.r < 46);
  }
  wavesHit(player) {
    for (const w of this.waves) {
      if (w.hit || Math.abs(flat(w, player) - w.r) > 0.9) continue;
      const ground = this.nav.ground(player.x, player.z, player.y);
      if (Math.abs(ground - w.y) > 1.6 || player.y - ground > WAVE_HEIGHT) continue;
      w.hit = true;
      this.api.hurt(18 * this.power, w, { shove: 11, how: 'wave' });
    }
  }
  stepBlobs(dt) {
    for (const b of this.blobs) {
      b.t += dt / b.time;
      const k = Math.min(1, b.t);
      b.x = mix(b.from.x, b.to.x, k); b.z = mix(b.from.z, b.to.z, k);
      b.y = mix(b.from.y, b.to.y, k) + b.lift * 4 * k * (1 - k);
      if (k < 1) continue;
      if (b.to.y > this.lava) this.api.explosion(b.to, 3.8, null, { damage: b.damage * this.power, burn: true, how: 'blob' }); else this.api.splash(b.to);
    }
    this.blobs = this.blobs.filter((b) => b.t < 1);
  }

  // ---------- For players on other computers ----------
  /** Everything needed to draw it and be hit by it. Waves and blobs are sent when they are thrown. */
  pack() {
    const { state, clock, up, x, z, yaw, mouth, hatch, enraged, health, maxHealth, arm: a, beam: b } = this, at = (p) => [p.x, p.y, p.z];
    return {
      state, clock, up, x, z, yaw, mouth, hatch, enraged, health, maxHealth, hot: this.flash > 0, fists: this.fists.map(at),
      arm: a && { side: this.fists.indexOf(a.fist), y: a.y, length: a.length, angle: a.angle, live: a.live, elbow: a.elbow ? at(a.elbow) : null },
      beam: b && { live: b.live, length: b.length, from: at(b.from), dir: at(b.dir) },
    };
  }
  unpack(s) {
    const at = ([x, y, z]) => ({ x, y, z });
    const { fists, arm, beam, hot, ...rest } = s;
    if (s.state === 'dying' && this.alive) { this.alive = false; this.waves = []; this.blobs = []; }
    Object.assign(this, rest, {
      flash: hot ? 0.1 : 0,
      arm: arm && { ...arm, fist: this.fists[arm.side], elbow: arm.elbow && at(arm.elbow) },
      beam: beam && { ...beam, from: at(beam.from), dir: at(beam.dir) },
    });
    this.fists.forEach((f, i) => Object.assign(f, at(fists[i])));
  }
  nameOf() { return ''; }
  part() { return this; }

  // ---------- Being shot ----------
  hit(o, d, far) {
    if (!this.exposed) return null;
    let best = null;
    const test = (c, r, crit) => { const t = raySphere(o, d, c, r); if (t !== null && t < (best?.t ?? far)) best = { t, target: this, crit, blocked: false }; };
    test(this.place(BODY.head), BODY.head.r * SCALE, true);
    for (const b of BODY.balls) test(this.place(b), b.r * SCALE, false);
    for (const f of this.fists) test(f, 2.8 * SCALE, false);
    return best;
  }
  /** Returns true when this finished it off. */
  damage(amount) {
    if (!this.alive) return false;
    this.health = Math.max(0, this.health - amount);
    this.flash = 0.1;
    if (this.health > 0) return false;
    this.alive = false; this.waves = []; this.blobs = []; this.arm = null; this.fist = null; this.beam = null; this.hatch = 0;
    this.enter('dying');
    return true;
  }
  /** Touching its body hurts a lot and launches you well away, so ramming it is never worth it. */
  bump(dt, player) {
    this.touchWait = Math.max(0, (this.touchWait ?? 0) - dt);
    if (!this.alive || this.up < 0.3) return;
    const touched = [BODY.head, ...BODY.balls].some((b) => {
      const c = this.place(b);
      return Math.hypot(player.x - c.x, player.y + 0.9 - c.y, player.z - c.z) < b.r * SCALE + 0.8;
    });
    if (!touched) return;
    let dx = player.x - this.x, dz = player.z - this.z, len = Math.hypot(dx, dz);
    if (len < 1) { dx = Math.sin(this.yaw); dz = Math.cos(this.yaw); len = 1; } // dead centre: off the front
    // Replaces the player's speed, so arriving fast doesn't carry you through.
    Object.assign(player, { vx: (dx / len) * TOUCH.out, vy: TOUCH.up, vz: (dz / len) * TOUCH.out, grounded: false, sliding: false, support: null, jumped: true });
    if (this.touchWait > 0) return;
    this.touchWait = 0.7;
    this.api.hurt(TOUCH.damage * this.power, this, { how: 'touch' });
    this.api.sound('bash');
    this.api.shake(0.6);
  }
}
