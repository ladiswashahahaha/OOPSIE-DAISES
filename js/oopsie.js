// The Oopsie: how the secret boss fights. No graphics in here; see oopsiemodel.js for its looks and
// nightmare.js for the world around the fight. It is your size and flies, so it is a duel.
// Every attack: a wind-up you can see and hear, then the hit. Its blade can be parried like a shot.
// It reaches the rest of the game through `api`:
//   hurt, sound, shake, announce, warn(at, radius, seconds), explosion, burst(at, count, speed, size),
//   fire(look, from, dir, damage), clash(boss), say(moment, now), clearShots(), bossDone, folded()
// With friends only the host's thinks. On the others' computers it is a copy that unpack() keeps up to date.
import { raycast, raySphere } from './world.js';

const TAU = Math.PI * 2;
export const TALL = 2.25;           // metres, a little more than you
const HEALTH = 6200, GROWS = 0.08;  // and this much more for every wave you had survived
const HALF = 0.5;                   // the share of its health at which it snaps
const LAST = 0.2;                   // and the share at which it stops resting altogether
const DAMAGE = { cut: 28, dive: 30, petal: 11, thorn: 18, pellet: 6, batted: 10 };
export const CUT = { wind: 0.5, locks: 0.25, lunge: 0.15, rest: 0.3, late: 0.28, reach: 1.6, pace: 50, lead: 0.3, follow: 20 }; // seconds; metres; metres per second; seconds it aims ahead of you; metres per second it can keep up with
export const DIVE = { wind: 0.8, sign: 0.52, fall: 0.2, stuck: 0.7, radius: 5, up: 13 };
export const SPIRAL = { wind: 0.7, time: 2.8, every: 0.09, rate: 1.35, life: 3 };
export const THORNS = { count: 8, wind: 0.75, every: 0.18 };
export const GUARD = { wind: 0.3, time: 1.9, every: 0.11, most: 14 };
const FLOWER = { wind: 0.6, volleys: 4, every: 0.45, petals: 5, count: 25, spread: 0.3 };
const MIMIC = { wind: 0.5, shots: 4, every: 0.45, pellets: 11, spread: 0.15 };
const GHOSTS = 7, LINGER = 0.07, SPARED = 0.7; // for copies: ghosts passed on, seconds a cut goes on counting, and seconds your parry holds before the host agrees
const RING = 2.5;                   // metres from where it lands that its ring of petals starts, or all of them would hit whoever is under it
// Your parry against it. Each punch adds 1 to how well it knows your rhythm, and that wears off at `calms` per second. A punch
// thrown while it is over `wise` fools nobody: no heal, its blade goes on, and what you send back it bats at you, `most` times.
// Any other punch is a real parry: a shot does `share` of what it does to others, and all of them together `cap` at most.
export const RALLY = { wise: 1, calms: 0.75, share: 0.5, cap: 160, most: 4 };
const REEL = 1.5;                   // seconds it is wide open after you parry its blade

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mix = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return { x: x / l, y: y / l, z: z / l }; };
const chest = (p) => ({ x: p.x, y: p.y + Math.min(0.9, p.height * 0.6), z: p.z });
/** Two directions square to d, to spread a pattern over. */
function across(d) {
  const l = Math.hypot(d.x, d.z);
  const side = l < 1e-3 ? { x: 1, y: 0, z: 0 } : { x: d.z / l, y: 0, z: -d.x / l };
  return { side, up: { x: d.y * side.z - d.z * side.y, y: d.z * side.x - d.x * side.z, z: d.x * side.y - d.y * side.x } };
}
const spread = (d, { side, up }, a, b) => unit(d.x + side.x * a + up.x * b, d.y + side.y * a + up.y * b, d.z + side.z * a + up.z * b);

