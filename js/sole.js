// The Toelicker's soul. It turns out to be a foot. No graphics in here; see solemodel.js for its looks.
// It stands on its heel and looks at you with the face on its sole, and that is the good part: when it leans
// forward, it is about to land on you. Punch the kick and it stubs its toe.
import { raySphere } from './world.js';
import { clamp, ease, flat, gap, mix, unit } from './boss.js';
import { Ordeal } from './ordeal.js';
import { FLOOR } from './stomach.js';
import { markFor } from './entrances.js';

const HEALTH = 5000;
const MIGHT = 0.95;            // you have already been through a whole fight
export const LONG = 11;        // from heel to toe
export const EYES = { y: 7, z: 1.4, r: 2.1 };
const BODY = [1.4, 3.6, 5.8, 8, 10];   // along the foot, from the heel up
export const STOMP = { up: 0.5, hang: 0.3, down: 0.16, rest: 0.22, r: 5.6 };
export const KICK = { wind: 0.62, go: 0.34, rest: 0.42, parry: 0.14, far: 20 };
export const TWIRL = { wind: 0.7, time: 4.2, high: 1.7 }; // jump over it
const PIGS = ['THIS LITTLE PIGGY WENT TO MARKET', 'THIS LITTLE PIGGY IS COMING FOR YOU'];

