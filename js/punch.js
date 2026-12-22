// The punch and the parry. No graphics in here; viewmodel.js moves the hand, retro.js draws the impact frame.
// Change the numbers here to retune them.
import { raycast } from './world.js';

export const PUNCH = {
  every: 0.55,   // seconds from one punch to the next
  lands: 0.05,   // seconds from pressing the key to hitting
  reach: 3.7, bossReach: 5.5, // metres; a boss is measured to its skin
  damage: 100, shielded: 0.5, // the share that gets through Shieldy's shield
  push: 9, lift: 3,           // how hard hitting something throws you back, and the least it lifts you
  shove: 15,                  // how hard it throws them
  stop: 0.045,                // seconds the game holds still when it connects
};
export const PARRY = {
  window: 0.2, more: 0.38,    // seconds a punch can parry, and how long it keeps going after the first catch, enough for a whole burst
  reach: 4.4,
  stop: 0.26,                 // the pause
  speed: 95,                  // metres per second on the way back
  damage: { shots: 130, bolts: 130, blobs: 260 }, splash: 4,
  assist: 0.96,               // cosine of how far from the crosshair an enemy can be and still be aimed at
};

const minus = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const size = (v) => Math.hypot(v.x, v.y, v.z);
const over = (v, l) => ({ x: v.x / (l || 1), y: v.y / (l || 1), z: v.z / (l || 1) });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;

/** Your left fist: when it swings, when it lands and how long it can parry. */
export class Fist {
  constructor() { this.reset(); }
  reset() { this.time = Infinity; this.asked = 0; this.landed = true; this.until = 0; this.parried = false; }
  press() { this.asked = 0.15; } // pressed a moment too early still counts
  /**
   * parry() and land() do the work and return whether they caught anything.
   * Returns 'swing', 'parry', 'hit' or null.
   */
  step(dt, parry, land) {
    this.time += dt;
    let news = null;
    if (this.asked > 0) {
      this.asked -= dt;
      if (this.time >= PUNCH.every) { this.time = 0; this.asked = 0; this.landed = false; this.parried = false; this.until = PARRY.window; news = 'swing'; }
    }
    if (this.time <= this.until && parry()) {
      this.landed = true; // the fist is busy with the shot
      if (!this.parried) { this.parried = true; this.time = Math.max(this.time, PUNCH.lands); this.until = this.time + PARRY.more; return 'parry'; } // one pause per punch, even for a whole burst
    }
    if (!this.landed && this.time >= PUNCH.lands) { this.landed = true; if (land()) return 'hit'; }
    return news;
  }
  /** 0 at rest, 1 fully stretched out. For drawing. */
  get out() {
    const t = this.time;
    if (t < 0.05) return 0.35 + 0.65 * (t / 0.05);
    if (t < 0.13) return 1;
    return t < 0.36 ? (1 - (t - 0.13) / 0.23) ** 2 : 0;
  }
}

/** Is something within reach of a fist, in front of you and not behind a wall? */
function reachable(solids, eye, aim, at, reach) {
  const to = minus(at, eye), far = size(to), dir = over(to, far);
  if (far > reach || dot(dir, aim) < (far < 1.6 ? 0 : 0.55)) return null;
  return raycast(solids, eye, dir, far - 0.3) ? null : dir;
}

/** Everything a punch hits: [{ target, at, dir, boss }] */
export function punchHits(foes, solids, eye, aim) {
  const found = [];
  for (const target of foes.list) {
    if (!target.alive) continue;
    const at = foes.centre(target), dir = reachable(solids, eye, aim, at, PUNCH.reach);
    if (dir) found.push({ target, at, dir, boss: false });
  }
  const wall = raycast(solids, eye, aim, PUNCH.bossReach), big = foes.hit(eye, aim, wall?.t ?? PUNCH.bossReach);
  if (big && !foes.list.includes(big.target)) found.push({ target: big.target, at: { x: eye.x + aim.x * big.t, y: eye.y + aim.y * big.t, z: eye.z + aim.z * big.t }, dir: aim, boss: true });
  return found;
}

/** Shots on their way back to whoever fired them. */
export class Returned {
  constructor() { this.list = []; }
  /** Takes every shot in reach out of the lists it flies in. lists: [[owner, 'shots'], ...] */
  catch(lists, foes, solids, eye, aim) {
    const caught = [];
    for (const [owner, key] of lists) {
      const mine = (owner?.[key] ?? []).filter((s) => reachable(solids, eye, aim, s, PARRY.reach));
      if (!mine.length) continue;
      owner[key] = owner[key].filter((s) => !mine.includes(s));
      caught.push(...mine);
      for (const s of mine) this.send(s, PARRY.damage[key], foes, solids, eye, aim);
    }
    return caught;
  }
  /** Off to whatever is under the crosshair, or the enemy closest to it. */
  send(shot, damage, foes, solids, eye, aim) {
    const wall = raycast(solids, eye, aim, 200), straight = foes.hit(eye, aim, wall?.t ?? 200);
    let target = foes.list.includes(straight?.target) ? straight.target : null;
    if (!straight) {
      let best = PARRY.assist;
      for (const e of foes.list) {
        const to = minus(foes.centre(e), eye), far = size(to), dir = over(to, far), k = dot(dir, aim);
        if (e.alive && k > best && !raycast(solids, eye, dir, far)) { best = k; target = e; }
      }
    }
    const t = straight?.t ?? wall?.t ?? 200, spot = { x: eye.x + aim.x * t, y: eye.y + aim.y * t, z: eye.z + aim.z * t };
    // It leaves from in front of you, not from wherever the fist caught it, so it can't clip a ledge at your side.
    const from = { x: eye.x + aim.x * 0.8, y: eye.y + aim.y * 0.8, z: eye.z + aim.z * 0.8 };
    const to = t > 2 ? minus(spot, from) : aim;
    this.list.push({ ...from, dir: over(to, size(to)), target, damage, big: damage > 200, life: 3, flown: 0 });
  }
  /** struck(shot, hit) for one that reached an enemy, or a wall when hit is null. */
  step(dt, foes, solids, struck) {
    const flying = this.list;
    this.list = [];
    for (const s of flying) {
      s.life -= dt;
      if (s.target?.alive) { const to = minus(foes.centre(s.target), s), far = size(to); if (far > 0.5) s.dir = over(to, far); } // follows an enemy that dodges
      const far = PARRY.speed * dt, wall = raycast(solids, s, s.dir, far), hit = foes.hit(s, s.dir, wall?.t ?? far);
      const go = hit?.t ?? wall?.t ?? far;
      s.flown += go;
      s.x += s.dir.x * go; s.y += s.dir.y * go; s.z += s.dir.z * go;
      if (hit || wall) struck(s, hit ?? null); else if (s.life > 0) this.list.push(s);
    }
  }
}