export class Oopsie {
  /** level: the wave you had survived. at: where it wakes up. */
  constructor(level, map, nav, api, player, at = { x: 0, y: 0, z: 0 }) {
    Object.assign(this, { level, map, nav, api, x: at.x, y: at.y, z: at.z, vx: 0, vy: 0, vz: 0 });
    this.maxHealth = this.health = HEALTH * (1 + (level - 1) * GROWS);
    this.power = 1 + (level - 1) * 0.03;
    this.tempoBase = Math.min(1.3, 1 + (level - 1) * 0.012);
    this.small = true;               // a parried shot helps you aim at it
    this.enraged = false; this.alive = true; this.flash = 0; this.glitch = 0;
    this.yaw = Math.atan2(player.x - this.x, player.z - this.z);
    this.around = this.yaw + Math.PI; this.way = 1; this.time = 0;
    this.trail = [];                 // places it just left, for the ghosts: { x, y, z, yaw, age }
    this.loose = 0;                  // thorns that have left the ring on its back
    this.crowd = [];                 // with friends: everyone still standing, so that one attack can go for all of you
    this.dives = 0; this.cornered = false;
    this.lastMove = ''; this.moves = 0; this.wait = 0.8;
    this.swing = this.felt = 0;      // the number of its last cut, and of the last one you felt
    this.blinks = 0; this.linger = 0; this.spared = 0;
    this.rhythm = 0; this.punch = null; // your own punches: see RALLY
    this.enter('intro');
  }
  get tempo() { return this.tempoBase * (this.cornered ? 1.35 : this.enraged ? 1.25 : 1); }
  get open() { return this.alive && !['intro', 'snap', 'mercy'].includes(this.state); }
  centre() { return { x: this.x, y: this.y + TALL * 0.55, z: this.z }; }
  hand() { return { x: this.x + Math.sin(this.yaw) * 0.7, y: this.y + 1.5, z: this.z + Math.cos(this.yaw) * 0.7 }; }

  enter(state) { this.state = state; this.clock = 0; this.did = 0; this.live = this.slashing = false; }
  /** True once, when the clock passes a moment. Moments must be asked for in order. */
  at(n, moment) { if (this.did > n || this.clock < moment) return false; this.did = n + 1; return true; }
  turn(to, dt, rate) {
    const want = Math.atan2(to.x - this.x, to.z - this.z), gap = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
    this.yaw += clamp(gap, -rate * dt, rate * dt);
  }

  /** Who the nth part of an attack is for: the one it is after first, then the others in turn. */
  mark(n, player) { const i = this.crowd.indexOf(player); return i < 0 ? player : this.crowd[(i + n) % this.crowd.length]; }

  /** All of it, for one player. */
  step(dt, player, footing) { this.think(dt, player, footing); this.harm(dt, player); }
  /** player: the one it is after. */
  think(dt, player, footing) {
    this.time += dt;
    this.clock += dt * (['intro', 'snap', 'dying', 'mercy'].includes(this.state) ? 1 : this.tempo);
    this.flash = Math.max(0, this.flash - dt); this.glitch = Math.max(0, this.glitch - dt * 1.6);
    for (const t of this.trail) t.age += dt;
    if (this.trail[0]?.age > 0.45) this.trail.shift();
    this[this.state](dt, player, footing);
  }

