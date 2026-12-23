// Turns what happens in a fight into small messages, and back again. No connection in here: see net.js.
import { KINDS } from './enemies.js';
import { SHOTS } from './gunners.js';

const KIND = Object.keys(KINDS), LOOK = Object.keys(SHOTS), ACT = ['chase', 'crouch', 'pounce', 'aim', 'burst', 'bash', 'fuse', 'stomp', 'mend', 'flee', 'heap', 'peek', 'balk', 'bolt'];
/** The things a boss throws, by the name of the list they fly in. */
export const THROWN = ['waves', 'blobs', 'bolts', 'chomps', 'strikes'];
const round = (n) => Math.round(n * 100) / 100;

/** A copy with nothing in it but short numbers, words and lists. Anything with a place becomes just that place. */
export function plain(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? round(v) : 0;
  if (v === undefined || v === null || typeof v === 'function') return null;
  if (typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(plain);
  if (typeof v.x === 'number' && typeof v.z === 'number') return { x: round(v.x), y: round(v.y ?? 0), z: round(v.z) };
  return Object.fromEntries(Object.entries(v).map(([k, o]) => [k, plain(o)]));
}

const TURNS = new Set(['yaw', 'angle', 'facing']);
export const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
/** Somewhere between two moments. Numbers slide; anything else stays as it was until the second moment. */
export function blend(a, b, k, key = '') {
  if (typeof a === 'number' && typeof b === 'number') return TURNS.has(key) ? turn(a, b, k) : a + (b - a) * k;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length ? a.map((v, i) => blend(v, b[i], k)) : a;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const next = a.state !== b.state; // it starts on something else in between: its clock goes back to 0 then, not halfway there
    return Object.fromEntries(Object.keys(a).map((n) => [n, next && n === 'clock' ? a[n] : blend(a[n], b[n], k, n)]));
  }
  return a;
}

// ---------- Enemies ----------
export function packEnemy(e) {
  const b = e.body;
  return [e.id, KIND.indexOf(e.kind), (e.lava ? 1 : 0) + (e.size > 1 ? 2 : 0), b.x, b.y, b.z, e.facing, ACT.indexOf(e.act), e.clock, Math.max(0, e.appear), e.health, (b.grounded ? 1 : 0) + (e.sees ? 2 : 0), b.vx, b.vz, e.damage, e.shotsLeft, e.volley ?? 0, e.spin ?? 0, e.marked ?? 0, e.extra ?? 0].map(round);
}
export const kindOf = (row) => KIND[row[1]];
/** Puts an enemy where it was, k of the way from one moment (a) to the next (b, if it was still there). */
export function unpackEnemy(e, a, b, k) {
  const jumped = !b || Math.hypot(b[3] - a[3], b[4] - a[4], b[5] - a[5]) > 5, at = (i) => (jumped ? a[i] : a[i] + (b[i] - a[i]) * k), body = e.body;
  Object.assign(body, { x: at(3), y: at(4), z: at(5), vx: a[12], vz: a[13], grounded: !!(a[11] & 1) });
  const act = ACT[a[7]] ?? 'chase', same = b && b[7] === a[7] && b[8] >= a[8];
  Object.assign(e, { facing: b ? turn(a[6], b[6], k) : a[6], act, clock: same ? a[8] + (b[8] - a[8]) * k : a[8], appear: at(9), sees: !!(a[11] & 2), damage: a[14], shotsLeft: a[15], volley: a[16], marked: a[18], extra: a[19] ?? 0 });
  if (e.kind === 'spinny') e.spin = at(17);
  if (e.kind === 'snipey') e.extra = at(19); // how far up or down its laser points
}

// ---------- Things that fly ----------
export const packShot = (s) => [s.id, LOOK.indexOf(s.look), ...[s.x, s.y, s.z, s.vx, s.vy, s.vz, s.damage].map(round), s.burn ? 1 : 0, s.prey?.id ?? -1, round(s.life), s.by ?? 0];
/** preyOf: finds the player with this number. */
export function unpackShot([id, look, x, y, z, vx, vy, vz, damage, burn, prey, life, by], preyOf) {
  const kind = LOOK[look], { r, seek, health, split, fuse, shove } = SHOTS[kind];
  return { id, look: kind, x, y, z, vx, vy, vz, damage, burn: !!burn, prey: preyOf(prey), life, r, seek, health, split, fuse, shove, by };
}
export const packThrown = (o) => Object.fromEntries(Object.entries(o).filter(([k, v]) => k !== 'hit' && k !== 'felt' && (typeof v === 'number' || k === 'from' || k === 'to')).map(([k, v]) => [k, k === 'id' ? v : plain(v)]));
