// The punch and the parry. No graphics in here; viewmodel.js moves the hand, retro.js draws the impact frame.
// Change the numbers here to retune them.
import { raycast } from './world.js';

export const PUNCH = {
  every: 0.55,   // seconds from one punch to the next
  lands: 0.07,   // seconds from pressing the key to hitting
  reach: 3.7, bossReach: 5.5, // metres; a boss is measured to its skin
  damage: 100, shielded: 0.5, // the share that gets through Shieldy's shield
  push: 9, lift: 3,           // how hard hitting something throws you back, and the least it lifts you
  shove: 15,                  // how hard it throws them
  stop: 0.045,                // seconds the game holds still when it connects
};
export const PARRY = {
  every: 1.5,                 // seconds from one parry to the next; in between a punch is only a punch
  window: 0.2, more: 0.38,    // seconds a punch can parry, and how long it keeps going after the first catch, enough for a whole burst
  reach: 4.4,
  stop: 0.26,                 // the pause
  heal: 100,                  // health you get back, once per punch; 100 is all of it
  speed: 95,                  // metres per second on the way back
  damage: { shots: 130, bolts: 130, blobs: 260 }, splash: 4, echo: 0.5,
  assist: 0.96,               // cosine of how far from the crosshair an enemy can be and still be aimed at
};

const minus = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const size = (v) => Math.hypot(v.x, v.y, v.z);
const over = (v, l) => ({ x: v.x / (l || 1), y: v.y / (l || 1), z: v.z / (l || 1) });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;

/** Your left fist: when it swings, when it lands and how long it can parry. */
export class Fist {
  constructor() { this.reset(); }
  reset() { this.time = this.guard = Infinity; this.asked = 0; this.landed = true; this.until = 0; this.parried = false; this.wait = 0; this.chase = 0; this.opened = false; }
  press() { this.asked = 0.15; } // pressed a moment too early still counts
  /** How far the next parry has come, 0 to 1. 1 is ready. */
  get ready() { return 1 - Math.max(0, this.wait) / PARRY.every; }
  /**
   * parry() and land() do the work and return whether they caught anything.
   * Returns 'swing', 'parry', 'hit' or null. kit: what is on the hand, from fists.js. A fast one doesn't parry more
   * often: guard is the time since this fist last opened a chance to, and opened says if this swing did.
   */
  step(dt, parry, land, { every, lands } = PUNCH) {
    this.time += dt; this.guard += dt; this.wait -= dt; this.opened = false;
    let news = null;
    if (this.asked > 0) {
      this.asked -= dt;
      if (this.time >= every) {
        this.time = 0; this.asked = 0; this.landed = false; this.chase = 0; news = 'swing';
        if (this.guard >= PUNCH.every) { this.guard = 0; this.parried = false; this.until = PARRY.window; this.opened = true; }
      }
    }
    if (this.guard <= this.until && (this.parried || this.wait <= 0) && parry()) {
      this.landed = true; // the fist is busy with the shot
      if (!this.parried) { this.parried = true; this.wait = PARRY.every; this.time = Math.max(this.time, lands); this.guard = Math.max(this.guard, lands); this.until = this.guard + PARRY.more; return 'parry'; } // one pause per punch, even for a whole burst
    }
    if (!this.landed && this.time >= lands) { // chase: how much longer it may take to arrive, when you fly at someone
      const hit = land();
      if (hit || this.time >= lands + this.chase) this.landed = true;
      if (hit) return 'hit';
    }
    return news;
  }
}

