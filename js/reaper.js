// The Reaper: a very tall hood with a very full diary. No graphics in here; see reapermodel.js for his looks.
// He keeps coming towards you, so there is never a quiet corner. Punch the scythe as it lands and he drops his guard.
import { raySphere, raycast } from './world.js';
import { TAU, apart, clamp, ease, flat, gap, mix, unit } from './boss.js';
import { Ordeal } from './ordeal.js';
import { HALF } from './graveyard.js';
import { markFor } from './entrances.js';
import { Landlord } from './landlord.js';
import { Overseer } from './overseer.js';

const HEALTH = 9000;
const MIGHT = 0.85;          // he never leaves you alone, so every single thing hurts a little less
const EDGE = HALF - 3;
const SIZES = [1, 1.1, 1.45];         // how big he is in each part of the fight
const GLIDE = [10, 13, 14];          // metres a second
export const SCYTHE = { back: 0.42, lash: 0.16, every: 0.82, reach: 11, wide: 1.25, low: 0.95, high: 1.3, parry: 0.13 }; // jump the low ones, slide under the high ones
export const FINGER = { aim: 0.6, lock: 0.24, live: 0.14, width: 0.75, reach: 90 };
export const LINE = { speed: 15, gap: 7, thick: 0.8, tall: 26, from: 40 }; // a deadline: a wall of light with one way through
const DIM = [0.25, 0.42, 0.6];         // how dark it gets in each part of the fight
export const DARK = { out: 1.7, back: 0.42, near: 8 }; // lights out: how long you stand in the dark, how long you have once he is there, and how far behind you that is
const THROW = { wind: 0.7, speed: 27, past: 11, r: 2, every: 0.55 };
const DEAD = { crowd: 3, chance: 0.08, health: 0.1, power: 0.65, wait: 9 }; // who he raises. chance: that it is a whole boss, at most once a fight
const LATE = { landlord: [Landlord, 'THE LATE LANDLORD'], overseer: [Overseer, 'THE LATE OVERSEER'] };
export const BODY = [{ y: 1.7, r: 1.2 }, { y: 3.3, r: 1.4 }, { y: 4.9, r: 1.5 }];
export const HEAD = { y: 6.7, r: 1.25 };

