// The Demolisher: how the boss fights. No graphics in here; see bossmodel.js for its looks.
// It reaches the rest of the game through `api`:
//   hurt, explosion, sound, shake, announce(text), warn(at, radius, seconds), spit(from), minionsLeft(), splash, bossDone
import { raySphere } from './world.js';

const TAU = Math.PI * 2;
export const SCALE = 1.18; // how big it is; the positions below are for 1
export const DEPTH = 36 * SCALE; // how far down it hides
const REACH = 47;
export const WAVE_HEIGHT = 1.1; // clear this and the shockwave passes under you
export const SWEEP_HEIGHT = 0.9;  // and this, for the arm
const HEALTH = 4200;

// Positions on its body: x to its left/right, y above the lava, z forward.
export const BODY = {
  head: { x: 0, y: 22, z: 3, r: 3.7 },
  mouth: { x: 0, y: 19.6, z: 7 },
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
    this.maxHealth = this.health = HEALTH * (1 + (level - 1) * 0.6);
    this.power = 1 + (level - 1) * 0.2;
    this.tempoBase = Math.min(1.6, 1 + (level - 1) * 0.1);
    this.screams = level > 1 ? [0.8, 0.5, 0.2] : [0.75, 0.45]; // health at which it calls for help
    this.enraged = false; this.alive = true; this.flash = 0;
    this.up = 0; this.mouth = 0;
    this.berth = [...map.berths].sort((a, b) => flat(b, player) - flat(a, player))[0]; // rises across the lake, where you can see all of it
    this.x = this.berth.x; this.z = this.berth.z; this.yaw = Math.atan2(player.x - this.x, player.z - this.z);
    this.fists = [-1, 1].map((side) => ({ side, ...this.place({ ...BODY.rest, x: BODY.rest.x * side }) }));
    this.arm = null;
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
  step(dt, player, footing) {
    this.time = (this.time ?? 0) + dt;
    this.clock += dt * (['intro', 'dying', 'hidden'].includes(this.state) ? 1 : this.tempo);
    this.flash = Math.max(0, this.flash - dt);
    this.stepWaves(dt, player);
    this.stepBlobs(dt, player);
    this[this.state](dt, player, footing);
  }

  // ---------- Coming and going ----------
  intro(dt, player) {
    this.turn(player, dt, 9);
    this.up = this.clock < 2.2 ? 0.62 * ease(this.clock / 2.2) : mix(0.62, 1, ease(clamp((this.clock - 3.2) / 2.6, 0, 1))); // eyes first, then the rest
    if (this.at(0, 0)) this.api.sound('rumble');
    if (this.at(1, 3.2)) this.api.sound('rumble');
    if (this.at(2, 5.8)) this.api.sound('roar');
    this.mouth = this.clock > 5.7 ? Math.sin(clamp((this.clock - 5.7) / 1.2, 0, 1) * Math.PI) : 0;
    this.api.shake(this.clock > 5.7 ? 0.5 : 0.22);
    this.restFists(dt);
    if (this.clock > 7) this.enter('idle');
  }
  idle(dt, player) {
    this.turn(player, dt, 1.6);
    this.restFists(dt);
    if (this.clock < 0.9) return;
    if (!this.enraged && this.health < this.maxHealth * 0.3) { this.enraged = true; this.enter('rage'); return; }
    if (this.screams.length && this.health < this.maxHealth * this.screams[0]) { this.screams.shift(); this.enter('scream'); return; }
    const far = flat(this, player) > REACH - 2;
    if (this.moves >= 4 || (far && this.lastMove === 'barrage')) { this.moves = 0; this.lastMove = 'sink'; this.enter('sink'); return; }
    const pick = (far ? ['barrage'] : ['slam', 'sweep', 'barrage']).filter((m) => far || m !== this.lastMove);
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
  hidden(dt, player) {
    this.up = 0;
    this.restFists(dt);
    if (this.clock < 1.2 || this.api.minionsLeft() > 0) return;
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
      this.api.explosion(this.aim, 6, null, { damage: 32 * this.power, quiet: true });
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
      this.arm = { fist: f, middle: Math.atan2(footing.x - this.x, footing.z - this.z), y: footing.y, length: clamp(d + 7, 30, REACH + 4), angle: 0, hit: false, live: false };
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
    if (a.live) {
      this.api.shake(0.25);
      const d = flat(this, player), angle = Math.atan2(player.x - this.x, player.z - this.z) - a.angle;
      const off = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) * d;
      if (!a.hit && off < 1.6 && d > 10 && d < a.length + 2 && player.y < a.y + SWEEP_HEIGHT && player.y + player.height > a.y - 1) {
        a.hit = true;
        const push = -side; // the way the arm is travelling
        this.api.hurt(28 * this.power, { x: player.x - Math.cos(a.angle) * push, z: player.z + Math.sin(a.angle) * push }, { shove: 17 });
      }
    }
    this.restFists(dt, a.fist);
    if (this.clock > 3.1) {
      this.arm = null;
      if (this.enraged && !this.again) { this.again = true; this.enter('sweep'); } else { this.again = false; this.enter('idle'); }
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
    const y = Math.max(this.nav.ground(x, z, footing.y + 4), this.lava);
    const from = this.place({ ...BODY.shoulder, x: BODY.shoulder.x * (n % 2 ? 1 : -1), y: BODY.shoulder.y + 5 });
    const time = 1.7 / this.tempo;
    this.blobs.push({ from, to: { x, y, z }, t: 0, time, x: from.x, y: from.y, z: from.z });
    if (y > this.lava) this.api.warn({ x, y, z }, 3.8, time);
    this.api.sound('lob');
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
  stepWaves(dt, player) {
    for (const w of this.waves) {
      w.r += w.speed * dt;
      if (w.hit || Math.abs(flat(w, player) - w.r) > 0.9) continue;
      const ground = this.nav.ground(player.x, player.z, player.y);
      if (Math.abs(ground - w.y) > 1.6 || player.y - ground > WAVE_HEIGHT) continue;
      w.hit = true;
      this.api.hurt(18 * this.power, w, { shove: 11 });
    }
    this.waves = this.waves.filter((w) => w.r < 46);
  }
  stepBlobs(dt, player) {
    for (const b of this.blobs) {
      b.t += dt / b.time;
      const k = Math.min(1, b.t);
      b.x = mix(b.from.x, b.to.x, k); b.z = mix(b.from.z, b.to.z, k);
      b.y = mix(b.from.y, b.to.y, k) + 18 * 4 * k * (1 - k);
      if (k < 1) continue;
      if (b.to.y > this.lava) this.api.explosion(b.to, 3.8, null, { damage: 16 * this.power, burn: true }); else this.api.splash(b.to);
    }
    this.blobs = this.blobs.filter((b) => b.t < 1);
  }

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
    this.alive = false; this.waves = []; this.blobs = []; this.arm = null; this.fist = null;
    this.enter('dying');
    return true;
  }
  /** Throws back anyone who flies into its body. */
  bump(player) {
    if (this.up < 0.3) return null;
    for (const b of BODY.balls) {
      const c = this.place(b), dx = player.x - c.x, dy = player.y + 0.9 - c.y, dz = player.z - c.z, len = Math.hypot(dx, dy, dz);
      if (len < b.r * SCALE + 0.5) return { x: dx / (len || 1), y: Math.max(0.3, dy / (len || 1)), z: dz / (len || 1) };
    }
    return null;
  }
}
