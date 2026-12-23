// The four enemies that fill the air with bullets, and the bullets themselves. This is the
// thinking only; enemies.js holds their numbers (KINDS) and enemymodels.js their looks.
// Every bullet is slow enough to see coming, and every pattern has a way through.
import { raycast } from './world.js';

/**
 * What each shot is like. speed: metres per second. r: its size. life: seconds it lasts.
 * seek: how fast it can turn after you (radians per second). health: it can be shot down.
 * split: what it bursts into, and how many. fuse: also bursts when it misses you by less than this.
 */
export const SHOTS = {
  dart: { speed: 27, r: 0.3, life: 4 },
  spiral: { speed: 11.5, r: 0.28, life: 3.6 },
  rain: { speed: 15, r: 0.3, life: 4 },
  seeker: { speed: 12.5, r: 0.36, life: 6.5, seek: 2, health: 1 },
  orb: { speed: 10, r: 0.75, life: 2.1, health: 20, split: { into: 'shard', count: 10 }, fuse: 7 },
  shard: { speed: 12, r: 0.38, life: 0.45, split: { into: 'bit', count: 3 } },
  bit: { speed: 13, r: 0.26, life: 2.4 },
  hook: { speed: 30, r: 0.42, life: 1.4, shove: -24 }, // drags you to whoever threw it
  slug: { speed: 85, r: 0.26, life: 1.6 },
  petal: { speed: 13, r: 0.27, life: 3 },   // these four are The Oopsie's
  pellet: { speed: 23, r: 0.24, life: 2 },
  thorn: { speed: 36, r: 0.36, life: 2 },
  batted: { speed: 32, r: 0.32, life: 2 },
  spark: { speed: 11, r: 0.3, life: 2.2 }, // out of a burning enemy that fell
};
const MOST_SHOTS = 500;
const COMMIT = 3.5;       // a seeker this close stops turning, so a late sidestep always works
const WALL_CHECK = 0.2;   // seconds of flight looked ahead for walls at a time

export const WINDUP = { spinny: 0.7, floaty: 0.6, seeky: 0.6, splitty: 0.8 };
const SPIN = { time: 2.4, every: 0.07, arms: 3, rate: 1.9, height: 1.45 }; // height: over your head when you slide
const RAIN = { volleys: 3, every: 0.4, ring: 8, spread: 0.17 };
const EMBER = { wait: 0.45, shots: 10, height: 1.45, damage: 7 }; // damage: before the wave makes it worse
const SWARM = { count: 4, every: 0.18 };
const HOVER = { above: 7.5, out: 11 };

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const chest = (p) => ({ x: p.x, y: p.y + Math.min(0.9, p.height * 0.6), z: p.z });
const toward = (a, b) => {
  const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, len = Math.hypot(x, y, z) || 1;
  return { x: x / len, y: y / len, z: z / len };
};
const swing = (d, angle) => { const c = Math.cos(angle), s = Math.sin(angle); return { x: d.x * c + d.z * s, y: d.y, z: d.z * c - d.x * s }; };

