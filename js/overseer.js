// The Overseer: a giant eye that never comes within arm's reach. No graphics in here; see overseermodel.js for its looks.
// It fights with patterns: rings and spirals of bullets, turning beams, a stare that burns, lightning where you stood.
// The lenses around it shoot too. Break all of them and it is blind for a while.
import { raySphere, raycast } from './world.js';
import { Boss, TAU, apart, clamp, ease, flat, gap, list, mix, spot, unit } from './boss.js';

const HEALTH = 4400;
const LENS = 170;             // health of one lens
export const R = 4.6;         // of the eye
export const LENSES = 6;      // the most there are. It starts with four, and grows the rest when it gets angry
const RANGE = 14, HOVER = 7.5;
export const GAZE = { warn: 1.25, lock: 1, fire: 1.9, reach: 90, width: 1.25 };
export const SPOKE = { low: 0.6, high: 1.6, warn: 1.1, time: 5.2 }; // jump the low ones, slide under the high ones

export class Overseer extends Boss {
  constructor(level, map, nav, api, player) {
    super(level, map, nav, api, HEALTH);
    this.x = 0; this.y = 62; this.z = 0; this.lid = 0; this.hidden = false; this.orbit = 0; this.spread = 0;
    this.yaw = Math.atan2(player.x, player.z); this.pitch = -0.3;
    const health = LENS * this.health / HEALTH;
    this.lenses = Array.from({ length: LENSES }, (_, i) => ({ i, boss: this, most: health, health: i < 4 ? health : 0, flash: 0, x: 0, y: 62, z: 0 }));
    this.gaze = null; this.spokes = []; this.wait = 1.5; this.turnN = 0;
    this.settle(0);
    this.enter('intro');
  }
  centre() { return { x: this.x, y: this.y, z: this.z }; }
  get facing() { const c = Math.cos(this.pitch); return { x: Math.sin(this.yaw) * c, y: Math.sin(this.pitch), z: Math.cos(this.yaw) * c }; }
  /** Puts the lenses round the eye. */
  settle(dt) {
    this.orbit += dt * (this.enraged ? 1.1 : 0.7);
    const alive = this.lenses.filter((l) => l.health > 0);
    alive.forEach((l, i) => {
      const a = this.orbit + (i / alive.length) * TAU, r = this.spread * 8.6;
      l.x = this.x + Math.cos(a) * r; l.z = this.z + Math.sin(a) * r; l.y = this.y + Math.sin(a * 2 + this.orbit) * 2 * this.spread;
    });
  }
  think(dt, player, footing) {
    super.think(dt, player, footing);
    for (const l of this.lenses) l.flash = Math.max(0, l.flash - dt);
    this.settle(dt);
    if (this.alive && !['intro', 'blind', 'blink', 'rage'].includes(this.state)) this.snipe(dt, player);
  }
  face(p, dt, rate) {
    const dx = p.x - this.x, dy = p.y + 0.9 - this.y, dz = p.z - this.z;
    this.yaw += clamp(gap(this.yaw, Math.atan2(dx, dz)), -rate * dt, rate * dt);
    this.pitch += clamp(Math.atan2(dy, Math.hypot(dx, dz)) - this.pitch, -rate * dt, rate * dt);
  }
  /** Floats towards a place; never far from the middle. */
  float(x, y, z, rate, dt) {
    const l = Math.hypot(x, z), k = l > RANGE ? RANGE / l : 1;
    this.x = this.near(this.x, x * k, rate, dt); this.z = this.near(this.z, z * k, rate, dt); this.y = this.near(this.y, y, rate, dt);
  }
  hover(player, footing, dt, rate = 1.5) {
    const d = flat(this, player) || 1;
    this.float(player.x + ((this.x - player.x) / d) * 17, footing.y + HOVER + Math.sin(this.time * 1.7), player.z + ((this.z - player.z) / d) * 17, rate, dt);
  }
  /** The lenses take turns, one careful shot at a time. */
  snipe(dt, player) {
    this.wait -= dt * this.tempo;
    const alive = this.lenses.filter((l) => l.health > 0);
    if (this.wait > 0 || !alive.length) return;
    this.wait = this.breather(alive.length > 4 ? 0.9 : 1.25);
    const l = alive[this.turnN++ % alive.length], t = flat(l, player) / 22 * 0.7;
    this.shoot(l, unit(player.x + player.vx * t - l.x, player.y + 0.9 - l.y, player.z + player.vz * t - l.z), 22, 6);
    this.api.sound('pip', l);
  }

