// What the Landlord and the Overseer have in common: a clock for their moves, the things they throw, and what those
// do to a player. No graphics in here. A boss reaches the rest of the game through `api`, made in battle.js.
import { raycast } from './world.js';

export const TAU = Math.PI * 2;
export const mix = (a, b, k) => a + (b - a) * k;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const ease = (k) => k * k * (3 - 2 * k);
export const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return { x: x / l, y: y / l, z: z / l }; };
/** The short way round from one angle to another. */
export const gap = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
export const list = (p) => [p.x, p.y, p.z];
export const spot = ([x, y, z]) => ({ x, y, z });
/** How far a player is from a point, measured from the closest part of their body. */
export function apart(player, p) {
  const y = clamp(p.y, player.y + 0.4, player.y + player.height - 0.4);
  return Math.hypot(player.x - p.x, y - p.y, player.z - p.z);
}

/**
 * What one parry can do to a boss. These fill the air with bullets, so a whole burst sent back must not melt them:
 * the first shot counts in full, every later one from the same punch only this share, up to cap in all.
 */
export const RALLY = { rest: 0.25, cap: 160 };

/**
 * How much meaner a boss is every time it comes back (level 1 is wave 10, level 2 is wave 20, and so on). By then you
 * have upgrades and special guns, so health climbs fast. What it does changes too: see mad() and angryAt.
 */
export const LATER = { health: 1.4, power: 0.32, tempo: 0.09, angry: 0.15 };

/**
 * From wave 40 on (level 4) every boss goes crazy, like the waves around it. For each level past the third: health and
 * power times this, and this much quicker. old: the Demolisher and the Devourer, who climb gently before that.
 */
const PEAK = { new: { health: 1.1, power: 1.1, tempo: 0.05 }, old: { health: 1.5, power: 1.2, tempo: 0.08 } };
export function peak(level, who = 'old') {
  const past = Math.max(0, level - 3), { health, power, tempo } = PEAK[who];
  return { health: health ** past, power: power ** past, tempo: Math.min(0.35, tempo * past) };
}

export class Boss {
  /** health: at level 1. Any boss can be the first one you meet, so level 1 is always the gentle version. */
  constructor(level, map, nav, api, health) {
    Object.assign(this, { level, map, nav, api });
    const top = peak(level, 'new');
    this.maxHealth = this.health = health * (1 + (level - 1) * LATER.health) * top.health;
    this.power = (1 + (level - 1) * LATER.power) * top.power;
    this.tempoBase = Math.min(1.5, 1 + (level - 1) * LATER.tempo) + top.tempo;
    this.enraged = false; this.alive = true; this.flash = 0; this.up = 1; this.time = 0;
    this.lastMove = ''; this.touchWait = 0; this.punch = null; // your latest punch: see RALLY
    this.waves = []; this.bolts = []; this.blobs = []; this.strikes = [];
  }
  get tempo() { return this.tempoBase * (this.enraged ? 1.25 : 1); }
  /** Does it fight like it's angry already? From this level on it always does, before that only once it is. */
  mad(level) { return this.enraged || this.level >= level; }
  /** The share of its health at which it gets angry: sooner every time. */
  angryAt(first) { return Math.min(0.8, first + (this.level - 1) * LATER.angry); }
  /** Seconds between two attacks, shorter every time. */
  breather(first) { return first * Math.max(0.55, 1 - (this.level - 1) * 0.15); }
  enter(state) { this.state = state; this.clock = 0; this.did = 0; }
  /** True once, when the clock passes a moment. Moments must be asked for in order. */
  at(n, moment) { if (this.did > n || this.clock < moment) return false; this.did = n + 1; return true; }
  /** One of these moves, but never the same twice in a row. */
  choose(moves) { const left = moves.filter((m) => m !== this.lastMove); this.lastMove = left[Math.floor(Math.random() * left.length)]; this.enter(this.lastMove); }
  /** Where something falls to: the ground there, or the sea. */
  floor(x, z, y) { return Math.max(this.nav.ground(x, z, y), this.map.lavaLevel); }

  /** footing: the last ground the player stood on, so attacks aim at platforms and not thin air. */
  step(dt, player, footing) { this.think(dt, player, footing); this.carry(dt, player); this.harm(dt, player, footing); this.bump(dt, player); }
  /** What it decides and does. With friends, only one computer runs this; every computer runs the rest. */
  think(dt, player, footing) {
    this.time += dt; this.flash = Math.max(0, this.flash - dt);
    this.clock += dt * (['intro', 'dying', 'gone'].includes(this.state) ? 1 : this.tempo);
    this[this.state](dt, player, footing);
  }
  /** You throw a punch. Every computer keeps count for its own player. */
  punched() { this.punch = { left: RALLY.cap, sent: 0 }; }
  /** A shot sent back by this punch arrives. Returns the damage it does. */
  rally(punch, damage) {
    if (!punch.sent++) { punch.left -= damage; return damage; }
    const n = Math.max(0, Math.min(damage * RALLY.rest, punch.left));
    punch.left -= n;
    return n;
  }
  dies() { this.alive = false; this.wipe(); this.enter('dying'); }
  /** What it sounds like when a strike lands. */
  get landing() { return 'lightning'; }
  wipe() { this.waves = []; this.bolts = []; this.blobs = []; this.strikes = []; }
  gone() {}