  // ---------- Moving ----------
  /** Flies towards a place and slides along anything solid. */
  glide(goal, pace, dt, grip = 4) {
    const dx = goal.x - this.x, dy = goal.y - this.y, dz = goal.z - this.z, d = Math.hypot(dx, dy, dz) || 1, v = Math.min(pace, d * 3), k = 1 - Math.exp(-grip * dt);
    this.vx += ((dx / d) * v - this.vx) * k; this.vy += ((dy / d) * v - this.vy) * k; this.vz += ((dz / d) * v - this.vz) * k;
    this.move(dt);
  }
  move(dt) {
    for (let i = 0; i < 2; i++) {
      const v = Math.hypot(this.vx, this.vy, this.vz);
      if (v < 0.01) return;
      const wall = raycast(this.map.solids, this.centre(), { x: this.vx / v, y: this.vy / v, z: this.vz / v }, v * dt + 1);
      if (!wall) break;
      const n = wall.normal, into = Math.min(0, this.vx * n.x + this.vy * n.y + this.vz * n.z);
      this.vx -= n.x * into; this.vy -= n.y * into; this.vz -= n.z * into;
      if (i) return;
    }
    this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt;
  }
  /** Is there a clear line from the player to a place, with room for a body at the end? */
  clear(player, to) {
    const from = chest(player), d = Math.hypot(to.x - from.x, to.y + 1.2 - from.y, to.z - from.z);
    return !raycast(this.map.solids, from, unit(to.x - from.x, to.y + 1.2 - from.y, to.z - from.z), d + 0.8);
  }
  /** A free place this far from the player and this high above them. */
  spotNear(player, dist, height, angle = Math.random() * TAU) {
    for (let i = 0; i < 14; i++) {
      const a = angle + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.45, to = { x: player.x + Math.sin(a) * dist, y: player.y + height, z: player.z + Math.cos(a) * dist };
      if (this.clear(player, to)) return to;
    }
    return { x: player.x, y: player.y + Math.max(3, height), z: player.z };
  }
  /** Gone here, back there. Leaves ghosts along the way. */
  blink(to) {
    for (let i = 0; i < 3; i++) this.trail.push({ x: mix(this.x, to.x, i / 3), y: mix(this.y, to.y, i / 3), z: mix(this.z, to.z, i / 3), yaw: this.yaw, age: 0.12 * (2 - i) / 2 });
    this.blinks++;
    this.api.burst(this.centre(), 14, 9, 0.9);
    Object.assign(this, { x: to.x, y: to.y, z: to.z, vx: 0, vy: 0, vz: 0 });
    this.glitch = Math.max(this.glitch, 0.35);
    this.api.sound('blink', this);
  }
  shoot(look, from, dir, share = 1) { this.api.fire(look, from, dir, DAMAGE[look] * this.power * share); }