  // ---------- Coming and going ----------
  /** Something falls out of the clouds, stops, and opens. */
  intro(dt, player) {
    const c = this.clock, fall = clamp((c - 0.6) / 2, 0, 1);
    this.y = mix(62, 10, 1 - (1 - fall) ** 3) + Math.sin(c * 2) * 0.3;
    this.face(player, dt, 9);
    if (this.at(0, 0.3)) this.api.sound('rumble');
    if (this.at(1, 3.2)) this.api.sound('charge');
    if (this.at(2, 4.1)) { this.api.sound('lightning'); this.api.shake(0.6); }
    if (this.at(3, 5.7)) this.api.sound('screech');
    this.lid = c < 3.2 ? 0 : c < 4.1 ? 0.18 * ease(clamp((c - 3.2) / 0.5, 0, 1)) : mix(0.18, 1, ease(clamp((c - 4.1) / 0.25, 0, 1)));
    this.spread = ease(clamp((c - 4.7) / 0.8, 0, 1));
    this.api.shake(c > 5.7 ? 0.45 : 0.12);
    if (c > 7) this.enter('drift');
  }
  drift(dt, player, footing) {
    this.hover(player, footing, dt, 2.2); this.face(player, dt, 4); this.lid = this.near(this.lid, 1, 8, dt);
    if (this.clock < this.breather(0.8)) return;
    if (!this.lenses.some((l) => l.health > 0)) { this.enter('blind'); return; }
    if (!this.enraged && this.health < this.maxHealth * this.angryAt(0.45)) { this.enraged = true; this.enter('rage'); return; }
    if ((this.crowd ?? [player]).some((p) => flat(p, this) < 9) && this.lastMove !== 'blink') { this.lastMove = 'blink'; this.enter('blink'); return; } // keep your distance
    if (this.blocked(this, player) && !['storm', 'blink'].includes(this.lastMove)) { this.lastMove = Math.random() < 0.6 ? 'storm' : 'blink'; this.enter(this.lastMove); return; } // a pillar is for catching your breath, not for staying behind
    this.choose(['petals', 'petals', 'spiral', 'spin', 'spin', 'stare', 'storm', 'blink']);
  }
  rage(dt, player) {
    if (this.at(0, 0)) { this.api.sound('shriek'); this.api.announce('IT SEES EVERYTHING'); for (const l of this.lenses) l.health = l.most; }
    this.face(player, dt, 6); this.api.shake(0.45); this.lid = 1; this.spread = 1 + Math.sin(clamp(this.clock / 1.8, 0, 1) * Math.PI) * 0.7;
    if (this.clock > 1.8) { this.spread = 1; this.lastMove = 'spin'; this.enter('spin'); }
  }

