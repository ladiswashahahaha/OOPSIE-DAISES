// The Landlord: a whole building that got up and walked. No graphics in here; see landlordmodel.js for its looks.
// It strides over you on four legs, so the danger is wherever a foot comes down. Break a knee and it falls over.
import { raySphere } from './world.js';
import { markFor } from './entrances.js';
import { Boss, TAU, apart, clamp, ease, flat, gap, list, mix, spot, unit } from './boss.js';

const HEALTH = 5600;
const KNEE = 650;             // damage that breaks a knee. Every time it gets up, that one is stronger
export const STAND = 12.5;    // from the ground to its underside
export const HIP = { x: 5.6, y: 3.4, z: 4.8 };
const HOME = { x: 13.5, z: 12.5 }; // where its feet like to be, from its middle
const RANGE = 23;             // how far from the middle of the arena it walks
const STRIDE = 4.5;
const TOUCH = { body: 36, leg: 10 };
export const VENT = { warn: 0.95, fire: 1.3, radius: 8.5 };
const MIGHT = 0.75;            // everything it does would otherwise hurt more than the other bosses' attacks
export const BALL = 2.2;      // radius of the wrecking ball
export const EYE = { x: 0, y: 8.6, z: 6.4, r: 2.7 };
const BODY = [{ x: 0, y: 4.6, z: 0, r: 7 }, { x: 0, y: 10.6, z: 0, r: 6.6 }, { x: 0, y: 17.5, z: 0, r: 4.4 }];
const SIDES = [[1, 1], [1, -1], [-1, -1], [-1, 1]];