  // ---------- Coming, waiting, snapping, going ----------
  intro(dt, player) {
    this.turn(player, dt, 2);
    if (this.at(0, 0)) { this.from = this.y; this.api.sound('rumble'); }
    this.y = this.from + 1.6 * ease(clamp((this.clock - 4.6) / 1.4, 0, 1));
    this.up = ease(clamp(this.clock / 2.4, 0, 1)); // from a heap on the ground to its feet
    if (this.at(1, 2.6)) this.api.say('intro', true);
    if (this.at(2, 5.7)) { this.api.sound('shriek', this); this.api.shake(0.8); this.glitch = 1; }
    if (this.clock > 7) this.enter('idle');
  }
  idle(dt, player) {
    this.turn(player, dt, 9);
    this.around += this.way * 0.8 * dt;
    if (Math.random() < dt * 0.5) this.way = -this.way;
    this.glide({ x: player.x + Math.sin(this.around) * 11, y: player.y + 2.6 + Math.sin(this.time * 1.7), z: player.z + Math.cos(this.around) * 11 }, 15, dt);
    if (!this.enraged && this.health <= this.maxHealth * HALF) { this.enter('snap'); return; }
    if (this.enraged && !this.cornered && this.health <= this.maxHealth * LAST) {
      this.cornered = true; this.glitch = 1;
      this.api.sound('shriek', this); this.api.shake(0.6); this.api.announce('IT WILL NOT GO BACK');
    }
    if (this.clock < this.wait) return;
    this.enter(this.choose());
  }
  choose() {
    const all = ['cuts', 'cuts', 'dive', 'flower', 'spiral', 'thorns', 'mimic', ...(this.enraged ? ['guard', 'cuts'] : [])].filter((m) => m !== this.lastMove);
    this.moves++;
    return (this.lastMove = all[Math.floor(Math.random() * all.length)]);
  }
  /** An attack is over. Now and then it goes straight on to the next: often when it has snapped, always near the end. */
  rest() {
    this.loose = 0;
    const chains = this.cornered ? 1 : this.enraged ? 0.6 : 0.25;
    this.wait = Math.random() < chains ? 0 : (this.enraged ? 0.25 : 0.45) + Math.random() * 0.3;
    this.enter('idle');
  }
  snap(dt, player) {
    this.turn(player, dt, 6);
    this.glide({ x: this.x, y: Math.max(this.y, player.y + 4), z: this.z }, 6, dt);
    if (this.at(0, 0)) { this.api.clearShots(); this.api.say('snap', true); this.api.sound('shriek', this); }
    this.glitch = 1; this.api.shake(0.5);
    if (this.at(1, 1.5)) { this.enraged = true; this.api.sound('snap'); this.api.announce('IT REMEMBERS'); this.api.burst(this.centre(), 60, 18, 1.6); }
    if (this.clock > 2.3) this.rest();
  }
  /** Your parry stopped its blade: it hangs there, wide open. */
  reel(dt) {
    this.glide({ x: this.x - Math.sin(this.yaw) * 3, y: this.y - 0.4, z: this.z - Math.cos(this.yaw) * 3 }, 9 * Math.max(0, 1 - this.clock), dt);
    if (this.clock > REEL) this.rest();
  }
  dying(dt) {
    this.glide({ x: this.x, y: this.floor(), z: this.z }, 5, dt);
    if (this.at(0, 0)) { this.api.sound('shriek', this); this.api.shake(1); }
    if (this.at(1, 1.2)) this.api.say('dying', true);
    this.glitch = Math.max(0, 1 - this.clock / 2.5);
    if (this.clock > 3.4 && this.clock < 5) this.api.burst(this.centre(), 2, 5, 1);
    if (this.clock > 5) { this.enter('gone'); this.api.bossDone(); }
  }
  gone() {}
  /** You lost. nightmare.js moves it from here on. */
  mercy() {}
  floor() { const g = this.nav.ground(this.x, this.z, this.y + 0.5); return Number.isFinite(g) ? g : this.y; }