export class Sole extends Ordeal {
  constructor(level, map, nav, api, player) {
    super(level, map, nav, api, HEALTH);
    this.power *= MIGHT;
    this.parts = [0.5]; this.quick = 1.08; this.tread = 0; // tread: when the other foot comes down again
    this.x = 0; this.y = -14; this.z = 0; const from = map?.spawns?.length ? markFor(map, this) : player; this.yaw = Math.atan2(from.x, from.z);
    this.tilt = 0;              // 0: standing on its heel, looking at you. 1: flat on the ground
    this.squash = 0; this.lids = 0; this.toes = 0; this.fade = 0;
    this.other = { on: 0, x: 0, y: 30, z: 0, yaw: 0, tilt: 1 }; // the other one
    this.sent = 0; this.lead = this;
    this.enter('intro');
  }
  get turning() { return ['drops']; }
  /** Turns a spot on a foot into a spot in the world: y runs from heel to toe, z out of the sole. */
  place(p, foot = this) {
    const a = (foot.tilt * Math.PI) / 2, y = p.y * Math.cos(a) - p.z * Math.sin(a) + 1.5 * foot.tilt, z = p.y * Math.sin(a) + p.z * Math.cos(a), s = Math.sin(foot.yaw), c = Math.cos(foot.yaw);
    return { x: foot.x + p.x * c + z * s, y: foot.y + y, z: foot.z + z * c - p.x * s };
  }
  centre() { return this.place({ x: 0, y: EYES.y, z: 0.6 }); }
  think(dt, player, footing) {
    super.think(dt, player, footing);
    if (!this.alive) return;
    const o = this.other;
    if (this.stage && this.state !== 'drops' && !(this.state === 'stomp' && this.lead === o)) { // it hops along on the other side of you
      const l = flat(this, player) || 1, x = player.x + ((player.x - this.x) / l) * 12, z = player.z + ((player.z - this.z) / l) * 12, k = Math.min(1, FLOOR / (Math.hypot(x, z) || 1));
      o.x = this.near(o.x, x * k, 1.2, dt); o.z = this.near(o.z, z * k, 1.2, dt); o.y = this.near(o.y, Math.abs(Math.sin(this.time * 5)) * 1.2, 9, dt); o.tilt = this.near(o.tilt, 0.12, 6, dt);
      if ((this.tread -= dt * this.tempo) <= 0) { this.tread = 2.6; if (this.state !== 'stomp') { this.api.sound('landHard', o); this.ripple({ x: o.x, y: 0, z: o.z }, 13, 9, 16, 3, 1); } } // and it won't let you stand still
      o.yaw += clamp(gap(o.yaw, Math.atan2(player.x - o.x, player.z - o.z)), -4 * dt, 4 * dt);
    }
  }
  turn(player, dt, rate, foot = this) { foot.yaw += clamp(gap(foot.yaw, Math.atan2(player.x - foot.x, player.z - foot.z)), -rate * dt, rate * dt); }
  go(x, z, speed, dt, stay = 0) {
    const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz) || 1, most = clamp(d - stay, 0, speed * dt), nx = this.x + (dx / d) * most, nz = this.z + (dz / d) * most, l = Math.hypot(nx, nz), k = l > FLOOR ? FLOOR / l : 1;
    this.x = nx * k; this.z = nz * k;
  }
  /** Back on its heel. */
  stand(dt) { this.tilt = this.near(this.tilt, 0, 9, dt); this.y = this.near(this.y, 0, 12, dt); this.squash = this.near(this.squash, 0, 8, dt); }

  // ---------- Coming and going ----------
  /** Five little lights come up out of the acid. They are toes. */
  intro(dt) {
    const c = this.clock;
    this.y = mix(-14, 0, ease(clamp((c - 0.8) / 2.6, 0, 1))); this.fade = 1;
    this.lids = c > 4 ? 1 : 0; this.toes = c > 5.6 && c < 6.8 ? 1 : 0;
    if (this.at(0, 0.3)) this.api.sound('gurgle');
    if (this.at(1, 4)) this.api.sound('glint', this);
    if (this.at(2, 5.6)) { this.api.sound('shriek'); this.api.shake(0.7); }
    if (c > 5.6) this.api.shake(0.3);
    if (c > 7) this.enter('hop');
  }
  /** Hops over to you, looking hurt. */
  hop(dt, player) {
    this.lids = 1; this.turn(player, dt, 6); this.tilt = this.near(this.tilt, 0, 9, dt);
    const beat = this.clock * 2.6, k = beat % 1;
    this.y = Math.sin(k * Math.PI) * 1.6; this.squash = k < 0.15 ? -0.12 : 0.05; this.go(player.x, player.z, 13 * this.tempoBase, dt, 9);
    if (Math.floor(beat) > this.did) { this.did = Math.floor(beat); this.api.sound('landHard', this); if (this.stage || this.mad(3)) this.ripple({ x: this.x, y: 0, z: this.z }, 12, 8, 11, 2); }
    if (this.clock < this.breather(0.8)) return;
    if (this.turns('drops')) return;
    this.choose(['stomp', 'stomp', 'kick', 'kick', 'piggy', 'twirl', 'prints']);
  }
  /** You were waiting for it. */
  drops(dt, player) {
    const o = this.other;
    this.stand(dt); this.turn(player, dt, 5);
    if (this.at(0, 0)) { this.wipe(); this.api.sound('gong'); this.api.announce('THE OTHER SHOE DROPS'); const l = Math.hypot(player.x, player.z) || 1; Object.assign(o, { on: 1, tilt: 1, y: 46, x: (-player.x / l) * 8, z: (-player.z / l) * 8, yaw: this.yaw }); this.api.warn({ x: o.x, y: 0, z: o.z }, 9, 1.5 / this.tempo); }
    o.y = 46 * (1 - clamp(this.clock / 1.5, 0, 1) ** 2);
    if (this.at(1, 1.5)) { this.api.sound('slam', o); this.api.shake(1.3); this.api.explosion({ x: o.x, y: 0, z: o.z }, 9, null, { damage: 30 * this.power, quiet: true, how: 'othershoe' }); for (const v of [20, 13]) this.ripple({ x: o.x, y: 0, z: o.z }, v, 13, 50, 5); }
    if (this.clock > 2.1) { this.quick = 1.22; this.lastMove = 'stomp'; this.enter('stomp'); }
  }
  /** Every foot has a weak spot. */
  dazed(dt) {
    if (this.at(0, 0)) { this.api.announce('STUBBED ITS TOE'); this.wipe(); }
    this.tilt = this.near(this.tilt, -0.12, 6, dt); this.y = Math.abs(Math.sin(this.clock * 9)) * 1.2; this.lids = 0.4; this.toes = 1;
    if (!this.dazedFor()) { this.toes = 0; this.enter('hop'); }
  }

  // ---------- Attacks ----------
  /** Left, right, left. Every one sends a wave through the whole stomach. */
  stomp(dt, player, footing) {
    const { up, hang, down, rest, r } = STOMP, every = up + hang + down + rest, most = 3 + this.stage * 3 + Math.min(2, this.level - 1), t = this.clock - this.sent * every;
    if (this.at(0, 0)) { this.sent = 0; this.lead = this; this.goal = null; this.start(); return; }
    const f = this.lead;
    if (t < up + hang * 0.4) {
      const lead = this.sent % 2 ? 0.5 : 0.2, s = Math.sin(f.yaw), c = Math.cos(f.yaw);
      this.turn(player, dt, 6, f);
      this.goal = { x: footing.x + player.vx * lead, y: footing.y, z: footing.z + player.vz * lead }; // where the middle of it comes down
      const k = ease(clamp(t / up, 0, 1)), l = Math.hypot(this.goal.x, this.goal.z), most2 = l > FLOOR + 14 ? (FLOOR + 14) / l : 1;
      f.x = mix(this.from.x, this.goal.x * most2 - s * LONG * 0.45, k); f.z = mix(this.from.z, this.goal.z * most2 - c * LONG * 0.45, k); f.y = mix(this.from.y, this.goal.y + 13, k); f.tilt = mix(this.from.tilt, 1, k);
    } else if (this.at(1 + this.sent * 2, this.sent * every + up + hang * 0.4)) { this.api.warn(this.goal, r, (hang * 0.6 + down) / this.tempo); this.api.sound('swoosh', f); this.top = f.y; }
    if (t > up + hang) f.y = mix(this.top ?? 13, this.goal.y, clamp((t - up - hang) / down, 0, 1) ** 2);
    if (this.at(2 + this.sent * 2, this.sent * every + up + hang + down)) {
      this.api.sound('slam', f); this.api.shake(0.9); if (f === this) this.squash = -0.2;
      this.api.explosion(this.goal, r, null, { damage: 30 * this.power, quiet: true, how: 'stomp' });
      this.ripple(this.goal, 18, 13, 50, 4, 1); if (this.level > 3) this.ripple(this.goal, 12, 13, 40, 3, 1);
    }
    if (t < every) return;
    if (++this.sent >= most) { this.lead = this; this.enter('hop'); return; }
    this.lead = this.stage && f === this ? this.other : this; this.start();
  }
  start() { const { x, y, z, tilt } = this.lead; this.from = { x, y, z, tilt }; }
  /** Straight through you, toes first. Punch it. */
  kick(dt, player) {
    const { wind, go, rest, parry, far } = KICK, every = wind + go + rest, most = 3 + this.stage + (this.level > 2 ? 1 : 0), t = this.clock - this.sent * every;
    if (this.at(0, 0)) this.sent = 0;
    if (t < wind) { // leans back, and slides
      this.turn(player, dt, 9); this.tilt = this.near(this.tilt, -0.32, 10, dt); this.y = this.near(this.y, clamp(player.y, 0, 7), 7, dt); this.toes = 1;
      this.go(player.x, player.z, 15, dt, 12);
      if (this.at(1 + this.sent * 2, this.sent * every + wind - parry)) { this.api.sound('glint', this); const d = Math.min(far, flat(this, player) + 7); this.dash = { x: Math.sin(this.yaw) * d, z: Math.cos(this.yaw) * d }; }
    } else if (t < wind + go) {
      if (this.at(2 + this.sent * 2, this.sent * every + wind)) this.api.sound('slice', this);
      this.tilt = this.near(this.tilt, 0.55, 22, dt); this.toes = 0; this.x += (this.dash.x / go) * dt * this.tempo; this.z += (this.dash.z / go) * dt * this.tempo;
    } else { this.stand(dt); const l = Math.hypot(this.x, this.z); if (l > FLOOR) { this.x *= FLOOR / l; this.z *= FLOOR / l; } }
    if (t > every && ++this.sent >= most) this.enter('hop');
  }
  get kicking() { const t = this.clock - this.sent * (KICK.wind + KICK.go + KICK.rest); return this.state === 'kick' && t > KICK.wind && t < KICK.wind + KICK.go; }
  get blow() {
    const t = this.clock - this.sent * (KICK.wind + KICK.go + KICK.rest);
    return this.state === 'kick' && t > KICK.wind - KICK.parry && t < KICK.wind + KICK.go ? { ...this.place({ x: 0, y: 5, z: 1 }), reach: 9 } : null;
  }
  /** Toe by toe. */
  piggy(dt, player) {
    this.stand(dt); this.turn(player, dt, 5); this.toes = 1;
    if (this.at(0, 0)) { this.sent = 0; this.api.sound('gag', this); this.api.announce(PIGS[this.stage]); }
    const most = 5 + this.stage * 5, every = 0.36;
    if (this.sent < most && this.clock > 0.7 + this.sent * every) {
      const n = this.sent++, toe = this.place({ x: 2.2 - (n % 5) * 1.1, y: LONG + 0.5, z: 0.6 }), x = player.x + (n % 2 ? player.vx * 0.5 : 0), z = player.z + (n % 2 ? player.vz * 0.5 : 0), a = Math.atan2(x - toe.x, z - toe.z), d = Math.hypot(x - toe.x, z - toe.z), dy = player.y + 0.9 - toe.y, count = n % 2 ? 8 : 9;
      for (let i = 0; i < count; i++) { const b = a + (i / (count - 1) - 0.5) * 1.1; this.shoot(toe, unit(Math.sin(b) * d, dy, Math.cos(b) * d), 23, 10); }
      this.api.sound('spit', toe);
    }
    if (this.clock > 0.7 + most * every + 0.2) { this.toes = 0; this.enter('hop'); }
  }
  /** Round and round on its heel. */
  twirl(dt, player) {
    if (this.at(0, 0)) { this.api.sound('whirr', this); this.api.announce('TWINKLE TOES'); this.way = Math.random() < 0.5 ? 1 : -1; this.sent = 0; }
    this.tilt = this.near(this.tilt, 1, 7, dt); this.y = this.near(this.y, 0, 7, dt);
    const on = clamp((this.clock - TWIRL.wind) * 2, 0, 1);
    this.yaw += this.way * dt * this.tempo * mix(1, 4.4, on); this.go(player.x, player.z, 7.5 * on * this.tempoBase, dt, 1);
    if (on && this.clock > TWIRL.wind + this.sent * 0.11) {
      const n = this.sent++, a = this.yaw; if (n % 3 === 0) this.api.sound('pip', this);
      for (const b of this.stage ? [a, a + Math.PI] : [a]) this.shoot({ x: this.x + Math.sin(b) * LONG, y: 1, z: this.z + Math.cos(b) * LONG }, { x: Math.sin(b), y: 0, z: Math.cos(b) }, 15, 9, 4);
    }
    if (this.clock > TWIRL.wind + TWIRL.time) this.enter('hop');
  }
  get twirling() { return this.state === 'twirl' && this.clock > TWIRL.wind; }
  /** Somebody very big and not quite there walks right over you. */
  prints(dt, player, footing) {
    this.stand(dt); this.turn(player, dt, 6);
    if (this.at(0, 0)) { this.sent = 0; this.api.sound('alarm'); this.api.announce('WALK ALL OVER YOU'); }
    const most = 12 + this.stage * 6, time = 0.66;
    if (this.sent < most && this.clock > 0.5 + this.sent * 0.22) {
      const n = this.sent++, lead = [0, 0.4, 0.8][n % 3] * time * 1.3, l = Math.hypot(player.vx, player.vz) || 1, side = (n % 2 ? 1 : -1) * 1.6;
      this.strike(footing.x + player.vx * lead + (player.vz / l) * side, footing.z + player.vz * lead - (player.vx / l) * side, footing, time, 3.6, 19);
    }
    if (this.clock > 0.5 + most * 0.22 + 0.2) this.enter('hop');
  }
  /** It lets go. */
  dying(dt) {
    const c = this.clock;
    this.other.on = Math.max(0, this.other.on - dt); this.toes = 1; this.lids = c < 2 ? 0.4 : 0;
    this.tilt = this.near(this.tilt, 0, 4, dt); this.yaw += dt * (c < 2 ? 0 : c * 1.5); this.y = this.near(this.y, c < 2 ? 0 : 60, c < 2 ? 6 : 0.35, dt); this.fade = clamp(1 - (c - 2.6) / 2.2, 0, 1);
    if (c < 2) this.api.shake(0.4);
    if (Math.floor(c * 5) > this.did) { this.did++; this.api.burst(this.place({ x: (Math.random() - 0.5) * 5, y: Math.random() * LONG, z: 0 }), 12, 8, 2); if (this.did === 10) this.api.sound('bloom', this); }
    if (c > 5) { this.enter('gone'); this.api.bossDone(); }
  }

  // ---------- What hits this player ----------
  /** Is any of this foot against the player? */
  touches(player, foot, more = 0.55) { return BODY.some((y) => { const c = this.place({ x: 0, y, z: 0 }, foot); return Math.hypot(player.x - c.x, player.y + 0.9 - c.y, player.z - c.z) < 2 + more; }); }
  bump(dt, player) {
    this.touchWait -= dt; // even a dead one keeps count
    if (!this.alive) return;
    if (this.twirling) { // low enough to jump
      const d = flat(this, player), off = Math.abs(gap(this.yaw, Math.atan2(player.x - this.x, player.z - this.z))) * d;
      if (d < LONG + 1 && off < 2.6 && player.y < this.y + TWIRL.high && player.y > this.y - 2) this.thrown(player, this, 26, 18, 9);
      return;
    }
    if (this.kicking && this.spared > 0) return;
    if (this.touches(player, this, this.kicking ? 1.1 : 0.55)) { this.thrown(player, this, this.state === 'intro' || this.state === 'dazed' ? 0 : this.kicking ? 32 : 24, this.kicking ? 24 : 17, 9); return; }
    if (this.other.on && this.touches(player, this.other)) this.thrown(player, this.other, 20, 17, 8);
  }

  // ---------- Being shot ----------
  hit(o, d, far) {
    if (!this.alive || this.state === 'intro') return null;
    let best = null;
    const test = (c, r, crit) => { const t = raySphere(o, d, c, r); if (t !== null && t < (best?.t ?? far)) best = { t, target: this, crit, blocked: false }; };
    if (this.tilt < 0.7) test(this.place({ x: 0, y: EYES.y, z: EYES.z }), EYES.r, true); // its face
    for (const y of BODY) test(this.place({ x: 0, y, z: 0 }), 2.1, false);
    if (this.other.on) for (const y of BODY) test(this.place({ x: 0, y, z: 0 }, this.other), 2.1, false);
    return best;
  }
  // ---------- For players on other computers ----------
  pack() {
    const { state, clock, stage, sent, x, y, z, yaw, tilt, squash, lids, toes, fade, enraged, health, maxHealth, other } = this;
    return { state, clock, stage, sent, x, y, z, yaw, tilt, squash, lids, toes, fade, enraged, health, maxHealth, hot: this.flash > 0, other: { ...other } };
  }
  unpack({ hot, stage, sent, other, ...rest }) {
    if (rest.state === 'dying' && this.alive) { this.alive = false; this.wipe(); }
    Object.assign(this, rest, { stage: Math.floor(stage), sent: Math.floor(sent), flash: hot ? 0.1 : 0 });
    Object.assign(this.other, other);
  }
  nameOf() { return ''; }
  part() { return this; }
  /** For its picture. */
  pose() { Object.assign(this, { x: 0, y: 0, z: 0, yaw: 0.25, tilt: 0, lids: 1, fade: 1, state: 'hop', clock: 0.2 }); }
}