export class Reaper extends Ordeal {
  constructor(level, map, nav, api, player) {
    super(level, map, nav, api, HEALTH);
    this.power *= MIGHT;
    this.x = 0; this.y = 0; this.z = 0; this.size = 1; this.face = 0; this.lean = 0; this.neck = 0; this.beatWait = 0;
    const from = map?.spawns?.length ? markFor(map, this) : player; this.home = Math.atan2(from.x, from.z); this.yaw = this.home + Math.PI; // he has his back to you
    this.beams = [0, 1].map(() => ({ on: 0, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1, length: 0, t: 0 }));
    this.raised = null; this.woke = false; this.rest = 0; // a boss he dug up: { kind, body }
    this.lines = []; this.lash = 0; this.high = 0; this.blades = []; // his scythe, while it is in the air
    this.enter('intro');
  }
  get turning() { return ['overtime', 'serious']; }
  /** Turns a spot on his body into a spot in the world. */
  place(p) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), k = this.size; return { x: this.x + (p.x * c + p.z * s) * k, y: this.y + p.y * k, z: this.z + (p.z * c - p.x * s) * k }; }
  centre() { return this.place({ x: 0, y: HEAD.y, z: 0.2 }); }
  hand() { return this.place({ x: 1.9, y: 5, z: 2.6 }); }
  think(dt, player, footing) {
    super.think(dt, player, footing);
    if (!this.alive) return;
    this.rest -= dt;
    if (this.raised) { this.raised.body.crowd = this.crowd; this.raised.body.think(dt, player, footing); }
    this.sweep(dt);
    this.fly(dt);
    if (!['drop', 'intro'].includes(this.state)) this.y = this.near(this.y, clamp(footing.y, -1, 9), 6, dt); // he floats up and down to wherever you stand
    if (this.state !== 'point') for (const b of this.beams) b.on = 0;
    if (this.state !== 'reap') this.lash = 0;
  }
  wipe() { super.wipe(); this.lines = []; this.blades = []; this.hidden = false; for (const b of this.beams) b.on = 0; this.lash = 0; }
  turn(player, dt, rate) { this.yaw += clamp(gap(this.yaw, Math.atan2(player.x - this.x, player.z - this.z)), -rate * dt, rate * dt); }
  /** Heads for a place, but keeps this far from it. */
  go(p, speed, dt, stay = 0) {
    const dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz) || 1, most = clamp(d - stay, 0, speed * dt);
    this.x = clamp(this.x + (dx / d) * most, -EDGE, EDGE); this.z = clamp(this.z + (dz / d) * most, -EDGE, EDGE);
  }
  walk(player, dt, much = 1) { this.go(player, GLIDE[this.stage] * this.tempoBase * much, dt, 5.5 * this.size); }

  /** How dark it is, from 0 to 1. Every computer works this out for itself. */
  get gloom() {
    if (!this.alive) return Math.max(0, 0.5 - this.clock * 0.1);
    if (this.state === 'dark') return this.clock < DARK.out ? mix(DIM[this.stage], 1, ease(clamp(this.clock / 0.45, 0, 1))) : mix(1, DIM[this.stage], clamp((this.clock - DARK.out) / DARK.back, 0, 1));
    return DIM[this.stage];
  }

  // ---------- Coming and going ----------
  /** He stands at a grave with his back to you. He heard you. */
  intro(dt) {
    const c = this.clock;
    // His head comes all the way round, crack by crack. Only then the rest of him.
    const body = ease(clamp((c - 4) / 0.5, 0, 1)), cracks = [2.1, 2.4, 2.7].filter((t) => c > t).length;
    this.yaw = this.home + Math.PI * (1 - body); this.neck = Math.PI * (cracks / 3) * (1 - body);
    if (this.at(0, 0.5)) this.api.sound('whispers');
    for (const [n, t] of [[1, 2.1], [2, 2.4], [3, 2.7]]) if (this.at(n, t)) this.api.sound('bonecrack', this);
    if (this.at(4, 3.1)) { this.api.sound('heartbeat'); this.face = 1; }
    if (this.at(5, 5.6)) { this.api.sound('wail'); this.face = 2; }
    this.lean = 0.35 * ease(clamp((c - 4.4) / 0.9, 0, 1)) * (1 - ease(clamp((c - 6.4) / 0.5, 0, 1)));
    if (c > 5.6) this.api.shake(0.4);
    if (c > 7) { this.lean = 0; this.enter('glide'); }
  }
  /** Between two moves he comes over to you. */
  glide(dt, player, footing) {
    this.face = this.enraged ? 2 : 1; this.lean = this.near(this.lean, 0, 6, dt);
    this.turn(player, dt, 5); this.walk(player, dt);
    if ((this.mad(3) || this.stage) && this.at(0, 0.25)) this.fan(player, 5, 0.5);
    if (this.clock < this.breather(0.7)) return;
    if (this.turns(this.stage ? 'serious' : 'overtime')) return;
    const d = flat(this, player);
    if (d > 26 && this.lastMove !== 'drop') { this.lastMove = 'drop'; this.enter('drop'); return; } // nobody outruns him
    this.choose([...(d < 15 ? ['reap', 'reap'] : ['point', 'toss']), 'reap', 'drop', 'toss', 'point', 'souls', 'rites', ...(this.lines.length || this.bolts.length || this.raised ? [] : ['dark', 'dark']), ...(this.lines.length ? [] : ['deadline', 'deadline']), ...(this.rest <= 0 && this.api.minionsLeft() < 2 ? ['raise', 'raise', 'raise'] : [])]);
  }
  grow(k) { this.size = mix(SIZES[this.stage - 1], SIZES[this.stage], ease(clamp(k, 0, 1))); }
  /** He was supposed to be home an hour ago. */
  overtime(dt, player) {
    if (this.at(0, 0)) { this.wipe(); this.api.sound('gong'); this.api.announce('OVERTIME'); this.face = 2; }
    this.turn(player, dt, 4); this.api.shake(0.35); this.grow(this.clock / 1.2);
    if (this.clock > 1.6) { this.size = SIZES[1]; this.quick = 1.12; this.lastMove = 'deadline'; this.enter('deadline'); }
  }
  /** The hood comes off. */
  serious(dt, player) {
    if (this.at(0, 0)) { this.wipe(); this.api.announce('DEAD SERIOUS'); this.api.sound('wail'); this.face = 2; }
    this.turn(player, dt, 4); this.api.shake(0.6); this.grow((this.clock - 0.4) / 1.1);
    if (this.at(1, 1.5)) { this.api.sound('slam'); for (const v of [20, 12]) this.ripple(this, v, 14, 50, 4); }
    if (this.clock > 2) { this.size = SIZES[2]; this.quick = 1.2; this.lastMove = 'deadline'; this.enter('deadline'); }
  }
  /** You slapped his scythe away. Nobody has ever done that. */
  dazed(dt) {
    if (this.at(0, 0)) { this.api.announce('HOW RUDE'); this.wipe(); this.face = 3; }
    this.lean = this.near(this.lean, -0.35, 8, dt);
    if (!this.dazedFor()) this.enter('glide');
  }

  // ---------- Attacks ----------
  /** Low, high, low. He comes along with every cut. Punch it as it lands. */
  reap(dt, player) {
    if (this.at(0, 0)) { this.high = 0; this.sent = 0; }
    const most = 3 + this.stage + (this.level > 3 ? 1 : 0), t = this.clock - this.sent * SCYTHE.every;
    if (t < SCYTHE.back) {
      this.turn(player, dt, 8); this.lash = 0;
      this.go(player, 21 * this.tempoBase, dt, 5.5 * this.size);
      if (this.at(1 + this.sent * 2, this.sent * SCYTHE.every + SCYTHE.back - SCYTHE.parry)) this.api.sound('glint', this);
    } else if (t < SCYTHE.back + SCYTHE.lash) {
      this.lash = 1;
      if (this.at(2 + this.sent * 2, this.sent * SCYTHE.every + SCYTHE.back)) this.api.sound('slice', this);
    } else this.lash = 0;
    if (t > SCYTHE.every) { this.sent++; this.high = this.enraged ? Math.round(Math.random()) : this.sent % 2; if (this.sent >= most) this.enter('glide'); }
  }
  get blow() {
    const t = this.clock - (this.sent ?? 0) * SCYTHE.every, blade = this.blades.find((b) => b.out > 0.5);
    if (this.state === 'toss' && blade) return { x: blade.x, y: blade.y, z: blade.z, reach: 5 };
    if (this.state !== 'reap' || t < SCYTHE.back - SCYTHE.parry || t > SCYTHE.back + SCYTHE.lash) return null;
    return { ...this.place({ x: 0, y: 4, z: 0 }), reach: (SCYTHE.reach + 1.5) * this.size };
  }
  /** Gone in a puff of smoke. Look up. */
  drop(dt, player, footing) {
    const gone = 0.4, fall = 0.75, whole = gone + fall + 0.35;
    if (this.at(0, 0)) this.sent = 0;
    const t = this.clock - this.sent * whole;
    if (t < 0.12) { this.jump = null; return; }
    if (!this.jump) {
      const x = clamp(footing.x + player.vx * 0.5, -EDGE, EDGE), z = clamp(footing.z + player.vz * 0.5, -EDGE, EDGE), y = Math.max(-1, this.floor(x, z, footing.y + 1));
      this.api.sound('blink', this); this.api.burst(this.centre(), 26, 12, 2); this.hidden = true;
      this.jump = { x, y, z, landed: false }; this.api.warn(this.jump, 6.5 * this.size, (gone + fall - 0.12) / this.tempo);
    }
    const j = this.jump;
    if (t < gone) return;
    Object.assign(this, { x: j.x, z: j.z, hidden: false, y: j.y + 26 * (1 - clamp((t - gone) / fall, 0, 1) ** 2) }); this.turn(player, dt, 9);
    if (t < gone + fall) return;
    if (!j.landed) {
      j.landed = true; this.y = j.y;
      this.api.sound('slam', this); this.api.shake(1);
      this.api.explosion(j, 6.5 * this.size, null, { damage: 30 * this.power, quiet: true, how: 'jump' });
      this.ripple(j, 18, 13, 40, 4); if (this.stage || this.mad(3)) this.ripple(j, 11, 13, 32, 3);
    }
    if (t < whole) return;
    this.jump = null;
    if (++this.sent > this.stage) this.enter('glide');
  }
  /** Every light goes out and so does he. You hear your own heart. Then he is right behind you. */
  dark(dt, player) {
    if (this.at(0, 0)) { this.api.sound('whispers'); this.api.announce('LIGHTS OUT'); this.behind = null; }
    if (this.at(1, 0.4)) this.hidden = true;
    for (const [n, t] of [[2, 0.55], [3, 0.95], [4, 1.25], [5, 1.48]]) if (this.at(n, t)) this.api.sound('heartbeat');
    if (this.clock < DARK.out) { if (!this.hidden) this.turn(player, dt, 5); return; }
    if (!this.behind) { // on the other side of you from where he was
      const dx = player.x - this.x, dz = player.z - this.z, l = Math.hypot(dx, dz) || 1, spots = [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI].map((a) => { const s = Math.sin(a), c = Math.cos(a), far = DARK.near * this.size; return { x: player.x + ((dx * c + dz * s) / l) * far, z: player.z + ((dz * c - dx * s) / l) * far }; });
      this.behind = spots.find((p) => Math.abs(p.x) < EDGE && Math.abs(p.z) < EDGE) ?? spots.at(-1);
      Object.assign(this, { x: clamp(this.behind.x, -EDGE, EDGE), z: clamp(this.behind.z, -EDGE, EDGE), hidden: false, face: 2 }); this.yaw = Math.atan2(player.x - this.x, player.z - this.z);
      this.api.sound('breathing', this); this.api.sound('bonecrack', this);
    }
    if (this.clock > DARK.out + DARK.back) { this.lastMove = 'reap'; this.enter('reap'); }
  }
  /** He throws it, and it comes back. Two of them once he is working late, three when he is serious. */
  toss(dt, player) {
    if (this.at(0, 0)) { this.sent = 0; this.blades = []; this.api.sound('whirr', this); }
    this.turn(player, dt, 7); this.walk(player, dt, 0.35);
    const most = 2 + this.stage;
    if (this.sent < most && this.clock > THROW.wind + this.sent * THROW.every) {
      const from = this.hand(), lead = this.sent % 2 ? 0.55 : 0, x = player.x + player.vx * lead, y = player.y + 0.9, z = player.z + player.vz * lead, u = unit(x - from.x, y - from.y, z - from.z);
      this.sent++;
      this.blades.push({ ...from, dx: u.x, dy: u.y, dz: u.z, left: Math.hypot(x - from.x, y - from.y, z - from.z) + THROW.past, out: 1 });
      this.api.sound('swoosh', from);
    }
    if (this.sent >= most && !this.blades.length) this.enter('glide');
  }
  fly(dt) {
    for (const b of this.blades) {
      const v = THROW.speed * this.tempo * dt;
      if (b.left > 0) b.left -= v;
      else { const h = this.hand(), u = unit(h.x - b.x, h.y - b.y, h.z - b.z); b.dx = u.x; b.dy = u.y; b.dz = u.z; if (Math.hypot(h.x - b.x, h.y - b.y, h.z - b.z) < v + 1) { b.out = 0; this.api.sound('clang', this); continue; } }
      b.x += b.dx * v; b.y += b.dy * v; b.z += b.dz * v;
    }
    this.blades = this.blades.filter((b) => b.out);
  }
  /** He points at you. That is all it takes. Something solid stops it; running in a straight line does not. */
  point(dt, player) {
    const every = 0.46, whole = FINGER.aim + FINGER.lock + FINGER.live, most = [6, 8, 11][this.stage] + Math.min(2, this.level - 1);
    if (this.at(0, 0)) { this.sent = 0; this.api.announce(['NEXT', 'NEXT, PLEASE', 'NEXT!'][this.stage]); for (const b of this.beams) b.on = 0; }
    this.turn(player, dt, 7); this.walk(player, dt, 0.35);
    if (this.sent < most && this.clock > 0.35 + this.sent * every) {
      const b = this.beams[this.sent++ % 2];
      Object.assign(b, { on: 1, t: 0, lead: this.sent % 3 ? 0.3 : 0 }); this.api.sound('pip', this);
    }
    for (const b of this.beams) {
      if (!b.on) continue;
      const from = this.hand(), was = b.t;
      b.t += dt * this.tempo; b.x = from.x; b.y = from.y; b.z = from.z;
      if (b.t < FINGER.aim) { const l = b.lead, u = unit(player.x + player.vx * l - from.x, player.y + 0.9 - from.y, player.z + player.vz * l - from.z); b.dx = u.x; b.dy = u.y; b.dz = u.z; }
      if (b.t >= FINGER.aim + FINGER.lock && was < FINGER.aim + FINGER.lock) { b.on = 2; b.shot = (b.shot ?? 0) + 1; this.api.sound('thornshot', from); this.api.shake(0.15); }
      if (b.t > whole) b.on = 0;
    }
    if (this.sent >= most && !this.beams.some((b) => b.on)) this.enter('glide');
  }
  /** Everybody ahead of you in the queue. They wait around you for a moment. One side is open. */
  souls(dt, player) {
    this.turn(player, dt, 5); this.walk(player, dt, 0.5);
    if (this.at(0, 0)) { this.sent = 0; this.api.sound('gulp', this); this.api.announce('YOU HAVE COMPANY'); }
    const most = 3 + this.stage;
    if (this.sent < most && this.clock > 0.45 + this.sent * 0.8) {
      const n = 20, open = Math.random() * TAU, r = 14;
      this.sent++;
      for (let i = 0; i < n; i++) {
        const a = open + (i / n) * TAU;
        if (i < 4) continue;
        this.shoot({ x: player.x + Math.sin(a) * r, y: player.y + (this.stage && i % 2 ? 2 : 0.9), z: player.z + Math.cos(a) * r }, { x: -Math.sin(a), y: 0, z: -Math.cos(a) }, 17, 11, 1.9, 0.8);
      }
      this.api.sound('bloom', player);
    }
    if (this.clock > 0.45 + most * 0.8 + 0.3) this.enter('glide');
  }
  /** Shots side by side. */
  fan(player, count, wide) {
    const from = this.hand(), a = Math.atan2(player.x - from.x, player.z - from.z), d = flat(from, player), dy = player.y + 0.9 - from.y;
    for (let i = 0; i < count; i++) { const b = a + (i / (count - 1) - 0.5) * wide; this.shoot(from, unit(Math.sin(b) * d, dy, Math.cos(b) * d), 23, 9); }
    this.api.sound('spit', from);
  }
  /** Pillars of cold light, right behind you. Keep moving. */
  rites(dt, player, footing) {
    this.turn(player, dt, 6); this.walk(player, dt, 0.6);
    if (this.at(0, 0)) { this.sent = 0; this.api.sound('alarm'); this.api.announce('LAST RITES'); }
    const most = 10 + this.stage * 4, time = 0.7;
    if (this.sent < most && this.clock > 0.5 + this.sent * 0.26) {
      const n = this.sent++, lead = n % 3 === 2 ? time : n % 3 === 1 ? time * 0.45 : 0;
      this.strike(footing.x + player.vx * lead, footing.z + player.vz * lead, footing, time, 3.6, 19);
    }
    if (this.clock > 0.5 + most * 0.26 + 0.3) this.enter('glide');
  }
  /** It is coming whether you are ready or not. Find the one way through. */
  deadline(dt, player) {
    this.turn(player, dt, 5); this.walk(player, dt, 0.5);
    if (this.at(0, 0)) {
      this.api.sound('alarm'); this.api.announce('DEADLINE');
      const along = Math.random() < 0.5 ? 1 : 0, dir = Math.random() < 0.5 ? 1 : -1, n = [2, 3, 4][this.stage] + (this.level > 3 ? 1 : 0);
      this.lines = Array.from({ length: n }, (_, i) => {
        const x = this.stage ? (along + i) % 2 : along, d = this.stage && i % 4 > 1 ? -dir : dir, across = x ? player.z : player.x; // x: does it move along x?
        return { x, dir: d, at: -d * (LINE.from + i * (this.enraged ? 17 : 24)), gap: clamp(across + (Math.random() - 0.5) * 26, -22, 22) };
      });
    }
    if (this.clock > 0.9) this.enter('glide');
  }
  sweep(dt) {
    for (const l of this.lines) l.at += l.dir * LINE.speed * Math.min(1.35, this.tempoBase) * dt;
    this.lines = this.lines.filter((l) => l.at * l.dir < LINE.from);
  }
  /** Everybody up. Now and then somebody much bigger was lying there. */
  raise(dt, player) {
    this.turn(player, dt, 4);
    const most = DEAD.crowd + this.stage + (this.level > 3 ? 1 : 0);
    if (this.at(0, 0)) {
      this.sent = 0; this.api.sound('gong');
      this.big = !this.woke && !this.lines.length && Math.random() < DEAD.chance;
      this.api.announce(this.big ? 'OH, NOT YOU AGAIN' : ['GET UP, YOU LOT', 'NOBODY RESTS IN PEACE', 'ALL HANDS ON DECK'][this.stage]);
    }
    this.api.shake(this.big ? 0.4 : 0.15);
    if (this.big) { if (this.at(1, 1)) { const names = Object.keys(LATE); this.wake(names[Math.floor(Math.random() * names.length)], player); } }
    else if (this.sent < most && this.clock > 0.5 + this.sent * 0.22) { this.sent++; this.api.raise('bony'); }
    if (this.clock > (this.big ? 1.8 : 0.5 + most * 0.22 + 0.3)) { this.rest = DEAD.wait; this.enter('glide'); }
  }
  /** Digs up a boss. It fights as it always did, only with much less left of it. */
  wake(kind, player) {
    const body = this.dig(kind), l = Math.hypot(player.x, player.z) || 1, share = (this.maxHealth * DEAD.health) / body.maxHealth;
    this.woke = true;
    Object.assign(body, { x: (-player.x / l) * 15, z: (-player.z / l) * 15, power: body.power * DEAD.power });
    body.maxHealth = body.health *= share;
    for (const p of body.feet ?? body.lenses) { p.health *= share; p.most *= share; }
    if (body.feet) { for (const f of body.feet) Object.assign(f, body.folded(f.side, f.front)); body.lit = 1; body.enter('stalk'); } else { body.y = -3; body.lid = 1; body.enter('regrow'); }
    this.api.announce(LATE[kind][1]); this.api.sound('breach', body); this.api.shake(1.2); this.api.burst({ x: body.x, y: 1, z: body.z }, 40, 14, 3);
  }
  /** What it throws goes into his own lists, so that friends get to see it too. */
  dig(kind) {
    const body = new LATE[kind][0](this.level, this.map, this.nav, Object.create(this.api, { bossDone: { value: () => { this.raised = null; } } }), { x: 0, y: 0, z: 1 }), of = this;
    for (const name of ['waves', 'bolts', 'blobs', 'strikes']) Object.defineProperty(body, name, { get: () => of[name], set: (v) => { of[name] = v; } });
    Object.assign(body, { borrowed: true, wipe() {}, boss: { damage: (n) => body.damage(n) } });
    this.raised = { kind, body };
    return body;
  }
  dies() {
    this.hidden = false; super.dies(); this.api.dismiss();
    if (this.raised) { this.api.pop(this.raised.body.centre(), 6); this.raised = null; }
  }
  dying(dt) {
    this.api.shake(0.45); this.face = 3; this.lean = 0.2 * Math.sin(this.clock * 13);
    if (Math.floor(this.clock * 7) > this.did) { this.did++; const p = this.place({ x: (Math.random() - 0.5) * 4, y: 2 + Math.random() * 6, z: 0.5 }); this.api.explosion(p, 3, null, { damage: 0 }); this.api.burst(p, 10, 9, 2); }
    this.y = Math.max(0, this.y - dt * 12);
    if (this.clock > 2.5) this.size = Math.max(0.06, this.size - dt * 0.8); // there is less and less of him under there
    if (this.clock > 5) { this.api.pop(this.centre(), 3); this.enter('gone'); this.api.bossDone(); }
  }

  // ---------- What hits this player ----------
  /** How far each finger points. */
  measure() { for (const b of this.beams) b.length = b.on ? raycast(this.map.solids, b, { x: b.dx, y: b.dy, z: b.dz }, FINGER.reach)?.t ?? FINGER.reach : 0; }
  carry(dt, player) {
    // The closer he is, the faster your heart goes. Only you hear yours.
    this.beatWait -= dt;
    const d = flat(this, player);
    if (this.alive && !this.hidden && this.state !== 'intro' && d < 20 && this.beatWait <= 0) { this.beatWait = mix(0.5, 1.15, d / 20); this.api.sound('heartbeat', { x: player.x + d * 0.8, y: player.y, z: player.z }); }
    super.carry(dt, player); this.measure(); this.raised?.body.carry(dt, player); }
  harm(dt, player, footing) {
    super.harm(dt, player, footing); this.raised?.body.harm(dt, player, footing);
    this.touchWait -= dt; this.lashWait = (this.lashWait ?? 0) - dt; this.gunWait = (this.gunWait ?? 0) - dt; this.bladeWait = (this.bladeWait ?? 0) - dt; this.lineWait = (this.lineWait ?? 0) - dt;
    if (!this.alive) return;
    if (this.lash > 0.5 && this.lashWait <= 0 && !(this.spared > 0)) {
      const d = flat(this, player), side = Math.abs(gap(this.yaw, Math.atan2(player.x - this.x, player.z - this.z))), low = this.high < 0.5;
      const inside = low ? player.y < this.y + SCYTHE.low && player.y > this.y - 1.5 : player.y + player.height > this.y + SCYTHE.high && player.y < this.y + 7 * this.size;
      if (d < SCYTHE.reach * Math.max(0.75, this.size) && side < SCYTHE.wide && inside) { this.lashWait = 0.45; this.api.hurt(26 * this.power, this, { shove: 13, how: 'scythe' }); }
    }
    if (this.bladeWait <= 0 && !(this.spared > 0)) for (const b of this.blades) {
      if (apart(player, b) > THROW.r) continue;
      this.bladeWait = 0.4; this.api.hurt(24 * this.power, b, { shove: 8, how: 'thrown' }); break;
    }
    if (this.gunWait <= 0) for (const b of this.beams) {
      if (b.on < 1.5) continue;
      const t = clamp((player.x - b.x) * b.dx + (player.y + 0.9 - b.y) * b.dy + (player.z - b.z) * b.dz, 0, b.length);
      if (apart(player, { x: b.x + b.dx * t, y: b.y + b.dy * t, z: b.z + b.dz * t }) > FINGER.width) continue;
      this.gunWait = 0.25; this.api.hurt(21 * this.power, b, { how: 'finger' }); break;
    }
    if (this.lineWait <= 0) for (const l of this.lines) {
      const at = l.x > 0.5 ? player.x : player.z, across = l.x > 0.5 ? player.z : player.x;
      if (Math.abs(at - l.at) > LINE.thick || Math.abs(across - l.gap) < LINE.gap / 2 || player.y > LINE.tall) continue;
      this.lineWait = 0.7; this.api.hurt(34 * this.power, l.x > 0.5 ? { x: l.at - l.dir, z: player.z } : { x: player.x, z: l.at - l.dir }, { shove: 4, how: 'deadline' }); break;
    }
  }
  bump(dt, player) {
    this.raised?.body.bump(dt, player);
    if (!this.alive || this.hidden) return;
    if (BODY.some((o) => { const c = this.place({ x: 0, y: o.y, z: 0 }); return Math.hypot(player.x - c.x, player.y + 0.9 - c.y, player.z - c.z) < o.r * this.size + 0.55; })) this.thrown(player, this, this.state === 'intro' || this.state === 'dazed' ? 0 : 24, 17, 8);
  }

  // ---------- Being shot ----------
  hit(o, d, far) {
    let best = this.raised?.body.hit(o, d, far) ?? null;
    if (!this.alive || this.hidden || this.state === 'intro') return best;
    const test = (c, r, crit) => { const t = raySphere(o, d, c, r * this.size); if (t !== null && t < (best?.t ?? far)) best = { t, target: this, crit, blocked: false }; };
    test(this.centre(), HEAD.r, true);
    for (const b of BODY) test(this.place({ x: 0, y: b.y, z: 0 }), b.r, false);
    return best;
  }
  // ---------- For players on other computers ----------
  pack() {
    const { state, clock, stage, sent = 0, x, y, z, yaw, hidden = false, size, face, lean, neck, lash, high, enraged, health, maxHealth } = this;
    return { raised: this.raised && { kind: this.raised.kind, now: this.raised.body.pack() }, state, clock, stage, sent, x, y, z, yaw, hidden: !!hidden, size, face, lean, neck, lash, high, enraged, health, maxHealth, hot: this.flash > 0, beams: this.beams.map((b) => ({ on: b.on, x: b.x, y: b.y, z: b.z, dx: b.dx, dy: b.dy, dz: b.dz })), lines: this.lines.map((l) => ({ ...l })), blades: this.blades.map((b) => ({ x: b.x, y: b.y, z: b.z, out: b.out })) };
  }
  unpack({ hot, beams, stage, sent, face, raised, ...rest }) {
    if (!raised) this.raised = null;
    else { if (this.raised?.kind !== raised.kind) this.dig(raised.kind); this.raised.body.unpack(raised.now); }
    if (rest.state === 'dying' && this.alive) { this.alive = false; this.wipe(); }
    Object.assign(this, rest, { stage: Math.floor(stage), sent: Math.floor(sent), face: Math.floor(face), flash: hot ? 0.1 : 0 });
    this.beams.forEach((b, i) => Object.assign(b, beams[i]));
    this.measure();
  }
  /** Names for its parts, so two computers can mean the same one. The one he dug up starts with an r. */
  nameOf(part) { const b = this.raised?.body; return b && (part === b || part.boss === b) ? `r${b.nameOf(part)}` : ''; }
  part(name) { return name[0] === 'r' ? this.raised?.body.part(name.slice(1)) : this; }
  /** For his picture in the Index. */
  pose() { Object.assign(this, { x: 0, y: 0, z: 0, yaw: 0.2, face: 1, state: 'glide', clock: 1, size: 1 }); }
}