// How the punch looks. at: where the fist is, in front of your eyes. away: 0 with the hand on the gun, 1 on this path.
// roll: 1 is knuckles up. lean: how far the gun and your view swing along with it.
const SWING = [
  { t: 0, at: [-0.27, -0.27, -0.3], away: 0, roll: 0, lean: 0 },
  { t: 0.03, at: [-0.23, -0.2, -0.38], away: 0.75, roll: 0.45, lean: -0.25 },  // out to the side
  { t: 0.07, at: [-0.05, -0.085, -0.61], away: 1, roll: 1, lean: 0.8 },        // lands
  { t: 0.12, at: [0.015, -0.07, -0.68], away: 1, roll: 1.1, lean: 1 },         // carries on through
  { t: 0.21, at: [0, -0.1, -0.62], away: 1, roll: 0.98, lean: 0.7 },
  { t: 0.35, at: [-0.12, -0.24, -0.48], away: 0.6, roll: 0.45, lean: 0.2 },    // drops and comes back in an arc
  { t: 0.52, at: [-0.2, -0.3, -0.4], away: 0, roll: 0, lean: 0 },
];
// The scythe goes across instead: from out on the left, past your face, to the right.
const SWEEP = [
  { t: 0, at: [-0.27, -0.27, -0.3], away: 0, roll: 0, lean: 0 },
  { t: 0.04, at: [-0.42, -0.1, -0.4], away: 0.9, roll: 0.7, lean: -0.5, turn: 0.9 },
  { t: 0.11, at: [-0.08, -0.12, -0.55], away: 1, roll: 0.75, lean: 0.6, turn: 0.1 },
  { t: 0.18, at: [0.22, -0.17, -0.5], away: 1, roll: 0.8, lean: 1, turn: -0.8 },
  { t: 0.28, at: [0.24, -0.24, -0.42], away: 0.9, roll: 0.75, lean: 0.7, turn: -1.1 },
  { t: 0.42, at: [-0.1, -0.36, -0.36], away: 0.5, roll: 0.4, lean: 0.2, turn: -0.5 },
  { t: 0.56, at: [-0.22, -0.32, -0.38], away: 0, roll: 0, lean: 0 },
];
/** One value on a smooth curve through the moments of a swing, without stops or corners. */
function along(SWING, t, read) {
  const n = SWING.length;
  let i = 0;
  while (i < n - 2 && SWING[i + 1].t < t) i++;
  const slope = (k) => (k === 0 || k === n - 1 ? 0 : (read(SWING[k + 1]) - read(SWING[k - 1])) / (SWING[k + 1].t - SWING[k - 1].t));
  const a = SWING[i], b = SWING[i + 1], span = b.t - a.t, k = (t - a.t) / span, k2 = k * k, k3 = k2 * k;
  return (2 * k3 - 3 * k2 + 1) * read(a) + (k3 - 2 * k2 + k) * span * slope(i) + (3 * k2 - 2 * k3) * read(b) + (k3 - k2) * span * slope(i + 1);
}
/** The pose this long after pressing the key, or null once the hand is back on the gun. kit: what is on that hand, from fists.js. */
export function swingPose(t, kit = PUNCH) {
  const path = kit.dash ? SWEEP : SWING, land = path === SWING ? PUNCH.lands : 0.11;
  if (kit.flurry && t >= 0) t = Math.min(t, 0.52) * (t < kit.lands ? PUNCH.lands / kit.lands : 1) + (t < kit.lands ? 0 : PUNCH.lands - kit.lands);
  else if (kit.lands > land && t >= 0) t = t < kit.lands ? (t / kit.lands) ** 1.8 * land : t - kit.lands + land; // a heavy one winds up
  if (!(t >= 0 && t < path.at(-1).t)) return null;
  return {
    at: [0, 1, 2].map((n) => along(path, t, (s) => s.at[n])),
    away: Math.max(0, Math.min(1, along(path, t, (s) => s.away))), roll: along(path, t, (s) => s.roll), lean: along(path, t, (s) => s.lean), turn: along(path, t, (s) => s.turn ?? 0),
  };
}

/** Is something within reach of a fist, in front of you and not behind a wall? */
function reachable(solids, eye, aim, at, reach) {
  const to = minus(at, eye), far = size(to), dir = over(to, far);
  if (far > reach || dot(dir, aim) < (far < 1.6 ? 0 : 0.55)) return null;
  return raycast(solids, eye, dir, far - 0.3) ? null : dir;
}

/** Everything a punch hits: [{ target, at, dir, boss }]. longer: 1.1 reaches a tenth further. */
export function punchHits(foes, solids, eye, aim, longer = 1) {
  const found = [];
  for (const target of foes.list) {
    if (!target.alive) continue;
    const at = foes.centre(target), dir = reachable(solids, eye, aim, at, PUNCH.reach * longer);
    if (dir) found.push({ target, at, dir, boss: false });
  }
  const far = PUNCH.bossReach * longer, wall = raycast(solids, eye, aim, far), big = foes.hit(eye, aim, wall?.t ?? far);
  if (big && !foes.list.includes(big.target)) found.push({ target: big.target, at: { x: eye.x + aim.x * big.t, y: eye.y + aim.y * big.t, z: eye.z + aim.z * big.t }, dir: aim, boss: true });
  return found;
}

/** Shots on their way back to whoever fired them. */
export class Returned {
  constructor() { this.list = []; }
  /** Takes every shot in reach out of the lists it flies in. lists: [[owner, 'shots'], ...]. spare(shot): leave this one. */
  catch(lists, foes, solids, eye, aim, echoes = 0, spare = () => false) {
    const caught = [];
    for (const [owner, key] of lists) {
      const mine = (owner?.[key] ?? []).filter((s) => !spare(s) && reachable(solids, eye, aim, s, PARRY.reach));
      if (!mine.length) continue;
      owner[key] = owner[key].filter((s) => !mine.includes(s));
      caught.push(...mine);
      for (const s of mine) {
        this.send(s, PARRY.damage[key], foes, solids, eye, aim);
        for (let i = 0; i < echoes; i++) { // the Torn Scarf: smaller ones that fan out, then find the same enemy
          const a = (i % 2 ? -1 : 1) * 0.12 * (1 + (i >> 1)), c = Math.cos(a), n = Math.sin(a), to = this.list.at(-1 - i).target;
          this.send({ ...s }, PARRY.damage[key] * PARRY.echo, foes, solids, eye, { x: aim.x * c + aim.z * n, y: aim.y, z: aim.z * c - aim.x * n });
          this.list.at(-1).target ??= to;
        }
      }
    }
    return caught;
  }
  /** Off to whatever is under the crosshair, or the enemy closest to it. */
  send(shot, damage, foes, solids, eye, aim) {
    const wall = raycast(solids, eye, aim, 200), straight = foes.hit(eye, aim, wall?.t ?? 200);
    const marks = foes.marks ?? foes.list;
    let target = marks.includes(straight?.target) ? straight.target : null;
    if (!straight) {
      let best = PARRY.assist;
      for (const e of marks) {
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