  // ---------- Attacks ----------
  /** Appears beside you and lunges, four times. It aims where you are going, so turn, jump or punch. The last one comes late, on purpose. */
  cuts(dt, prey) {
    const n = this.cut ??= 0, player = this.mark(n, prey), all = this.enraged ? 5 : 4, late = n === all - 1 ? CUT.late : 0, wind = CUT.wind + late, locks = CUT.locks + late;
    if (this.at(0, 0)) {
      const angle = Math.atan2(this.x - player.x, this.z - player.z) + (Math.random() - 0.5) * 2.4;
      this.blink(this.spotNear(player, 4.4, 0.1, angle));
      this.turn(player, 1, 99);
      this.api.sound('glint', this);
    }
    if (this.clock < locks) { // drifts along with you, then commits
      this.turn(player, dt, 12);
      const back = unit(this.x - player.x, 0, this.z - player.z);
      this.glide({ x: player.x + back.x * 4.2 + player.vx / 3, y: player.y + 0.1, z: player.z + back.z * 4.2 + player.vz / 3 }, CUT.follow, dt, 10); // a third of a second ahead, because glide() slows down for its last metres
      const c = chest(player), lead = CUT.lead / Math.max(1, Math.hypot(player.vx, player.vz) / 14); // never further ahead than it can reach
      this.lunge = unit(c.x + player.vx * lead - this.x, c.y - this.y - 1.1, c.z + player.vz * lead - this.z);
    } else if (this.clock < wind) { this.vx = this.vy = this.vz = 0; }
    this.live = this.clock > wind - 0.2 && this.clock < wind + CUT.lunge; // when a punch meets the blade
    if (this.at(1, wind)) {
      this.api.sound('slice', this); this.swing++;
      if (this.enraged) { // the cut goes on without it
        const dir = this.lunge, plane = across(dir), from = this.hand();
        for (let i = -3; i <= 3; i++) this.shoot('petal', from, spread(dir, plane, i * 0.13, i * (n % 2 ? 0.07 : -0.07)), 0.5); // half: up close several hit at once
      }
    }
    this.slashing = this.did >= 2 && this.clock < wind + CUT.lunge;
    if (this.slashing) {
      const v = CUT.pace;
      this.vx = this.lunge.x * v; this.vy = this.lunge.y * v; this.vz = this.lunge.z * v;
      this.trail.push({ x: this.x, y: this.y, z: this.z, yaw: this.yaw, age: 0.15 });
      this.move(dt);
    }
    if (this.clock < wind + CUT.lunge + CUT.rest) return;
    if (++this.cut >= all) { this.cut = 0; this.rest(); } else this.enter('cuts');
  }
  /** Its blade, against your own player. Each cut hits you once. */
  harm(dt, player) {
    this.linger -= dt; this.spared -= dt; this.rhythm = Math.max(0, this.rhythm - RALLY.calms * dt);
    if (!(this.slashing || this.linger > 0) || this.spared > 0 || this.felt === this.swing || far(this.centre(), chest(player)) >= CUT.reach) return;
    this.felt = this.swing;
    this.api.hurt(DAMAGE.cut * this.power, this, { shove: 9, how: 'blade' });
    this.api.sound('sliced');
  }
  /** Goes straight up, marks the ground you stand on and comes down on it. */
  dive(dt, player, footing) {
    if (this.at(0, 0)) { this.blink(this.spotNear(player, 0.5, DIVE.up)); this.api.sound('glint', this); this.api.sound('charge', this); }
    if (this.clock < DIVE.wind) {
      const over = Number.isFinite(this.nav.ground(player.x, player.z, player.y)) ? player : footing, y = this.nav.ground(over.x, over.z, over.y);
      if (this.clock < DIVE.wind - DIVE.sign) this.goal = { x: over.x, y: Number.isFinite(y) ? y : footing.y, z: over.z };
      this.glide({ x: this.goal.x, y: this.goal.y + DIVE.up, z: this.goal.z }, 26, dt, 12);
      if (this.at(1, DIVE.wind - DIVE.sign)) this.api.warn(this.goal, DIVE.radius, (DIVE.sign + DIVE.fall) / this.tempo);
      this.start = { x: this.x, y: this.y, z: this.z };
      return;
    }
    const k = clamp((this.clock - DIVE.wind) / DIVE.fall, 0, 1), last = { x: this.x, y: this.y, z: this.z };
    if (k < 1 || this.did < 3) {
      Object.assign(this, { x: mix(this.start.x, this.goal.x, k), y: mix(this.start.y, this.goal.y, k * k), z: mix(this.start.z, this.goal.z, k), vx: 0, vy: 0, vz: 0 });
      this.trail.push({ ...last, yaw: this.yaw, age: 0.1 });
    }
    if (this.at(2, DIVE.wind + DIVE.fall)) {
      this.api.sound('slam', this); this.api.shake(1);
      this.api.explosion(this.goal, DIVE.radius, null, { damage: DAMAGE.dive * this.power, quiet: true, how: 'dive' });
      const n = this.enraged ? 24 : 18, rings = this.enraged ? 2 : 1;
      for (let r = 0; r < rings; r++) for (let i = 0; i < n; i++) { // low along the floor: jump
        const a = ((i + r / 2) / n) * TAU;
        this.shoot('petal', { x: this.x + Math.sin(a) * RING, y: this.goal.y + 0.55 + r * 2.6, z: this.z + Math.cos(a) * RING }, { x: Math.sin(a), y: 0, z: Math.cos(a) });
      }
    }
    if (this.clock > DIVE.wind + DIVE.fall + DIVE.stuck) {
      if (++this.dives < (this.cornered ? 3 : 2)) this.enter('dive'); else { this.dives = 0; this.rest(); }
    }
  }
  /** Draws a flower out of bullets, over and over. The gaps between its petals are the way through. */
  flower(dt, player) {
    this.hover(player, 13, 4, dt);
    if (this.at(0, 0)) { this.blink(this.spotNear(player, 14, 4)); this.api.sound('charge', this); }
    const n = this.did - 1, volleys = FLOWER.volleys + (this.enraged ? 2 : 0);
    if (n < volleys && this.at(n + 1, FLOWER.wind + n * FLOWER.every)) {
      const from = this.hand(), to = this.mark(n, player), d = unit(to.x - from.x, chest(to).y - from.y, to.z - from.z), plane = across(d);
      for (let i = 0; i < FLOWER.count; i++) {
        const a = (i / FLOWER.count) * TAU, r = FLOWER.spread * (0.3 + 0.7 * Math.abs(Math.cos((a * FLOWER.petals) / 2))), t = a + n * 0.4;
        this.shoot('petal', from, spread(d, plane, Math.cos(t) * r, Math.sin(t) * r));
      }
      this.shoot('petal', from, d);
      this.api.sound('bloom', this);
    }
    if (this.clock > FLOWER.wind + volleys * FLOWER.every + 0.3) this.rest();
  }
  /** Opens its arms and turns, throwing two tilted sheets of bullets. */
  spiral(dt, player) {
    if (this.at(0, 0)) { this.blink(this.spotNear(player, 12, 5)); this.api.sound('whirr', this); this.spin = Math.random() * TAU; this.volley = 0; }
    this.glide({ x: this.x, y: this.y + Math.sin(this.time * 2) * 0.2, z: this.z }, 3, dt);
    if (this.clock < SPIRAL.wind) { this.turn(player, dt, 6); return; }
    this.yaw += dt * 9;
    this.spin += SPIRAL.rate * dt * this.way;
    this.volley -= dt;
    if (this.volley <= 0 && this.clock < SPIRAL.wind + SPIRAL.time) {
      this.volley += SPIRAL.every;
      const from = this.centre(), to = Math.atan2(player.x - from.x, player.z - from.z), rise = clamp((chest(player).y - from.y) / Math.max(3, Math.hypot(player.x - from.x, player.z - from.z)), -1.2, 1.2), arms = 5;
      for (let i = 0; i < arms; i++) for (const sheet of [0, 1]) {
        const a = (sheet && this.enraged ? -this.spin : this.spin) + ((i + sheet / 2) / arms) * TAU, y = rise * Math.cos(a - to) + sheet * 0.2;
        this.shoot('petal', from, unit(Math.sin(a), y, Math.cos(a)));
      }
      this.api.sound('pip', this);
    }
    if (this.clock > SPIRAL.wind + SPIRAL.time + 0.5) this.rest();
  }
  /** The petals on its back open up, point at you and leave one by one, fast. */
  thorns(dt, player) {
    this.hover(player, 15, 5, dt);
    if (this.at(0, 0)) { this.blink(this.spotNear(player, 16, 5)); this.api.sound('lock', this); }
    const count = THORNS.count, n = this.did - 1, every = THORNS.every * (this.enraged ? 0.8 : 1);
    if (n < count && this.at(n + 1, THORNS.wind + n * every)) {
      const from = this.petal(n), to = this.mark(n >> 1, player), c = chest(to), t = Math.min(0.7, far(from, c) / 36) * (n % 2 ? 1 : 0.35); // every other one leads you
      this.shoot('thorn', from, unit(c.x + to.vx * t - from.x, c.y + (to.grounded ? 0 : to.vy * t * 0.4) - from.y, c.z + to.vz * t - from.z));
      this.loose = n + 1;
      this.api.sound('thornshot', this);
    }
    if (this.clock > THORNS.wind + count * every + 0.5) this.rest();
  }
  /** Where petal n of the ring on its back is while they are open. */
  petal(n) {
    const a = (n / 8) * TAU + 0.2, side = Math.cos(a) * 1.9;
    return { x: this.x + Math.cos(this.yaw) * side, y: this.y + 1.7 + Math.sin(a) * 1.9, z: this.z - Math.sin(this.yaw) * side };
  }
  /** Your own shotgun, kick and all. */
  mimic(dt, player) {
    this.turn(player, dt, 10);
    if (this.at(0, 0)) { this.blink(this.spotNear(player, 9, 1.5)); this.api.sound('ready', this); }
    this.vx *= 1 - 2 * dt; this.vz *= 1 - 2 * dt; this.vy = this.vy * (1 - 2 * dt) + (player.y + 2 - this.y) * dt * 3;
    this.move(dt);
    const n = this.did - 1;
    if (n < MIMIC.shots && this.at(n + 1, MIMIC.wind + n * MIMIC.every)) {
      const from = this.hand(), c = chest(this.mark(n, player)), d = unit(c.x - from.x, c.y - from.y, c.z - from.z), plane = across(d);
      for (let i = 0; i < MIMIC.pellets; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * MIMIC.spread; this.shoot('pellet', from, spread(d, plane, Math.cos(a) * r, Math.sin(a) * r)); }
      this.vx -= d.x * 12; this.vy += 4 - d.y * 6; this.vz -= d.z * 12;
      this.api.sound('shotgun', this);
    }
    if (this.clock > MIMIC.wind + MIMIC.shots * MIMIC.every + 0.3) this.rest();
  }
  /** Folds its arms and sends back whatever hits it. Hold your fire, or make it waste its time. */
  guard(dt, player) {
    this.hover(player, 9, 1, dt);
    if (this.at(0, 0)) { this.api.sound('guardUp', this); this.returned = 0; this.sendWait = 0; this.owes = 0; this.api.say('guard'); }
    this.sendWait -= dt;
    if (this.owes > 0 && this.sendWait <= 0 && this.returned < GUARD.most) {
      this.owes = 0; this.sendWait = GUARD.every; this.returned++;
      const from = this.hand(), c = chest(player);
      this.shoot('pellet', from, unit(c.x - from.x, c.y - from.y, c.z - from.z));
    }
    if (this.clock > GUARD.wind + GUARD.time) this.rest();
  }
  get guarding() { return this.state === 'guard' && this.clock > GUARD.wind && this.clock < GUARD.wind + GUARD.time; }
  hover(player, dist, height, dt) {
    this.turn(player, dt, 8);
    this.around = Math.atan2(this.x - player.x, this.z - player.z) + this.way * 0.25;
    this.glide({ x: player.x + Math.sin(this.around) * dist, y: player.y + height, z: player.z + Math.cos(this.around) * dist }, 9, dt);
  }

