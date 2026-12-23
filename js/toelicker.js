// The Toelicker: a heap of wet fur the size of a church that wants one thing. No graphics in here; see toelickermodel.js for its looks.
// It sits in the middle of the bath and everything around it is in reach. It smashes its tongue down on
// the toes until the whole bath shakes. Punch the tongue as it lands and it bites it.
import { raySphere, raycast } from './world.js';
import { TAU, apart, clamp, ease, flat, gap, mix, unit } from './boss.js';
import { Ordeal } from './ordeal.js';
import { eatSlab, slabAt, stepSlabs } from './acidwell.js';
import { FLOOD, GRAB } from './footbath.js';
import { markFor } from './entrances.js';

const HEALTH = 9500;
const SIT = -4.5;             // how deep it sits in the bath
export const MOUTH = { x: 0, y: 4.6, z: 6.2 };
export const EYES = [{ x: 2.1, y: 10.3, z: 4.4, r: 1.9 }, { x: -2.1, y: 10.3, z: 4.4, r: 1.9 }];
const BODY = [{ y: 4, z: 0, r: 7 }, { y: 8, z: 0.6, r: 5 }];
export const LICK = { aim: 0.62, lash: 0.17, stuck: 0.26, r: 3.5, parry: 0.12 };
export const SWEEP = { warn: 1, time: 6.4, speed: 2, reach: 44, low: 0.6, high: 1.6, fork: 2 }; // jump the low one, slide under the high one
export const BREATH = { warn: 2, fire: 0.45 };
export const LIE = { roll: 1.3, up: 3.4 };  // when it falls over, it falls on its side
const BATH = { rise: 1.6, stay: 3.6, fall: 1.4 };
const MOST_GONE = 4;          // toes it can have in its stomach at once