/** Mixed into Horde, so `this` is the horde. */
export const gunners = {
  // ---------- Who they are ----------
  /** Plants its feet and sprays a turning spiral. The sheet of bullets tilts to your height when it starts. */
  spinny(e, dt, player, dist, rise) {
    if (e.act === 'aim') {
      this.facePlayer(e, player, dt);
      e.turnRate = Math.min(1, e.clock / WINDUP.spinny) * SPIN.rate * e.way;
      e.spin += e.turnRate * 4 * dt; // the drum races while it winds up
      if (e.clock < WINDUP.spinny) return;
      Object.assign(e, { act: 'burst', clock: 0, volley: 0 });
      e.tilt = { to: Math.atan2(player.x - e.body.x, player.z - e.body.z), rise: Math.max(-0.9, Math.min(0.9, (rise + SPIN.height - 1.2) / Math.max(3, dist))) };
      return;
    }
    if (e.act === 'burst') {
      e.spin += SPIN.rate * e.way * dt;
      e.volley -= dt;
      if (e.volley <= 0) {
        e.volley += SPIN.every;
        for (let i = 0; i < SPIN.arms; i++) {
          const a = e.spin + (i / SPIN.arms) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), y = e.tilt.rise * Math.cos(a - e.tilt.to);
          this.fire(e, 'spiral', { x: e.body.x + x * 0.7, y: e.body.y + 1.2 + y * 0.7, z: e.body.z + z * 0.7 }, toward({ x: 0, y: 0, z: 0 }, { x, y, z }));
        }
        this.api.sound('pip', e.body);
      }
      if (e.clock > SPIN.time) { e.act = 'chase'; e.wait = 1.6 + Math.random(); }
      return;
    }
    e.way ??= Math.random() < 0.5 ? -1 : 1; e.spin ??= Math.random() * 6.28;
    if (e.sees && dist < 24) {
      if (e.wait <= 0) { e.act = 'aim'; e.clock = 0; e.way = -e.way; this.api.sound('whirr', e.body); return; }
      this.strafe(e, dt, player, dist, 9, 17);
    } else this.go(e, this.chase(e, player, dist, rise), dt);
  },

  /** Flies. Drops rings of bullets: the middle of each ring is where you were when it fired. */
  floaty(e, dt, player, dist) {
    const b = e.body;
    this.facePlayer(e, player, dt);
    if (e.act === 'aim' && e.clock > WINDUP.floaty) Object.assign(e, { act: 'burst', shotsLeft: RAIN.volleys, volley: 0 });
    if (e.act === 'burst') {
      e.volley -= dt;
      if (e.volley <= 0) {
        e.volley = RAIN.every;
        const from = this.eye(e), dir = toward(from, chest(player));
        const level = Math.hypot(dir.x, dir.z) || 1e-3, side = { x: dir.z / level, z: -dir.x / level };
        const up = { x: -dir.y * side.z, y: dir.x * -side.z + dir.z * side.x, z: dir.y * side.x };
        this.fire(e, 'rain', from, dir);
        for (let i = 0; i < RAIN.ring; i++) {
          const a = ((i + (e.shotsLeft % 2) / 2) / RAIN.ring) * Math.PI * 2, c = Math.cos(a) * RAIN.spread, s = Math.sin(a) * RAIN.spread;
          this.fire(e, 'rain', from, toward({ x: 0, y: 0, z: 0 }, { x: dir.x + side.x * c + up.x * s, y: dir.y + up.y * s, z: dir.z + side.z * c + up.z * s }));
        }
        this.api.sound('spit', b);
        if (--e.shotsLeft <= 0) { e.act = 'chase'; e.wait = 1.7 + Math.random(); }
      }
    } else if (e.act === 'chase' && e.wait <= 0 && e.sees && dist < 32) { e.act = 'aim'; e.clock = 0; this.api.sound('charge', b); }
  },
  /** Moves a flyer: circles above the player, and slides along anything solid. */
  fly(e, dt, player, floor) {
    const b = e.body;
    b.grounded = false;
    this.look(e, dt, player);
    e.around ??= Math.atan2(b.x - player.x, b.z - player.z); e.way ??= Math.random() < 0.5 ? -1 : 1;
    e.around += e.way * 0.35 * dt;
    const scared = this.scared(e, dt, player), away = e.act === 'bolt';
    const out = away ? HOVER.out * 2.5 : e.sees ? HOVER.out : 5; // lost sight of you: come closer and look from above
    const goal = { x: player.x + Math.sin(e.around) * out, y: player.y + HOVER.above + (e.sees ? 0 : 5) + Math.sin(e.phase + e.clock * 1.7), z: player.z + Math.cos(e.around) * out };
    goal.y = Math.max(goal.y, this.nav.ground(b.x, b.z, player.y + 40) + 3, floor + 14);
    const dx = goal.x - b.x, dy = goal.y - b.y, dz = goal.z - b.z, far = Math.hypot(dx, dy, dz) || 1;
    const pace = Math.min(e.speed, far * 1.2) * (e.act === 'burst' ? 0.35 : scared && !away ? 0.1 : 1), ease = 1 - Math.exp(-2.6 * dt);
    b.vx += ((dx / far) * pace - b.vx) * ease; b.vy += ((dy / far) * pace - b.vy) * ease; b.vz += ((dz / far) * pace - b.vz) * ease;
    const speed = Math.hypot(b.vx, b.vy, b.vz);
    if (speed > 0.01) {
      const wall = raycast(this.map.solids, this.centre(e), { x: b.vx / speed, y: b.vy / speed, z: b.vz / speed }, speed * dt + 0.8);
      if (wall) {
        const n = wall.normal, into = Math.min(0, b.vx * n.x + b.vy * n.y + b.vz * n.z) * 1.3;
        b.vx -= n.x * into; b.vy -= n.y * into; b.vz -= n.z * into;
        e.way = -e.way;
      }
    }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (!scared) this.floaty(e, dt, player, flat(b, player));
    else if (away) this.face(e, Math.atan2(b.x - player.x, b.z - player.z), dt);
    e.stuck = e.sees ? 0 : e.stuck + dt;
    if (e.stuck > 7) { e.stuck = 0; this.api.relocate(e); }
  },

  /** Launches a handful of homing shots that fan out, then curve in. They can be shot down. */
  seeky(e, dt, player, dist, rise) {
    if (e.act === 'aim' || e.act === 'burst') {
      this.facePlayer(e, player, dt);
      if (e.act === 'aim' && e.clock > WINDUP.seeky) Object.assign(e, { act: 'burst', shotsLeft: SWARM.count, volley: 0 });
      if (e.act !== 'burst') return;
      e.volley -= dt;
      if (e.volley > 0) return;
      e.volley = SWARM.every;
      const side = e.shotsLeft % 2 ? 1 : -1, from = this.eye(e), way = { x: Math.sin(e.facing), y: 0, z: Math.cos(e.facing) };
      from.x += way.z * side * 0.4; from.z -= way.x * side * 0.4;
      const wide = Math.min(1, dist / 16), out = swing(way, side * (0.35 + 0.12 * e.shotsLeft) * wide); // up close there is no room to curve
      this.fire(e, 'seeker', from, toward({ x: 0, y: 0, z: 0 }, { x: out.x, y: 0.75 * wide * wide, z: out.z }));
      this.api.sound('launch', e.body);
      if (--e.shotsLeft <= 0) { e.act = 'chase'; e.wait = 2.6 + Math.random(); }
      return;
    }
    if (e.sees && dist < 36) {
      if (e.wait <= 0) { e.act = 'aim'; e.clock = 0; this.api.sound('lock', e.body); return; }
      this.strafe(e, dt, player, dist, 14, 27);
    } else this.go(e, this.chase(e, player, dist, rise), dt);
  },

  /** Spits one big slow orb that bursts into shards, which burst again. */
  splitty(e, dt, player, dist, rise) {
    if (e.act === 'aim') {
      this.facePlayer(e, player, dt);
      if (e.clock < WINDUP.splitty) return;
      const from = this.centre(e);
      from.x += Math.sin(e.facing) * 0.8; from.z += Math.cos(e.facing) * 0.8;
      this.fire(e, 'orb', from, toward(from, chest(player)), 2.5);
      this.api.sound('lob', e.body);
      Object.assign(e, { act: 'burst', clock: 0 });
      return;
    }
    if (e.act === 'burst') { if (e.clock > 0.5) { e.act = 'chase'; e.wait = 1.8 + Math.random(); } return; }
    if (e.sees && dist < 30) {
      if (e.wait <= 0) { e.act = 'aim'; e.clock = 0; this.api.sound('gulp', e.body); return; }
      this.strafe(e, dt, player, dist, 10, 19);
    } else this.go(e, this.chase(e, player, dist, rise), dt);
  },

  // ---------- Their bullets ----------
  /** by: the enemy that fires, or the shot that burst. */
  fire(by, look, from, dir, harder = 1) {
    if (this.shots.length >= MOST_SHOTS) return;
    const { r, life, seek, health, split, fuse, shove } = SHOTS[look], speed = SHOTS[look].speed * (by.zip ?? 1);
    this.shots.push({ x: from.x, y: from.y, z: from.z, vx: dir.x * speed, vy: dir.y * speed, vz: dir.z * speed, look, r, life, seek, health, split, fuse, shove, by: by.id, damage: by.damage * harder, burn: by.lava ?? by.burn, prey: by.prey });
  },
  /** A burning one died: a moment later a ring of bullets comes out of it. Slide under, jump over, or parry. */
  ember(e) { this.embers.push({ x: e.body.x, y: e.body.y + EMBER.height, z: e.body.z, wait: EMBER.wait, by: { id: e.id, damage: e.might, lava: true } }); },
  stepEmbers(dt) {
    for (const m of this.embers) {
      if ((m.wait -= dt) > 0) continue;
      const turn = Math.random() * 6.28;
      for (let i = 0; i < EMBER.shots; i++) { const a = turn + (i / EMBER.shots) * Math.PI * 2; this.fire(m.by, 'spark', m, { x: Math.sin(a), y: 0, z: Math.cos(a) }, EMBER.damage); }
      this.api.sound('spit', m);
    }
    if (this.embers.some((m) => m.wait <= 0)) this.embers = this.embers.filter((m) => m.wait > 0);
  },
  /** Turns a homing shot towards the player. */
  home(s, dt, player) {
    const aim = chest(player), speed = Math.hypot(s.vx, s.vy, s.vz) || 1;
    if (Math.hypot(aim.x - s.x, aim.y - s.y, aim.z - s.z) < COMMIT) { s.seek = 0; return; }
    const c = { x: s.vx / speed, y: s.vy / speed, z: s.vz / speed }, w = toward(s, aim);
    const gap = Math.acos(Math.max(-1, Math.min(1, c.x * w.x + c.y * w.y + c.z * w.z)));
    if (gap < 1e-3) return;
    const k = Math.min(1, (s.seek * dt) / gap), sin = Math.sin(gap);
    const a = sin < 1e-3 ? 1 : Math.sin((1 - k) * gap) / sin, b = sin < 1e-3 ? 0 : Math.sin(k * gap) / sin;
    s.vx = (c.x * a + w.x * b) * speed; s.vy = (c.y * a + w.y * b) * speed; s.vz = (c.z * a + w.z * b) * speed;
  },
  /** Has an orb just flown past the player? Then it bursts. Head on, it can still be parried. */
  passed(s, player) {
    if (!s.fuse || this.follows) return false;
    const far = Math.hypot(s.x - player.x, s.y - player.y - 0.9, s.z - player.z);
    s.nearest = Math.min(s.nearest ?? Infinity, far);
    return far < s.fuse && far > s.nearest + 2;
  },
  /** A shot bursts into smaller ones: an orb in a ring that tilts to your height, a shard in a small fan. */
  burst(s, player) {
    if (this.follows) return; // whoever does the thinking sends the pieces
    this.api.spent?.(s);
    const { into, count } = s.split, zero = { x: 0, y: 0, z: 0 };
    const from = { damage: s.look === 'orb' ? s.damage / 2.5 : s.damage, burn: s.burn, prey: s.prey };
    if (s.look === 'orb') {
      const aim = chest(player), to = Math.atan2(aim.x - s.x, aim.z - s.z), rise = Math.max(-1, Math.min(1, (aim.y - s.y) / Math.max(2, flat(s, aim))));
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        this.fire(from, into, s, toward(zero, { x: Math.sin(to + a), y: rise * Math.cos(a), z: Math.cos(to + a) }));
      }
      this.api.sound('split', s);
      this.api.splash(s);
    } else {
      const dir = toward(zero, { x: s.vx, y: s.vy, z: s.vz });
      for (let i = 0; i < count; i++) this.fire(from, into, s, swing(dir, (i - (count - 1) / 2) * 0.3));
    }
  },
  /** Is a wall in the way within this step? Looks a stretch ahead at a time, since hundreds may be flying. */
  hitsWall(s, dt) {
    if (s.checked === undefined || s.checked <= 0 || s.wasX !== s.vx || s.wasY !== s.vy || s.wasZ !== s.vz) {
      const speed = Math.hypot(s.vx, s.vy, s.vz) || 1;
      const wall = raycast(this.map.solids, s, { x: s.vx / speed, y: s.vy / speed, z: s.vz / speed }, speed * WALL_CHECK);
      s.wallIn = wall ? wall.t / speed : Infinity;
      s.checked = WALL_CHECK; s.wasX = s.vx; s.wasY = s.vy; s.wasZ = s.vz;
    }
    s.checked -= dt;
    return (s.wallIn -= dt) <= 0;
  },
};