  // ---------- Being shot, punched and parried ----------
  hit(o, d, reach) {
    if (!this.open) return null;
    let best = null;
    for (const [y, r, crit] of [[2, 0.48, true], [1.35, 0.6, false], [0.6, 0.5, false]]) { // a little generous: it is quick
      const t = raySphere(o, d, { x: this.x, y: this.y + y, z: this.z }, r);
      if (t !== null && t < (best?.t ?? reach)) best = { t, target: this, crit, blocked: false };
    }
    if (best && this.guarding) { this.owes++; this.api.folded?.(); Object.assign(best, { blocked: true, crit: false }); }
    return best;
  }
  damage(amount) {
    if (!this.open) return false;
    if (this.guarding) amount *= 0.2; // blasts and fire still get through a little
    const before = this.health / this.maxHealth;
    this.health = Math.max(0, this.health - amount);
    this.flash = 0.1;
    if (before > LAST && this.health / this.maxHealth <= LAST) this.api.say('low');
    if (!this.enraged) this.health = Math.max(this.health, this.maxHealth * 0.4); // it always gets to snap
    if (this.health > 0) return false;
    this.alive = false; this.cut = 0; this.loose = 0; this.api.clearShots();
    this.enter('dying');
    return true;
  }
  /** You throw a punch. Every computer keeps count for its own player. */
  punched() { this.punch = { wise: this.rhythm > RALLY.wise, left: RALLY.cap, bats: RALLY.most }; this.rhythm++; }
  /** One of its own shots comes back, from this punch. Returns the damage it does; 'bat' when it sends it on to you, and 0 when it just swats it. */
  rally(punch, damage) {
    if (punch.wise) return punch.bats-- > 0 ? 'bat' : 0;
    const n = Math.min(damage * RALLY.share, punch.left);
    punch.left -= n;
    return n;
  }
  /** Straight back at whoever sent it. */
  bat(player) {
    if (!this.open) return;
    const from = this.hand(), c = chest(player);
    this.shoot('batted', from, unit(c.x - from.x, c.y - from.y, c.z - from.z));
    this.api.say('wise');
  }
  /** Your fist meets its blade. Returns where, or null. */
  parried(eye, aim) {
    if (this.state !== 'cuts' || !this.live || this.punch?.wise) return null;
    const c = this.centre(), to = unit(c.x - eye.x, c.y - eye.y, c.z - eye.z);
    if (far(c, eye) > 5.6 || to.x * aim.x + to.y * aim.y + to.z * aim.z < 0.3) return null;
    this.stopped();
    this.spared = SPARED;
    this.api.clash(this);
    return { x: mix(eye.x, c.x, 0.5), y: mix(eye.y, c.y, 0.5), z: mix(eye.z, c.z, 0.5) };
  }
  stopped() { this.cut = 0; this.enter('reel'); this.glitch = 1; this.api.say('parried'); }
  /** A friend says they parried it. That took a moment to get here, so it may have moved on a little. */
  stoppedByFriend() { if (this.alive && ['cuts', 'idle'].includes(this.state)) this.stopped(); }
  /** The air blaster throws it back, and spoils a cut. */
  airBlast(from, aim) {
    const c = this.centre(), to = unit(c.x - from.x, c.y - from.y, c.z - from.z);
    if (!this.open || far(c, from) > 9 || to.x * aim.x + to.y * aim.y + to.z * aim.z < 0.75) return;
    this.vx = aim.x * 22; this.vy = aim.y * 22; this.vz = aim.z * 22;
    if (this.state === 'cuts' && this.did < 2) { this.cut = 0; this.rest(); this.wait = 0.8; }
  }
  bump() {}