export class Toelicker extends Ordeal {
  constructor(level, map, nav, api, player) {
    super(level, map, nav, api, HEALTH);
    this.x = 0; this.y = -26; this.z = 0; const from = map?.spawns?.length ? markFor(map, this) : player; this.yaw = Math.atan2(from.x, from.z);
    this.mouth = 0; this.squash = 0; this.out = 0; this.tip = { x: 0, y: SIT, z: 0 }; this.full = 0; this.lids = 0; this.dark = 0; this.fall = 0;
    this.flood = null; this.sweeps = []; this.puddles = []; this.sent = 0; this.wait = 2; this.blown = false;
    this.enter('intro');
  }
  get turning() { return ['hungry', 'starving']; }
  place(p) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return { x: this.x + p.x * c + p.z * s, y: this.y + p.y, z: this.z + p.z * c - p.x * s }; }
  centre() { return this.place({ x: 0, y: 10.4, z: 2.4 }); }
  lips() { return this.place(MOUTH); }
  /** How high the bath stands right now. */
  get water() { return this.flood ? mix(this.map.lavaLevel, FLOOD, this.flood.k) : this.map.lavaLevel; }
  think(dt, player, footing) {
    super.think(dt, player, footing);
    const f = this.flood;
    if (f) {
      f.t += dt;
      f.k = f.t < BATH.rise ? ease(f.t / BATH.rise) : f.t < BATH.rise + BATH.stay ? 1 : 1 - ease(clamp((f.t - BATH.rise - BATH.stay) / BATH.fall, 0, 1));
      if (f.t > BATH.rise + BATH.stay + BATH.fall || !this.alive) this.flood = null;
    }
    if (!this.alive) return;
    if (!['lick', 'gulp', 'dazed', 'intro'].includes(this.state)) this.pull(dt);
    if (this.state !== 'sweep') this.sweeps = [];
    if (this.stage && !['intro', 'dazed', 'breath', 'hungry', 'starving'].includes(this.state)) this.dribble(dt, player, footing);
  }
  wipe() { super.wipe(); this.sweeps = []; }
  turn(player, dt, rate) { this.yaw += clamp(gap(this.yaw, Math.atan2(player.x - this.x, player.z - this.z)), -rate * dt, rate * dt); }
  /** The tongue goes back in. */
  pull(dt) { const l = this.lips(); this.out = Math.max(0, this.out - dt * 5); for (const n of ['x', 'y', 'z']) this.tip[n] = this.near(this.tip[n], l[n], 14, dt); }
  settle(dt) { this.y = this.near(this.y, SIT + Math.sin(this.time * 1.8) * 0.3, 6, dt); this.squash = this.near(this.squash, 0, 6, dt); }
  /** It can't help itself. */
  dribble(dt, player, footing) {
    this.wait -= dt * this.tempo;
    if (this.wait > 0) return;
    this.wait = this.enraged ? 1.3 : 2.1;
    this.lob(this.lips(), footing.x + player.vx * 0.7, footing.z + player.vz * 0.7, footing, 1.3, 9, 15, 3.4); this.api.sound('lob', this);
  }

  // ---------- Coming and going ----------
  /** Bubbles. Two eyes. Then the rest of it, and a very long tongue. */
  intro(dt, player) {
    const c = this.clock;
    this.y = c < 3.2 ? mix(-26, -15.4, ease(clamp((c - 0.6) / 1.6, 0, 1))) : mix(-15.4, SIT, ease(clamp((c - 3.2) / 0.8, 0, 1)));
    this.lids = c < 2 ? 0 : 1;
    if (this.at(0, 0.3)) this.api.sound('gurgle');
    if (this.at(1, 2)) this.api.sound('boing', this);
    if (this.at(2, 3.2)) { this.api.sound('breach'); this.api.geyser({ x: 0, y: -6, z: 6 }); this.api.shake(0.8); }
    if (this.at(3, 4.9)) this.api.sound('gulp', this);
    if (this.at(4, 5.7)) this.api.sound('roar');
    this.mouth = clamp((c - 4.3) / 0.4, 0, 1) * (c > 6.5 ? 0.4 : 1);
    if (c > 4.8 && c < 6.4) { // it licks its own eye
      const k = clamp((c - 4.8) / 0.6, 0, 1), side = Math.sin(clamp((c - 5.4) / 0.9, 0, 1) * Math.PI), to = this.place({ x: 2.4 * side, y: mix(4, 10.4, side), z: 9 + side * -1.5 });
      this.out = k; for (const n of ['x', 'y', 'z']) this.tip[n] = this.near(this.tip[n], to[n], 12, dt);
    } else this.pull(dt);
    if (c > 5.7) this.api.shake(0.4);
    if (c > 7) this.enter('sniff');
  }
  /** Between two moves it works out where you put your feet. */
  sniff(dt, player, footing) {
    this.lids = 1; this.settle(dt); this.turn(player, dt, 4); this.mouth = this.near(this.mouth, this.full ? 0 : 0.25, 6, dt);
    if (this.clock < this.breather(0.65)) return;
    if (this.turns(this.stage ? 'starving' : 'hungry')) return;
    if (this.full) { this.enter('spit'); return; }
    const toe = slabAt(this.map, footing), gone = this.map.slabs.filter((s) => s.gone).length;
    this.choose(['lick', 'lick', 'nails', 'nails', 'sweep', ...(toe && gone < MOST_GONE ? ['gulp', 'gulp'] : []), ...(this.flood ? [] : ['flop', 'breath'])]);
  }
  hungry(dt, player) {
    if (this.at(0, 0)) { this.wipe(); this.api.sound('roar'); this.api.announce('STILL HUNGRY'); }
    this.settle(dt); this.turn(player, dt, 4); this.api.shake(0.4); this.mouth = Math.sin(clamp(this.clock / 1.6, 0, 1) * Math.PI); this.squash = Math.sin(this.clock * 14) * 0.08;
    if (this.clock > 1.6) { this.quick = 1.12; this.lastMove = 'flop'; this.enter('flop'); }
  }
  starving(dt, player) {
    if (this.at(0, 0)) { this.wipe(); this.api.sound('screech'); this.api.announce('NO MORE SOCKS'); }
    this.settle(dt); this.turn(player, dt, 4); this.api.shake(0.6); this.mouth = 1; this.squash = Math.sin(this.clock * 22) * 0.12;
    if (this.clock > 1.8) { this.quick = 1.22; this.lastMove = 'sweep'; this.enter('sweep'); }
  }
  /** You punched its tongue, and it had its mouth open. */
  dazed(dt) {
    if (this.at(0, 0)) { this.api.announce('BIT ITS TONGUE'); this.wipe(); this.api.sound('chomp', this); }
    this.settle(dt); this.mouth = 0.12; this.lids = 0.5; this.squash = Math.sin(this.clock * 18) * 0.1;
    const l = this.place({ x: Math.sin(this.clock * 9) * 2, y: 1, z: 11 }); this.out = 1; for (const n of ['x', 'y', 'z']) this.tip[n] = this.near(this.tip[n], l[n], 8, dt);
    if (!this.dazedFor()) this.enter('sniff');
  }

  // ---------- Attacks ----------
  get every() { return LICK.aim + LICK.lash + LICK.stuck; }
  /** Up goes the tongue, and down it comes on your feet. Every smash sends a shockwave through all twelve toes. */
  lick(dt, player, footing) {
    if (this.at(0, 0)) { this.sent = 0; this.to = null; this.api.sound('gulp', this); }
    this.settle(dt); this.turn(player, dt, 6); this.mouth = this.near(this.mouth, 1, 12, dt);
    const t = this.clock - this.sent * this.every, most = 3 + this.stage + Math.min(2, this.level - 1), lips = this.lips();
    if (t < LICK.aim) {
      const back = this.place({ x: 0, y: 19, z: 8 }); this.out = 1;
      for (const n of ['x', 'y', 'z']) this.tip[n] = this.near(this.tip[n], back[n], 11, dt);
      if (!this.to || t < LICK.aim * 0.35) { const lead = this.sent % 2 ? 0.55 : 0.2; this.to = { x: footing.x + player.vx * lead, y: footing.y, z: footing.z + player.vz * lead }; }
      if (this.at(1 + this.sent * 3, this.sent * this.every + LICK.aim * 0.35)) this.api.warn(this.to, LICK.r, (LICK.aim * 0.65 + LICK.lash) / this.tempo);
    } else if (t < LICK.aim + LICK.lash) {
      if (this.at(2 + this.sent * 3, this.sent * this.every + LICK.aim)) { this.from = { ...this.tip }; this.api.sound('slice', this); }
      const k = (t - LICK.aim) / LICK.lash; for (const n of ['x', 'y', 'z']) this.tip[n] = mix((this.from ?? lips)[n], this.to[n], n === 'y' ? k * k : Math.sqrt(k));
    } else {
      Object.assign(this.tip, this.to);
      if (this.at(3 + this.sent * 3, this.sent * this.every + LICK.aim + LICK.lash)) {
        this.api.sound('slap', this.tip); this.api.shake(0.4); this.api.explosion(this.to, LICK.r, null, { damage: 29 * this.power, quiet: true, how: 'tongue' });
        this.api.sound('slam', this.tip); this.ripple(this.to, 17, 13, 60, 2, 1);
        if (this.enraged || this.level > 3) this.ripple(this.to, 11, 13, 45, 1, 1);
      }
      if (t > this.every) { this.to = null; if (++this.sent >= most) this.enter('sniff'); }
    }
  }
  get blow() {
    const t = this.clock - this.sent * this.every;
    if (this.state !== 'lick' || t < LICK.aim - LICK.parry || t > LICK.aim + LICK.lash + 0.05) return null;
    return { ...(this.to ?? this.tip), reach: 6 };
  }
  /** All the way round, twice. Low the first time. */
  sweep(dt, player, footing) {
    this.settle(dt); this.mouth = this.near(this.mouth, 1, 8, dt);
    if (this.at(0, 0)) {
      this.api.sound('alarm'); this.api.announce('LICKETY SPLIT'); this.way = Math.random() < 0.5 ? 1 : -1;
      const n = this.stage ? 2 : 1, a = Math.atan2(player.x, player.z) + Math.PI; // later on it is forked, one half low and one half high
      this.sweeps = Array.from({ length: n }, (_, i) => ({ angle: a + (i - (n - 1) / 2) * SWEEP.fork, high: i % 2, live: 0, y: footing.y }));
    }
    if (this.at(1, SWEEP.warn)) { this.api.sound('beam'); for (const s of this.sweeps) s.live = 1; }
    const speed = clamp((this.clock - SWEEP.warn) * 2, 0, 1) * SWEEP.speed * this.way;
    if (this.at(2, SWEEP.warn + SWEEP.time * 0.5)) { this.api.sound('glint', this); if (this.enraged || this.mad(3)) this.way *= -1; for (const s of this.sweeps) s.high = 1 - s.high; }
    for (const s of this.sweeps) { s.angle += speed * dt; s.y = this.near(s.y, footing.y, 5, dt); }
    if (this.sweeps[0]) this.yaw = this.sweeps[0].angle + ((this.sweeps.length - 1) / 2) * SWEEP.fork;
    if (this.clock > SWEEP.warn + SWEEP.time) { this.sweeps = []; this.enter('sniff'); }
  }
  /** It takes the whole toe. You had better not be on it. */
  gulp(dt, player, footing) {
    this.settle(dt); this.mouth = 1;
    if (this.at(0, 0)) {
      this.toe = slabAt(this.map, footing);
      if (!this.toe) { this.enter('lick'); return; }
      const { x, y, z } = this.toe; this.to = { x, y, z };
      this.api.announce('THAT LOOKS TASTY'); this.api.sound('gulp', this); this.api.warn(this.to, 5.5, 1.35 / this.tempo);
    }
    this.turn(this.to, dt, 7);
    const l = this.lips(), k = clamp((this.clock - 0.2) / 0.25, 0, 1), back = clamp((this.clock - 1.35) / 0.4, 0, 1);
    this.out = 1; for (const n of ['x', 'y', 'z']) this.tip[n] = mix(mix(l[n], this.to[n], k), l[n], back);
    if (this.at(1, 0.45)) { this.api.sound('slap', this.to); this.api.shake(0.5); }
    if (k === 1 && !back) this.api.shake(0.25);
    if (this.at(2, 1.35)) { this.api.crumble(this.toe); eatSlab(this.toe); this.api.explosion(this.to, 5.5, null, { damage: 24 * this.power, quiet: true, how: 'swallow' }); this.full = 1; }
    if (this.at(3, 1.75)) this.api.sound('chomp', this);
    if (this.clock > 2) { this.toe = null; this.enter('sniff'); }
  }
  /** Too much nail. */
  spit(dt, player, footing) {
    this.settle(dt); this.turn(player, dt, 6);
    if (this.at(0, 0)) this.api.sound('gag', this);
    this.squash = Math.sin(clamp(this.clock / 0.6, 0, 1) * Math.PI) * 0.18; this.mouth = this.clock < 0.5 ? 0 : 1;
    if (this.at(1, 0.55)) {
      this.full = 0; this.api.sound('launch', this);
      for (let i = 0; i <= this.stage; i++) this.lob(this.lips(), footing.x + player.vx * i * 0.7, footing.z + player.vz * i * 0.7, footing, 1 / this.tempo, 6, 30, 5);
      this.clip(player, 9, 1);
    }
    if (this.clock > 0.95) this.enter('sniff');
  }
  /** Toenail clippings. Sorry. */
  nails(dt, player) {
    this.settle(dt); this.turn(player, dt, 6); this.mouth = 1;
    if (this.at(0, 0)) { this.sent = 0; this.api.sound('gag', this); }
    const most = 3 + this.stage;
    if (this.sent < most && this.clock > 0.6 + this.sent * 0.42) { this.clip(player, this.sent % 2 ? 6 : 7, 0.55, this.sent % 2 ? 0.5 : 0); this.sent++; }
    if (this.clock > 0.6 + most * 0.42 + 0.3) this.enter('sniff');
  }
  /** Shots side by side. */
  clip(player, count, wide, lead = 0) {
    const from = this.lips(), x = player.x + player.vx * lead, z = player.z + player.vz * lead, a = Math.atan2(x - from.x, z - from.z), d = Math.hypot(x - from.x, z - from.z), dy = player.y + 0.9 - from.y;
    for (let i = 0; i < count; i++) { const b = a + (i / (count - 1) - 0.5) * wide; this.shoot(from, unit(Math.sin(b) * d, dy, Math.cos(b) * d), 26, 11); }
    this.api.sound('spit', from);
  }
  /** Into the bath from a great height. Find a tall toe. */
  flop(dt, player) {
    const wind = 0.6, air = 1.2, c = this.clock;
    if (this.at(0, 0)) { this.api.sound('boing', this); this.api.announce('BATH TIME'); }
    this.turn(player, dt, 3); this.mouth = this.near(this.mouth, 0.7, 6, dt);
    if (c < wind) { this.squash = -0.22 * ease(c / wind); this.y = SIT; return; }
    const k = clamp((c - wind) / air, 0, 1);
    this.squash = k < 1 ? 0.16 : this.near(this.squash, 0, 5, dt); this.y = SIT + 22 * 4 * k * (1 - k);
    if (this.at(1, wind + air)) {
      this.api.sound('slam', this); this.api.sound('breach'); this.api.shake(1.4); this.squash = -0.35; this.flood = { t: 0, k: 0 };
      for (let i = 0; i < 6; i++) this.api.geyser({ x: Math.sin(i) * 11, y: -6, z: Math.cos(i) * 11 });
    }
    if (c > wind + air + 0.6) this.enter('sniff');
  }
  /** It breathes in. Then it breathes out. Be behind something. */
  breath(dt, player) {
    this.settle(dt); this.turn(player, dt, 4);
    if (this.at(0, 0)) { this.api.sound('inhale'); this.api.announce('IT DID NOT BRUSH. HIDE!'); this.blown = false; }
    this.squash = this.clock < BREATH.warn ? 0.2 * ease(this.clock / BREATH.warn) : this.near(this.squash, -0.1, 12, dt); this.mouth = this.clock < BREATH.warn ? 0.3 : 1;
    if (this.at(1, BREATH.warn)) { this.api.sound('dragon', this); this.api.sound('roar'); this.api.shake(0.9); }
    if (this.clock > BREATH.warn + BREATH.fire + 0.3) {
      if (this.enraged && !this.again) { this.again = true; this.enter('breath'); } else { this.again = false; this.enter('sniff'); }
    }
  }
  /** It thrashes, its eyes go out, and it falls over with its mouth open and its tongue out. That was easy. */
  dying(dt, player) {
    const c = this.clock, down = ease(clamp((c - 2) / 0.6, 0, 1));
    this.flood = null; this.full = 0;
    if (c < 1.7) {
      this.api.shake(0.5); this.mouth = 0.5 + 0.5 * Math.sin(c * 17); this.squash = Math.sin(c * 15) * 0.16;
      if (Math.floor(c * 6) > this.did) { this.did++; this.api.explosion(this.place({ x: (Math.random() - 0.5) * 11, y: 2 + Math.random() * 9, z: 5 }), 4, null, { damage: 0 }); }
    } else { this.mouth = this.near(this.mouth, 1, 5, dt); this.squash = this.near(this.squash, 0, 8, dt); if (this.did < 90) { this.did = 90; this.api.sound('whiteout'); } }
    this.dark = c > 1.7 ? 1 : 0; this.fall = down; this.lids = 1; this.turn(player, dt, c < 2 ? 4 : 0);
    if (this.at(90, 2.55)) { this.api.sound('slam', this); this.api.shake(1.2); for (let i = 0; i < 5; i++) this.api.geyser({ x: Math.sin(i * 1.3) * 11, y: -6, z: Math.cos(i * 1.3) * 11 }); }
    if (this.at(91, 3)) this.api.beaten?.();
    const wild = c < 1.7, to = wild ? { x: Math.sin(c * 8) * 7, y: 6 + Math.sin(c * 11) * 5, z: 13 } : { x: -8, y: mix(4, 0.6, down), z: 15.5 }, p = this.place(to);
    this.out = 1; for (const n of ['x', 'y', 'z']) this.tip[n] = this.near(this.tip[n], p[n], wild ? 9 : 5, dt);
    this.y = this.near(this.y, SIT, 5, dt);
    if (c > 5.4) this.enter('grab');
  }
  /** It isn't over. A hand comes out of its mouth, takes hold of everyone, and goes back in. GRAB times it; entrances.js films it. */
  grab(dt) {
    this.dark = 1; this.fall = 1; this.mouth = 1; this.out = 1; this.y = SIT;
    if (this.at(0, 0.2)) this.api.sound('heartbeat');
    if (this.at(1, GRAB.show)) this.api.sound('gurgle', this);
    if (this.at(2, GRAB.reach)) this.api.sound('swoosh');
    if (this.at(3, GRAB.hold)) { this.api.sound('slap'); this.api.shake(0.9); }
    if (this.at(4, GRAB.pull)) this.api.sound('screech');
    if (this.at(5, GRAB.end - 0.35)) this.api.sound('chomp');
    if (this.clock > GRAB.pull) this.api.shake(0.4);
    if (this.clock > GRAB.end) { this.enter('gone'); this.api.bossDone(); }
  }
  /** Where the hand that is after this spot is now, and how far its fingers are closed. */
  handFor(at) {
    const c = this.clock, k = (a, b) => ease(clamp((c - a) / (b - a), 0, 1)), l = this.maw(), near = { x: mix(l.x, at.x, 0.42), y: Math.max(l.y, at.y) + 2.5, z: mix(l.z, at.z, 0.42) };
    const out = k(GRAB.show, GRAB.show + 1.1), go = k(GRAB.reach, GRAB.hold), back = k(GRAB.pull, GRAB.end) ** 1.4, p = {};
    for (const n of ['x', 'y', 'z']) p[n] = mix(mix(mix(l[n], near[n], out), at[n] + (n === 'y' ? 0.9 : 0), go), l[n], back);
    p.y += Math.sin(go * Math.PI) * 2.5 + Math.sin(back * Math.PI) * 1.5;
    return { ...p, closed: k(GRAB.hold - 0.08, GRAB.hold + 0.12), back };
  }
  /** The back of its mouth, also while it lies on its side. */
  maw() { const r = this.fall * LIE.roll; return this.place({ x: -MOUTH.y * Math.sin(r), y: MOUTH.y * Math.cos(r) + this.fall * LIE.up, z: MOUTH.z - 1.5 }); }

  // ---------- What hits this player ----------
  carry(dt, player) { super.carry(dt, player); stepSlabs(this.map, dt, player); }
  /** Does it see your chest from its mouth? */
  sees(player) { const l = this.lips(), x = player.x - l.x, y = player.y + 0.9 - l.y, z = player.z - l.z, d = Math.hypot(x, y, z); return !raycast(this.map.solids, l, unit(x, y, z), d); }
  harm(dt, player, footing) {
    super.harm(dt, player, footing);
    this.touchWait -= dt; this.bathWait = (this.bathWait ?? 0) - dt; this.sweepWait = (this.sweepWait ?? 0) - dt;
    if (!this.alive) return;
    if (this.flood && this.bathWait <= 0 && this.flood.k > 0.02 && player.y < this.water - 0.3) { this.bathWait = 0.45; this.api.hurt(10 * this.power, this, { how: 'flood' }); }
    if (this.state !== 'breath' || this.clock < BREATH.warn) this.blown = false;
    else if (!this.blown && this.clock < BREATH.warn + BREATH.fire) { if (this.sees(player)) { this.blown = true; this.api.hurt(40 * this.power, this, { shove: 12, how: 'breath' }); } }
    if (this.sweepWait <= 0) for (const s of this.sweeps) {
      if (s.live < 0.5) continue;
      const d = Math.hypot(player.x, player.z), off = Math.abs(gap(Math.atan2(player.x, player.z), s.angle)) * d, y = s.y + (s.high > 0.5 ? SWEEP.high : SWEEP.low);
      if (d > SWEEP.reach || off > 1.4 || player.y > y + 0.25 || player.y + player.height < y - 0.25) continue;
      this.sweepWait = 0.8; this.api.hurt(27 * this.power, this, { shove: 14, how: 'sweep' }); break;
    }
  }
  bump(dt, player) {
    if (!this.alive) return;
    if (BODY.some((o) => { const c = this.place({ x: 0, y: o.y, z: o.z }); return Math.hypot(player.x - c.x, player.y + 0.9 - c.y, player.z - c.z) < o.r + 0.5; })) this.thrown(player, this, this.state === 'intro' ? 0 : 30, 24, 14);
  }

  // ---------- Being shot ----------
  hit(o, d, far) {
    if (!this.alive || this.state === 'intro') return null;
    let best = null;
    const test = (c, r, crit) => { const t = raySphere(o, d, c, r); if (t !== null && t < (best?.t ?? far)) best = { t, target: this, crit, blocked: false }; };
    for (const e of EYES) test(this.place(e), e.r, true);
    for (const b of BODY) test(this.place({ x: 0, y: b.y, z: b.z }), b.r, false);
    if (this.out > 0.6 && apart({ ...this.tip, height: 0.8 }, this.lips()) > 4) test({ x: this.tip.x, y: this.tip.y + 1, z: this.tip.z }, 1.5, true);
    return best;
  }
  // ---------- For players on other computers ----------
  pack() {
    const { state, clock, stage, sent, x, y, z, yaw, mouth, squash, out, full, lids, dark, fall, tip, enraged, health, maxHealth, flood: f } = this;
    return { state, clock, stage, sent, x, y, z, yaw, mouth, squash, out, full, lids, dark, fall, enraged, health, maxHealth, hot: this.flash > 0, tip: { ...tip }, goal: this.to ? { ...this.to } : null, flood: f && { t: f.t, k: f.k }, sweeps: this.sweeps.map((s) => ({ ...s })) };
  }
  unpack({ hot, stage, sent, goal, ...rest }) {
    if (['dying', 'grab'].includes(rest.state) && this.alive) { this.alive = false; this.wipe(); }
    Object.assign(this, rest, { stage: Math.floor(stage), sent: Math.floor(sent), to: goal, flash: hot ? 0.1 : 0 });
  }
  nameOf() { return ''; }
  part() { return this; }
  /** For its picture in the Index. */
  pose() { Object.assign(this, { x: 0, y: 0, z: 0, yaw: 0.3, mouth: 0.75, lids: 1, out: 1, state: 'sniff', clock: 0.2 }); this.tip = this.place({ x: 3.5, y: 0.8, z: 14 }); }
}