  // ---------- Attacks ----------
  /** Rings of bullets that open up like a flower on their way to you. Stand between two of them. */
  petals(dt, player, footing) {
    this.hover(player, footing, dt, 0.8); this.face(player, dt, 3);
    if (this.at(0, 0)) { this.api.sound('gulp', this); this.sent = 0; }
    const most = 4 + Math.min(3, this.level - 1) + (this.enraged ? 2 : 0);
    if (this.sent < most && this.clock > 0.7 + this.sent * 0.55) {
      const n = this.sent++, l = this.facing, s = unit(l.z, 0, -l.x), u = { x: l.y * s.z, y: l.z * s.x - l.x * s.z, z: -l.y * s.x };
      const from = { x: this.x + l.x * R, y: this.y + l.y * R, z: this.z + l.z * R };
      for (const [count, wide] of [[14, 0.36], [8, 0.17]]) for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU + n * 0.22, c = Math.cos(a) * wide, v = Math.sin(a) * wide;
        this.shoot(from, unit(l.x + s.x * c + u.x * v, l.y + u.y * v, l.z + s.z * c + u.z * v), 15 * Math.min(1.25, this.tempoBase), 7);
      }
      if (n % 2) this.shoot(from, l, 18, 7);
      this.api.sound('bloom', this);
    }
    if (this.clock > 0.7 + most * 0.55 + 0.3) this.enter('drift');
  }
  /** Comes down to your height and turns, spraying. Walk round with the gaps. */
  spiral(dt, player, footing) {
    const wind = 0.9, time = 3.6;
    this.float(this.x * 0.7, footing.y + 5.2, this.z * 0.7, 2.5, dt); this.face(player, dt, 2);
    if (this.at(0, 0)) { this.api.sound('whirr'); this.sent = 0; this.arm = Math.random() * TAU; this.way = Math.random() < 0.5 ? 1 : -1; }
    if (this.clock > wind && this.clock < wind + time && this.clock > wind + this.sent * 0.13) {
      this.sent++; this.arm += this.way * 0.15;
      const arms = this.enraged ? 6 : 4 + (this.level > 2 ? 1 : 0), y = footing.y + 1;
      for (let i = 0; i < arms; i++) { const a = this.arm + (i / arms) * TAU, d = { x: Math.sin(a), y: 0, z: Math.cos(a) }; this.shoot({ x: this.x + d.x * 3, y, z: this.z + d.z * 3 }, d, 12.5, 7, 4.5); }
      if (this.sent % 2) this.api.sound('pip', this);
    }
    if (this.clock > wind + time + 0.4) this.enter('drift');
  }
  /** Beams like the spokes of a wheel, sweeping the terraces. Jump the low ones, slide under the high ones. */
  spin(dt, player, footing) {
    this.float(0, 7, 0, 3, dt); this.face(player, dt, 2);
    const { warn, time } = SPOKE;
    if (this.at(0, 0)) {
      this.api.sound('alarm');
      const n = this.enraged ? 5 : 3 + (this.level > 2 ? 1 : 0), away = Math.atan2(player.x, player.z) + Math.PI / n;
      this.spokes = Array.from({ length: n }, (_, i) => ({ angle: away + (i / n) * TAU, high: (this.enraged || this.level > 1) && i % 2 ? 1 : 0, live: false }));
      this.way = Math.random() < 0.5 ? 1 : -1; this.sent = 0;
    }
    if (this.at(1, warn)) { this.api.sound('beam'); for (const s of this.spokes) s.live = true; }
    if (this.mad(3) && this.at(2, warn + time * 0.55)) { this.way *= -1; this.api.sound('glint', this); }
    const speed = clamp((this.clock - warn) * 1.2, 0, 0.8) * this.way;
    for (const s of this.spokes) s.angle += speed * dt * this.tempo;
    if (this.clock > warn && this.clock > warn + this.sent * 0.6) { this.sent++; if (Math.abs(footing.y) > 1.5) this.strike(footing.x, footing.z, footing, 0.8 / this.tempo, 3.4, 13); } // out of reach of the beams, so lightning it is
    if (this.clock > warn + time) { this.spokes = []; this.enter('drift'); }
  }
  /** Looks at you until you wish it wouldn't. Pillars stop it. */
  stare(dt, player, footing) {
    const { warn, lock, fire } = GAZE;
    this.hover(player, footing, dt, this.clock < lock ? 1.2 : 0.2);
    if (this.at(0, 0)) { this.api.sound('charge', this); this.gaze = { live: false }; }
    if (this.clock < lock) this.face(player, dt, 7);
    else if (this.clock > warn) this.face(player, dt, 0.24 * this.tempo);
    if (this.at(1, warn)) { this.gaze.live = true; this.api.sound('beam'); }
    if (this.gaze?.live) this.api.shake(0.3);
    if (this.clock > warn + fire) {
      this.gaze = null;
      if (this.mad(3) && !this.again) { this.again = true; this.enter('stare'); } else { this.again = false; this.enter('drift'); }
    }
  }
  /** Lightning, where you are and where you are going. */
  storm(dt, player, footing) {
    this.hover(player, footing, dt, 1); this.face(player, dt, 4);
    if (this.at(0, 0)) { this.api.sound('glint'); this.sent = 0; }
    const most = 7 + Math.min(4, this.level) + (this.enraged ? 5 : 0), time = 0.85 / this.tempoBase;
    if (this.sent < most && this.clock > 0.5 + this.sent * 0.36) {
      const n = this.sent++, lead = n % 3 === 1 ? time : 0;
      this.strike(footing.x + player.vx * lead, footing.z + player.vz * lead, footing, time, 3.4, 14);
      if (this.enraged || this.level > 1) { const a = Math.random() * TAU, r = 6 + Math.random() * 8; this.strike(footing.x + Math.cos(a) * r, footing.z + Math.sin(a) * r, footing, time * 1.2, 3.4, 14); }
    }
    if (this.clock > 0.5 + most * 0.36 + 0.5) this.enter('drift');
  }
  /** Shuts, and opens somewhere else. */
  blink(dt, player, footing) {
    if (this.clock < 0.35) { this.lid = clamp(1 - this.clock / 0.25, 0, 1); return; }
    if (this.at(0, 0.35)) {
      this.api.sound('blink', this); this.api.burst(this, 30, 14, 2); this.hidden = true;
      let best = this, d = -99;
      for (let i = 0; i < 6; i++) { const a = Math.random() * TAU, r = Math.random() * RANGE, p = { x: Math.cos(a) * r, z: Math.sin(a) * r }, far = Math.min(flat(p, player), 20) + Math.min(flat(p, this), 12) - (this.blocked({ ...p, y: footing.y + 6 }, player) ? 20 : 0); if (far > d) { best = p; d = far; } }
      this.next = { x: best.x, y: footing.y + 6, z: best.z };
      this.api.burst(this.next, 14, 9, 1.4); this.api.sound('charge', this.next);
    }
    if (this.at(1, 0.95)) {
      Object.assign(this, this.next, { hidden: false }); this.lid = 1; this.settle(0);
      this.face(player, 1, 9); this.api.sound('blink', this); this.api.burst(this, 30, 16, 2);
      const n = 18 + (this.enraged ? 8 : 0), dy = (player.y + 0.9 - this.y) / Math.max(8, flat(this, player));
      for (let i = 0; i < n; i++) { const a = this.yaw + ((i + 0.5) / n) * TAU; this.shoot(this, unit(Math.sin(a), dy, Math.cos(a)), 16, 7); }
    }
    if (this.clock > 1.35) this.enter('drift');
  }
  /** Every lens is gone. It drops out of the air and thrashes about until new ones grow. */
  blind(dt, player) {
    const time = Math.max(3, 4.4 - (this.level - 1) * 0.45);
    if (this.at(0, 0)) { this.api.sound('screech'); this.api.announce('BLINDED'); this.sent = 0; this.spread = 0; }
    this.float(clamp(this.x, -5, 5), R - 0.3 + (this.clock > time - 0.7 ? 6 : 0), clamp(this.z, -5, 5), this.clock > time - 0.7 ? 3 : 5, dt);
    this.yaw += dt * 5 * Math.sin(this.clock * 3.1); this.pitch = Math.sin(this.clock * 7) * 0.4; this.lid = 1;
    if (this.at(1, 0.5)) { this.api.sound('slam', this); this.api.shake(0.9); this.ripple({ x: this.x, y: 0, z: this.z }, 15, 11, 36, 5); }
    if (this.clock > 0.8 && this.clock < time - 0.6 && this.clock > 0.8 + this.sent * 0.12) {
      const a = Math.random() * TAU; this.sent++;
      this.shoot({ x: this.x + Math.sin(a) * R, y: 1.2, z: this.z + Math.cos(a) * R }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 13, 7, 4);
      if (this.sent % 3 === 0) this.api.sound('spit', this);
    }
    if (this.clock > time) {
      this.lenses.forEach((l, i) => { l.most *= 1.4; if (i < (this.mad(2) ? 6 : 4)) l.health = l.most; });
      this.enter('regrow');
    }
  }
  regrow(dt, player, footing) { this.hover(player, footing, dt, 3); this.face(player, dt, 4); this.spread = Math.min(1, this.clock / 0.7); if (this.at(0, 0)) this.api.sound('guardUp', this); if (this.clock > 0.8) { this.spread = 1; this.enter('drift'); } }
  dying(dt) {
    this.api.shake(0.5); this.gaze = null; this.spokes = []; this.hidden = false;
    this.yaw += dt * (3 + this.clock * 3); this.pitch = Math.sin(this.clock * 11) * 0.7; this.lid = 0.5 + 0.5 * Math.sin(this.clock * 23);
    if (Math.floor(this.clock * 6) > this.did) { this.did++; const u = unit(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5); this.api.explosion({ x: this.x + u.x * R, y: this.y + u.y * R, z: this.z + u.z * R }, 4, null, { damage: 0 }); }
    this.y += (this.clock < 3 ? 3 : -26 * (this.clock - 3)) * dt; this.spread += dt * 0.6;
    for (const l of this.lenses) l.health = 0;
    if (this.clock > 5) { this.enter('gone'); this.hidden = true; this.api.bossDone(); }
  }

  // ---------- What hits this player ----------
  /** Is there something between this place and somebody's chest? */
  blocked(from, player) { const x = player.x - from.x, y = player.y + 0.9 - from.y, z = player.z - from.z, d = Math.hypot(x, y, z); return this.reach(from, unit(x, y, z), d) < d; }
  /** How far a beam goes before something solid stops it. */
  reach(from, dir, most) { return raycast(this.map.solids, from, dir, most)?.t ?? most; }
  carry(dt, player) {
    super.carry(dt, player);
    this.measure();
  }
  /** How long every beam is right now. */
  measure() {
    if (this.gaze) this.gaze.length = this.reach(this, this.facing, GAZE.reach);
    for (const s of this.spokes) s.length = this.reach({ x: 0, y: s.high > 0.5 ? SPOKE.high : SPOKE.low, z: 0 }, { x: Math.sin(s.angle), y: 0, z: Math.cos(s.angle) }, 60);
  }
  harm(dt, player, footing) {
    super.harm(dt, player, footing);
    this.touchWait -= dt; this.burnWait = (this.burnWait ?? 0) - dt;
    if (this.burnWait > 0) return;
    const g = this.gaze;
    if (g?.live) {
      const l = this.facing, along = clamp((player.x - this.x) * l.x + (player.y + 0.9 - this.y) * l.y + (player.z - this.z) * l.z, 0, g.length ?? 0);
      if (apart(player, { x: this.x + l.x * along, y: this.y + l.y * along, z: this.z + l.z * along }) < GAZE.width + 0.35) { this.burnWait = 0.3; this.api.hurt(10 * this.power, this, { burn: true, how: 'gaze' }); }
    }
    for (const s of this.spokes) {
      if (!s.live) continue;
      const d = Math.hypot(player.x, player.z), off = Math.abs(gap(Math.atan2(player.x, player.z), s.angle)) * d, y = s.high > 0.5 ? SPOKE.high : SPOKE.low;
      if (d > (s.length ?? 0) || d < 2 || off > 0.7 || player.y > y + 0.25 || player.y + player.height < y - 0.25) continue;
      this.burnWait = 0.6; this.api.hurt(14 * this.power, { x: player.x - Math.cos(s.angle) * this.way, z: player.z + Math.sin(s.angle) * this.way }, { shove: 6, how: 'beam' });
      return;
    }
  }
  bump(dt, player) {
    if (!this.alive || this.hidden) return;
    if (Math.hypot(player.x - this.x, player.y + 0.9 - this.y, player.z - this.z) < R + 0.7) this.thrown(player, this, this.state === 'intro' ? 0 : 32, 19, 9);
  }

  // ---------- Being shot ----------
  hit(o, d, far) {
    if (!this.alive || this.hidden || this.state === 'intro') return null;
    const l = this.facing, t = raySphere(o, d, this, R);
    let best = null;
    if (t !== null && t < far) { // only the pupil is soft
      const front = ((o.x + d.x * t - this.x) * l.x + (o.y + d.y * t - this.y) * l.y + (o.z + d.z * t - this.z) * l.z) / R;
      best = { t, target: this, crit: this.lid > 0.4 && front > 0.8, blocked: false };
    }
    for (const n of this.lenses) if (n.health > 0) { const k = raySphere(o, d, n, 1.6); if (k !== null && k < (best?.t ?? far)) best = { t: k, target: n, crit: true, blocked: false }; }
    return best;
  }
  /** Returns true when this finished it off. part: a lens. */
  damage(amount, part) {
    if (!this.alive) return false;
    if (this.state === 'blind') amount *= 1.6;
    this.health = Math.max(0, this.health - amount);
    if (part?.health > 0) { part.health -= amount; part.flash = 0.1; if (part.health <= 0) { this.api.pop(part, 2.5); this.api.sound('jarBreak', part); } } else this.flash = 0.1;
    if (this.health > 0) return false;
    this.dies(); this.gaze = null; this.spokes = []; this.hidden = false;
    return true;
  }
  // ---------- For players on other computers ----------
  pack() {
    const { state, clock, x, y, z, yaw, pitch, lid, hidden, orbit, spread, enraged, health, maxHealth, way = 1, gaze: g } = this;
    return { state, clock, x, y, z, yaw, pitch, lid, hidden, orbit, spread, enraged, health, maxHealth, way, hot: this.flash > 0, gaze: g && { live: g.live }, spokes: this.spokes.map(({ angle, high, live }) => ({ angle, high, live })), lenses: this.lenses.map((l) => [...list(l), l.health > 0 ? 1 : 0, l.flash > 0 ? 1 : 0]) };
  }
  unpack({ hot, lenses, ...rest }) {
    if (rest.state === 'dying' && this.alive) { this.alive = false; this.wipe(); }
    Object.assign(this, rest, { flash: hot ? 0.1 : 0 });
    this.measure();
    this.lenses.forEach((l, i) => Object.assign(l, spot(lenses[i]), { health: lenses[i][3] > 0.5 ? 1 : 0, flash: lenses[i][4] ? 0.1 : 0 }));
  }
  /** Names for its parts, so two computers can mean the same one. */
  nameOf(part) { const n = this.lenses.indexOf(part); return n >= 0 ? `l${n}` : ''; }
  part(name) { return this.lenses[name.slice(1)] ?? this; }
  /** For its picture in the Index. */
  pose() { Object.assign(this, { x: 0, y: 0, z: 0, yaw: 0.25, pitch: 0, lid: 0.85, spread: 1, state: 'drift', clock: 0.2 }); this.settle(0.4); }
}