  // ---------- For friends' computers ----------
  pack() {
    const { state, clock, did, x, y, z, vx, vy, vz, yaw, up, glitch, enraged, loose, live, slashing, swing, blinks, health, maxHealth } = this;
    return { state, clock, did, x, y, z, vx, vy, vz, yaw, up: up ?? 0, glitch, enraged, loose, live, slashing, swing, blinks, health, maxHealth, hot: this.flash > 0, trail: this.trail.slice(-GHOSTS).map((t) => [t.x, t.y, t.z, t.yaw, t.age]) };
  }
  /** s may lie between two moments, so its numbers may too. */
  unpack({ hot, trail, blinks, swing, did, ...s }) {
    if (s.state === 'dying') { this.alive = false; this.spared = 0; }
    if (this.spared > 0 && s.state === 'cuts') { delete s.state; delete s.clock; did = this.did; s.live = s.slashing = false; } // the host hasn't heard of your parry yet
    if (blinks % 1) { delete s.x; delete s.y; delete s.z; } // it is never in between two places it blinks to
    Object.assign(this, s, { did: Math.floor(did), swing: Math.floor(swing), flash: hot ? 0.1 : 0, trail: trail.map(([x, y, z, yaw, age]) => ({ x, y, z, yaw, age })) });
    if (this.slashing) this.linger = LINGER;
  }
  nameOf() { return ''; }
  part() { return this; }
}