  // ---------- Things in the air ----------
  /** aim: a unit vector. hold: seconds it hangs in the air before it sets off. */
  shoot(from, aim, speed, damage, life = 6, hold = 0) { this.bolts.push({ x: from.x, y: from.y, z: from.z, vx: aim.x * speed, vy: aim.y * speed, vz: aim.z * speed, damage, life, hold }); }
  /** Throws one lump in an arc and marks where it will land. */
  lob(from, x, z, near, time, lift, damage, radius) {
    const y = this.floor(x, z, near.y + 4);
    this.blobs.push({ from, to: { x, y, z }, t: 0, time, lift, damage, radius, x: from.x, y: from.y, z: from.z });
    if (y > this.map.lavaLevel) this.api.warn({ x, y, z }, radius, time);
  }
  /** Something that comes straight down after `time` seconds. */
  strike(x, z, near, time, radius, damage) {
    const y = this.floor(x, z, near.y + 3);
    this.strikes.push({ x, y, z, t: 0, time, radius, damage });
    this.api.warn({ x, y, z }, radius, time);
  }
  /** A shockwave along the ground. Jump it. every: 1 when it goes through all the ground there is, however high you stand. */
  ripple(at, speed, damage, most = 40, r = 3, every = 0) { this.waves.push({ x: at.x, y: at.y, z: at.z, r, speed, damage, most, every }); }
  carry(dt) {
    if (this.borrowed) return; // somebody else's: see raised in reaper.js
    for (const w of this.waves) w.r += w.speed * dt;
    this.waves = this.waves.filter((w) => w.r < w.most);
    for (const b of this.bolts) {
      if (b.hold > 0) { b.hold -= dt; continue; } // hangs there first
      b.life -= dt;
      const v = Math.hypot(b.vx, b.vy, b.vz);
      if (raycast(this.map.solids, b, { x: b.vx / v, y: b.vy / v, z: b.vz / v }, v * dt)) b.life = 0;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    }
    this.bolts = this.bolts.filter((b) => b.life > 0 && b.y > this.map.lavaLevel);
    for (const b of this.blobs) {
      b.t += dt / b.time;
      const k = Math.min(1, b.t);
      b.x = mix(b.from.x, b.to.x, k); b.z = mix(b.from.z, b.to.z, k);
      b.y = mix(b.from.y, b.to.y, k) + b.lift * 4 * k * (1 - k);
      if (k < 1) continue;
      if (b.to.y > this.map.lavaLevel) this.api.explosion(b.to, b.radius, null, { damage: b.damage * this.power, how: 'blob' }); else this.api.splash(b.to);
    }
    this.blobs = this.blobs.filter((b) => b.t < 1);
    for (const s of this.strikes) s.t += dt;
    this.strikes = this.strikes.filter((s) => s.t < s.time + 0.3);
  }
  harm(dt, player, footing) {
    if (this.borrowed) return;
    this.shotWait = (this.shotWait ?? 0) - dt;
    for (const w of this.waves) {
      if (w.every && footing) w.y += (footing.y - w.y) * Math.min(1, dt * 10); // you see it at your own height
      if (w.hit || Math.abs(flat(w, player) - w.r) > 0.9) continue;
      const ground = this.nav.ground(player.x, player.z, player.y);
      if ((w.every ? ground < this.map.lavaLevel : Math.abs(ground - w.y) > 1.6) || player.y - ground > 1.1) continue;
      w.hit = true;
      this.api.hurt(w.damage * this.power, w, { shove: 10, how: 'wave' });
    }
    for (const b of this.bolts) {
      if (apart(player, b) > 0.95) continue;
      b.life = 0;
      this.api.spent(b);
      if (this.shotWait > 0) continue; // a whole burst at once counts as one, so point-blank doesn't kill on the spot
      this.shotWait = 0.1;
      this.api.hurt(b.damage * this.power, { x: b.x - b.vx, z: b.z - b.vz }, { how: 'bolt' });
    }
    for (const s of this.strikes) {
      if (s.hit || s.t < s.time) continue;
      s.hit = true;
      this.api.sound(this.landing, s); this.api.shake(this.landing === 'lightning' ? 0.2 : 0.06);
      if (flat(player, s) < s.radius && player.y > s.y - 2) this.api.hurt(s.damage * this.power, s, { how: 'strike' });
    }
  }
  /** Touching a boss costs a lot of health and throws you well clear, so ramming it is never worth it. */
  thrown(player, from, damage, out, up, how = 'touch') {
    let dx = player.x - from.x, dz = player.z - from.z, len = Math.hypot(dx, dz);
    if (len < 0.5) { dx = -player.x || 1; dz = -player.z; len = Math.hypot(dx, dz); }
    // Replaces the player's speed, so arriving fast doesn't carry you through.
    Object.assign(player, { vx: (dx / len) * out, vy: up, vz: (dz / len) * out, grounded: false, sliding: false, support: null, jumped: true, flight: null });
    if (this.touchWait > 0) return;
    this.touchWait = 0.7;
    if (damage) this.api.hurt(damage * this.power, from, { how });
    this.api.sound('bash'); this.api.shake(0.6);
  }
  /** One value that eases towards another. */
  near(value, to, rate, dt) { return mix(value, to, 1 - Math.exp(-rate * dt)); }
}