export class Landlord extends Boss {
  constructor(level, map, nav, api, player) {
    super(level, map, nav, api, HEALTH);
    this.power *= MIGHT;
    this.x = 0; this.z = 0; this.h = 0; this.vx = 0; this.vz = 0; this.lean = 0; this.lit = 0; this.mouth = 0;
    const from = map?.spawns?.length ? markFor(map, this) : player; // it looks at where you stand while it arrives
    this.yaw = Math.atan2(from.x, from.z);
    this.feet = SIDES.map(([x, z], i) => ({ i, side: x, front: z, boss: this, health: KNEE * this.health / HEALTH, most: KNEE * this.health / HEALTH, flash: 0, step: null, ...this.folded(x, z) }));
    for (const f of this.feet) f.centre = () => this.knee(f); // what you shoot at is its knee
    this.ball = null; this.vent = null; this.under = 0; this.leapt = 0; this.steady = 0;
    this.enter('intro');
  }
  /** How long it stays down on a broken knee. */
  get down() { return Math.max(2, 3.4 - (this.level - 1) * 0.45); }
  /** From its second visit on it learns: for a while after it got up, the knees are locked and their lights are out. */
  get braced() { return this.steady > 0; }
  get y() { return this.h; }
  centre() { return this.place(EYE); }
  /** Turns a spot on its body into a spot in the world. */
  place(p) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return { x: this.x + p.x * c + p.z * s, y: this.h + p.y, z: this.z + p.z * c - p.x * s }; }
  folded(x, z) { const p = this.place({ x: x * 6.4, y: 0, z: z * 5.6 }); return { x: p.x, y: 0, z: p.z }; }
  home(f, ahead = 0) {
    const p = this.place({ x: f.side * HOME.x, y: 0, z: f.front * HOME.z }), x = p.x + this.vx * ahead, z = p.z + this.vz * ahead;
    return { x, y: this.nav ? Math.max(this.floor(x, z, 9), this.map.lavaLevel) : 0, z };
  }
  /** The knee is above and outside the line from hip to foot. */
  knee(f) {
    const hip = this.place({ x: HIP.x * f.side, y: HIP.y, z: HIP.z * f.front }), dx = f.x - hip.x, dz = f.z - hip.z, l = Math.hypot(dx, dz) || 1;
    const long = Math.hypot(dx, f.y - hip.y, dz), up = Math.max(2.5, 11 - long * 0.42);
    return { x: mix(hip.x, f.x, 0.55) + (dx / l) * 2.2, y: mix(hip.y, f.y, 0.36) + up, z: mix(hip.z, f.z, 0.55) + (dz / l) * 2.2, hip };
  }

  think(dt, player, footing) {
    const x = this.x, z = this.z;
    super.think(dt, player, footing);
    this.vx = (this.x - x) / dt; this.vz = (this.z - z) / dt;
    this.steady = Math.max(0, this.steady - dt);
    for (const f of this.feet) f.flash = Math.max(0, f.flash - dt);
    if (this.alive && !['intro', 'leap'].includes(this.state)) { this.walk(dt); this.heat(dt, player); }
  }
  turn(player, dt, rate) { const g = gap(this.yaw, Math.atan2(player.x - this.x, player.z - this.z)); this.yaw += clamp(g, -rate * dt, rate * dt); }
  rise(to, dt, rate = 3) { this.h = this.near(this.h, to, rate, dt); }
  /** Heads for a place, as far as the arena lets it. */
  go(x, z, speed, dt) {
    const l = Math.hypot(x, z), k = l > RANGE ? RANGE / l : 1, dx = x * k - this.x, dz = z * k - this.z, d = Math.hypot(dx, dz), most = Math.min(d, speed * dt);
    if (d > 0.01) { this.x += (dx / d) * most; this.z += (dz / d) * most; }
    return d < 0.5;
  }
  // ---------- Walking ----------
  walk(dt) {
    for (const f of this.feet) {
      const s = f.step;
      if (s) {
        s.t += dt / s.time;
        const k = Math.min(1, s.t), e = ease(k);
        f.x = mix(s.from.x, s.to.x, e); f.z = mix(s.from.z, s.to.z, e); f.y = mix(s.from.y, s.to.y, e) + s.lift * 4 * k * (1 - k);
        if (k < 1) continue;
        f.step = null;
        if (s.stomp) this.crash(f); else { this.api.sound('landHard', f); this.api.shake(0.12); if (s.to.y > this.map.lavaLevel) this.ripple(f, 13, 8, 6.5, 1); else this.api.splash(f); }
        continue;
      }
      if (this.raised === f) continue;
      const beside = [this.feet[(f.i + 1) % 4], this.feet[(f.i + 3) % 4]], quick = this.state === 'trample';
      if (beside.some((o) => o.step) || flat(f, this.home(f)) < STRIDE) continue;
      const time = (quick ? 0.36 : 0.52) / this.tempo, to = this.home(f, time * 1.6);
      f.step = { from: { x: f.x, y: f.y, z: f.z }, to, t: 0, time, lift: 4, stomp: false };
      if (to.y > this.map.lavaLevel) this.api.warn(to, 3, time);
    }
  }
  /** Somebody hides underneath: the boiler empties itself. */
  heat(dt, player) {
    if (this.vent) {
      this.vent.t += dt;
      if (this.vent.t >= VENT.warn && !this.vent.live) { this.vent.live = true; this.api.sound('dragon', this.vent); this.api.sound('boom', this.vent); }
      if (this.vent.t > VENT.warn + VENT.fire) { this.vent = null; this.under = -1.2; }
      return;
    }
    const below = (this.crowd ?? [player]).find((p) => flat(p, this) < VENT.radius - 1 && p.y < this.h + 1);
    this.under = below ? this.under + dt : Math.min(this.under, 0);
    if (this.under < 0.45 || this.state === 'kneel') return;
    const y = Math.max(this.floor(this.x, this.z, below.y + 1), this.map.lavaLevel);
    this.vent = { x: this.x, y, z: this.z, t: 0, live: false };
    this.api.warn(this.vent, VENT.radius, VENT.warn); this.api.sound('alarm');
  }

  // ---------- Coming and going ----------
  /** An ordinary house, in the middle of the road. Then the lights go on. */
  intro(dt, player) {
    this.lit = clamp((this.clock - 1.5) / 0.2, 0, 1) * (this.clock < 2 && Math.sin(this.clock * 60) < 0 ? 0.2 : 1);
    if (this.at(0, 1.5)) this.api.sound('charge');
    if (this.at(1, 2.4)) this.api.sound('rumble');
    if (this.at(2, 5.7)) this.api.sound('horn');
    const out = ease(clamp((this.clock - 2.4) / 1.2, 0, 1));
    for (const f of this.feet) { const a = this.folded(f.side, f.front), b = this.home(f), k = clamp(out * 2 - (f.i % 2), 0, 1); f.x = mix(a.x, b.x, k); f.z = mix(a.z, b.z, k); f.y = mix(a.y, b.y, k) + 5 * 4 * k * (1 - k) * 0.5; }
    this.h = STAND * ease(clamp((this.clock - 3.4) / 2, 0, 1));
    this.lean = Math.sin(clamp((this.clock - 5.4) / 1.4, 0, 1) * Math.PI) * 0.28;
    this.mouth = Math.sin(clamp((this.clock - 5.6) / 1.3, 0, 1) * Math.PI);
    if (this.clock > 2.4) this.api.shake(this.clock > 5.7 ? 0.45 : 0.2);
    if (this.clock > 7) { this.lean = this.mouth = 0; this.enter('stalk'); }
  }
  /** Between two moves it keeps walking, and every step is something to stay out from under. */
  stalk(dt, player, footing) {
    this.turn(player, dt, 1.5); this.rise(STAND, dt); this.lean = this.near(this.lean, 0, 4, dt); this.mouth = this.near(this.mouth, 0, 5, dt);
    const d = flat(this, player) || 1;
    if (!this.vent) this.go(player.x + ((this.x - player.x) / d) * 13, player.z + ((this.z - player.z) / d) * 13, 8 * this.tempo, dt);
    if (this.mad(3) && this.at(0, 0.5)) this.fan(player, 5, 0.5);
    if (this.clock < this.breather(1.15)) return;
    const broken = this.feet.find((f) => f.health <= 0);
    if (broken) { this.broken = broken; this.enter('kneel'); return; }
    if (!this.enraged && this.health < this.maxHealth * this.angryAt(0.4)) { this.enraged = true; this.enter('rage'); return; }
    if ((footing.y > 5.5 || player.y > STAND) && Math.random() < 0.6 && this.lastMove !== 'leap') { this.lastMove = 'leap'; this.enter('leap'); return; } // no camping on the roofs
    this.choose(['stomp', 'stomp', 'leap', 'swing', 'notices', 'evict', 'trample']);
  }
  rage(dt) {
    if (this.at(0, 0)) { this.api.sound('roar'); this.api.announce('RENT IS DUE'); }
    this.mouth = Math.sin(clamp(this.clock / 1.8, 0, 1) * Math.PI); this.lean = this.mouth * 0.25;
    this.rise(STAND + 3, dt); this.api.shake(0.45);
    if (this.clock > 1.8) { this.lastMove = 'leap'; this.leapt = 0; this.enter('leap'); }
  }
  // ---------- Attacks ----------
  /** One leg goes up, waits over your head, and comes down. */
  stomp(dt, player, footing) {
    this.turn(player, dt, 0.8);
    if (this.at(0, 0)) {
      this.raised = this.feet.filter((f) => !f.step).sort((a, b) => flat(a, footing) - flat(b, footing))[0] ?? this.feet[0];
      this.raised.step = null; this.api.sound('swoosh', this.raised);
    }
    const f = this.raised;
    if (this.clock < 0.7) {
      const d = flat(this, footing) || 1, k = Math.min(1, 25 / d), lead = 0.25;
      this.target = { x: this.x + (footing.x - this.x) * k + player.vx * lead * k, y: footing.y, z: this.z + (footing.z - this.z) * k + player.vz * lead * k };
    }
    if (this.did < 3 && !f.step) { const up = { x: mix(this.x, this.target.x, 0.92), y: this.target.y + 14, z: mix(this.z, this.target.z, 0.92) }; for (const n of ['x', 'y', 'z']) f[n] = this.near(f[n], up[n], 6 * this.tempo, dt); }
    if (this.at(1, 0.7)) this.api.warn(this.target, 4.8, 0.62 / this.tempo);
    if (this.at(2, 1.14)) f.step = { from: { x: f.x, y: f.y, z: f.z }, to: this.target, t: 0, time: 0.18 / this.tempo, lift: 0, stomp: true };
    if (this.clock > 1.8) {
      this.raised = null;
      if (this.mad(2) && (this.stomps = (this.stomps ?? 0) + 1) < 2) { this.enter('stomp'); return; }
      this.stomps = 0; this.enter('stalk');
    }
  }
  crash(f) {
    this.api.sound('slam', f); this.api.shake(1);
    this.api.explosion(f, 4.8, null, { damage: 24 * this.power, quiet: true, how: 'stomp' });
    this.ripple(f, 17, 12, 34); if (this.mad(3)) this.ripple(f, 11, 12, 26, 2);
  }
  /** It jumps. All of it. */
  leap(dt, player, footing) {
    const air = 1.15;
    if (this.clock < 0.65) { this.rise(6.5, dt, 7); this.turn(player, dt, 2); this.lean = this.near(this.lean, -0.12, 5, dt); this.walk(dt); if (this.at(0, 0)) this.api.sound('whirr'); return; }
    if (this.at(1, 0.65)) {
      const x = footing.x + player.vx * 0.35, z = footing.z + player.vz * 0.35, l = Math.hypot(x, z), k = l > 32 ? 32 / l : 1;
      this.jump = { from: { x: this.x, y: this.h, z: this.z }, to: { x: x * k, y: footing.y, z: z * k } };
      for (const f of this.feet) { f.step = null; f.from = { x: f.x - this.x, y: f.y - this.h, z: f.z - this.z }; }
      this.api.sound('launch', this); this.api.sound('swoosh'); this.api.warn(this.jump.to, 9.5, air / this.tempo); this.api.shake(0.5);
    }
    const j = this.jump, k = clamp((this.clock - 0.65) / air, 0, 1);
    if (this.did < 3) {
      this.x = mix(j.from.x, j.to.x, k); this.z = mix(j.from.z, j.to.z, k); this.h = mix(j.from.y, j.to.y + 7.5, k) + 17 * 4 * k * (1 - k);
      for (const f of this.feet) { // legs trail behind, then reach for the ground
        const to = this.home(f), e = ease(clamp((k - 0.45) / 0.55, 0, 1));
        f.x = mix(this.x + f.from.x * 0.75, to.x, e); f.z = mix(this.z + f.from.z * 0.75, to.z, e); f.y = mix(this.h + f.from.y * 0.75, to.y, e);
      }
    }
    if (this.at(2, 0.65 + air)) {
      this.api.sound('slam'); this.api.sound('boom'); this.api.shake(1.4);
      this.api.explosion(j.to, 9.5, null, { damage: 28 * this.power, quiet: true, how: 'jump' });
      this.ripple(j.to, 19, 12, 44, 6); if (this.mad(2)) this.ripple(j.to, 12, 12, 34, 5);
      this.clock = 0.65 + air;
    }
    if (this.did >= 3) this.rise(this.clock < 2.1 ? 6.5 : STAND, dt, 4);
    if (this.clock > 2.5) {
      if (this.mad(3) && !this.leapt) { this.leapt = 1; this.enter('leap'); return; }
      this.leapt = 0; this.enter('stalk');
    }
  }
  /** A wrecking ball on a chain, round and round, further and further out and back in. Step in or out past it. */
  swing(dt, player, footing) {
    const wind = 0.9, long = 4.6;
    if (this.at(0, 0)) { this.api.sound('charge'); this.ball = { angle: this.yaw, r: 4, x: this.x, y: footing.y + 6, z: this.z, turn: Math.random() < 0.5 ? 1 : -1 }; }
    if (!this.vent) this.go(player.x * 0.5, player.z * 0.5, 4, dt);
    this.rise(STAND, dt);
    const b = this.ball, k = clamp((this.clock - wind) / long, 0, 1);
    b.angle += b.turn * dt * this.tempo * mix(1.6, 2.6, clamp(this.clock / wind, 0, 1)) * (this.enraged ? 1.15 : 1);
    b.r = 5 + 23 * Math.sin(k * Math.PI);
    b.x = this.x + Math.sin(b.angle) * b.r; b.z = this.z + Math.cos(b.angle) * b.r;
    b.y = this.near(b.y, footing.y + 1.7, this.clock < wind ? 4 : 1.5, dt);
    this.lean = Math.sin(b.angle - this.yaw) * 0.06;
    const beat = Math.floor(this.clock / 1.1);
    if (beat !== this.swung) { this.swung = beat; this.api.sound('swoosh', b); }
    if (this.mad(2) && k > 0.2 && k < 0.8) { this.paper = (this.paper ?? 0) - dt; if (this.paper <= 0) { this.paper = 0.9; this.fan(player, 3, 0.3); } }
    if (k >= 1) { this.ball = null; this.enter('stalk'); }
  }
  /** Final notices, straight from the windows. */
  notices(dt, player) {
    this.turn(player, dt, 1.4); this.rise(STAND - 3, dt); this.lean = this.near(this.lean, 0.14, 4, dt); this.mouth = this.near(this.mouth, 1, 6, dt);
    if (this.at(0, 0)) { this.api.sound('whirr'); this.sent = 0; }
    const most = 5 + Math.min(3, this.level - 1) + (this.enraged ? 3 : 0);
    if (this.sent < most && this.clock > 0.8 + this.sent * 0.34) { this.fan(player, this.sent % 2 ? 8 : 7, 0.95); this.sent++; }
    if (this.clock > 0.8 + most * 0.34 + 0.4) this.enter('stalk');
  }
  /** Shots side by side, aimed at the middle one. An even number leaves room right where you stand. */
  fan(player, count, wide) {
    const from = this.place({ x: 0, y: 5, z: 7.4 }), a = Math.atan2(player.x - from.x, player.z - from.z), d = flat(from, player), dy = player.y + 0.9 - from.y;
    for (let i = 0; i < count; i++) { const b = a + (i / (count - 1) - 0.5) * wide, u = unit(Math.sin(b) * d, dy, Math.cos(b) * d); this.shoot(from, u, 19 * Math.min(1.3, this.tempoBase), 6); }
    this.api.sound('spit', from);
  }
  /** Everything the last tenant left behind. */
  evict(dt, player, footing) {
    this.turn(player, dt, 1.2); this.rise(STAND, dt); this.mouth = this.near(this.mouth, 1, 6, dt);
    if (this.at(0, 0)) { this.api.sound('gurgle'); this.sent = 0; }
    const most = 8 + Math.min(4, this.level) + (this.enraged ? 5 : 0);
    if (this.sent < most && this.clock > 0.7 + this.sent * 0.17) {
      const n = this.sent++, a = Math.random() * TAU, r = n % 3 ? 4 + Math.random() * 9 : 0, t = 1.5;
      this.lob(this.place({ x: 0, y: 3, z: 6.5 }), footing.x + Math.cos(a) * r + (r ? 0 : player.vx * 0.8), footing.z + Math.sin(a) * r + (r ? 0 : player.vz * 0.8), footing, t / this.tempo, 12, 13, 3.6);
      this.api.sound('lob');
    }
    if (this.clock > 0.7 + most * 0.17 + 0.6) this.enter('stalk');
  }
  /** Straight across the street, whoever is in it. */
  trample(dt, player, footing) {
    if (this.clock < 0.8) {
      if (this.at(0, 0)) this.api.sound('horn');
      this.turn(player, dt, 3); this.rise(STAND - 2, dt); this.lean = this.near(this.lean, 0.2, 5, dt);
      const u = unit(player.x - this.x, 0, player.z - this.z), far = flat(this, player) + 20;
      this.target = { x: this.x + u.x * far, z: this.z + u.z * far };
      return;
    }
    const there = this.go(this.target.x, this.target.z, 19 * this.tempo, dt);
    this.api.shake(0.2);
    if (there || this.clock > 4.5) { if (this.mad(2) && !this.again) { this.again = true; this.enter('trample'); } else { this.again = false; this.enter('stalk'); } }
  }
  /** A knee gave way. While it is down it can't chase you, so it opens every window it has. */
  kneel(dt, player) {
    const f = this.broken;
    if (this.at(0, 0)) { this.api.sound('shriek'); this.api.announce('FORECLOSED'); this.raised = null; this.sent = 0; }
    const down = this.down;
    this.rise(this.clock < down ? 1.2 : STAND, dt, this.clock < down ? 8 : 3);
    this.lean = this.near(this.lean, this.clock < down ? f.front * 0.16 : 0, 6, dt);
    if (this.at(1, 0.35)) { this.api.sound('slam'); this.api.shake(1); this.ripple({ x: this.x, y: this.floor(this.x, this.z, 9), z: this.z }, 16, 12, 38, 8); }
    if (this.clock > 0.9 + this.sent * 0.75 && this.clock < down) {
      const n = 16 + (this.enraged ? 6 : 0), off = this.sent++ * 0.2;
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU + off; this.shoot({ x: this.x + Math.sin(a) * 8, y: player.y + 1, z: this.z + Math.cos(a) * 8 }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 13, 7, 4); }
      this.api.sound('bloom', this);
    }
    if (this.clock > down + 0.6) { this.steady = this.level > 1 ? 3 + 2 * Math.min(4, this.level) : 0; for (const o of this.feet) { const more = o.most * (o === f ? 0.5 : 0.15); o.most += more; if (o !== f && o.health > 0) o.health += more; } f.health = f.most; this.broken = null; this.enter('stalk'); }
  }
  dying(dt) {
    this.ball = null; this.vent = null; this.api.shake(0.5);
    if (Math.floor(this.clock * 6) > this.did) { this.did++; const b = BODY[this.did % 3], p = this.place({ x: b.x + (Math.random() - 0.5) * 12, y: b.y + (Math.random() - 0.5) * 8, z: 6 }); this.api.explosion(p, 5, null, { damage: 0 }); }
    this.mouth = 0.5 + 0.5 * Math.sin(this.clock * 20); this.lean = Math.sin(this.clock * 9) * 0.1 + clamp(this.clock - 1.6, 0, 1) * 0.3;
    this.lit = Math.sin(this.clock * 30) > 0 ? 1 : 0.1;
    this.h = this.clock < 1.6 ? this.near(this.h, STAND * 0.75, 3, dt) : mix(STAND * 0.75, -24, ease(clamp((this.clock - 1.6) / 3.2, 0, 1)));
    for (const f of this.feet) { f.x += (f.x - this.x) * dt * 0.12; f.z += (f.z - this.z) * dt * 0.12; if (this.clock > 2.6) f.y -= dt * 9; }
    if (this.clock > 5) { this.enter('gone'); this.api.bossDone(); }
  }

  // ---------- What hits this player ----------
  harm(dt, player, footing) {
    super.harm(dt, player, footing);
    this.touchWait -= dt; this.burnWait = (this.burnWait ?? 0) - dt;
    const v = this.vent, b = this.ball;
    if (v?.live && this.burnWait <= 0 && flat(player, v) < VENT.radius && player.y < this.h + 1 && player.y > v.y - 2) { this.burnWait = 0.3; this.api.hurt(9 * this.power, v, { burn: true, how: 'vent' }); }
    if (b && this.touchWait <= 0 && apart(player, b) < BALL + 0.35) this.thrown(player, { x: b.x - Math.cos(b.angle) * b.turn * 3, z: b.z + Math.sin(b.angle) * b.turn * 3 }, 22, 21, 8, 'wrecker');
  }
  bump(dt, player) {
    if (!this.alive) return;
    if (BODY.some((o) => { const c = this.place(o); return Math.hypot(player.x - c.x, player.y + 0.9 - c.y, player.z - c.z) < o.r + 0.6; })) { this.thrown(player, this, this.state === 'intro' ? 0 : TOUCH.body, 18, 9); return; }
    for (const f of this.feet) {
      const k = this.knee(f), t = clamp((player.y + 0.9 - f.y) / ((k.y - f.y) || 1), 0, 1), at = { x: mix(f.x, k.x, t), y: mix(f.y, k.y, t), z: mix(f.z, k.z, t) };
      if (apart(player, at) < (t < 0.15 ? 2 : 1.1) + 0.35) { this.thrown(player, at, this.state === 'intro' ? 0 : TOUCH.leg, 12, 6); return; }
    }
  }

  // ---------- Being shot ----------
  hit(o, d, far) {
    if (!this.alive || this.state === 'intro') return null;
    let best = null;
    const test = (c, r, crit, target = this) => { const t = raySphere(o, d, c, r); if (t !== null && t < (best?.t ?? far)) best = { t, target, crit, blocked: false }; };
    test(this.place(EYE), EYE.r, true);
    for (const b of BODY) test(this.place(b), b.r, false);
    for (const f of this.feet) {
      const k = this.knee(f), whole = f.health > 0 && !this.braced;
      test(k, 2, whole, whole ? f : this);
      for (const t of [0.05, 0.35, 0.65]) test({ x: mix(f.x, k.x, t), y: mix(f.y + 1, k.y, t), z: mix(f.z, k.z, t) }, t < 0.1 ? 1.9 : 1.2, false);
    }
    return best;
  }
  /** Returns true when this finished it off. part: a knee. */
  damage(amount, part) {
    if (!this.alive) return false;
    if (this.state === 'kneel' && this.clock < this.down) amount *= 1.5;
    this.health = Math.max(0, this.health - amount); this.flash = 0.1;
    if (part?.health > 0 && !this.braced) { part.health -= amount; part.flash = 0.12; if (part.health <= 0) { this.api.unplate(this.knee(part)); this.api.sound('snap', part); } }
    if (this.health > 0) return false;
    this.dies(); this.ball = null; this.vent = null; this.raised = null;
    return true;
  }
  // ---------- For players on other computers ----------
  pack() {
    const { state, clock, x, z, h, yaw, lean, lit, mouth, enraged, health, maxHealth, ball: b, vent: v } = this;
    return { state, clock, x, z, h, yaw, lean, lit, mouth, enraged, health, maxHealth, hot: this.flash > 0, feet: this.feet.map((f) => [...list(f), f.health > 0 && !this.braced ? 1 : 0, f.flash > 0 ? 1 : 0]), ball: b && { x: b.x, y: b.y, z: b.z, angle: b.angle, r: b.r, turn: b.turn }, vent: v && { x: v.x, y: v.y, z: v.z, t: v.t, live: v.live } };
  }
  unpack({ hot, feet, ...rest }) {
    if (rest.state === 'dying' && this.alive) { this.alive = false; this.wipe(); }
    Object.assign(this, rest, { flash: hot ? 0.1 : 0 });
    this.feet.forEach((f, i) => Object.assign(f, spot(feet[i]), { health: feet[i][3] > 0.5 ? 1 : 0, flash: feet[i][4] ? 0.1 : 0 }));
  }
  /** Names for its parts, so two computers can mean the same one. */
  nameOf(part) { const n = this.feet.indexOf(part); return n >= 0 ? `k${n}` : ''; }
  part(name) { return this.feet[name.slice(1)] ?? this; }
  /** For its picture in the Index. */
  pose() { this.h = 9; this.x = this.z = this.yaw = 0; this.lit = 1; this.mouth = 0.6; this.lean = 0.08; this.state = 'stalk'; this.clock = 0.2; for (const f of this.feet) Object.assign(f, this.home(f), { y: 0 }); }
}
