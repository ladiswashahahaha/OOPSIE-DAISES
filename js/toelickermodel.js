// What the Toelicker looks like: a heap of matted fur in a shower cap, with one heavy brow, a grin
// full of toenails and a great deal of tongue.
// Built with flesh.js, in the units of toelicker.js. Looks only: what can be shot and what hurts is there.
import * as THREE from 'three';
import { Glide } from './glide.js';
import { BREATH, LICK, LIE, SWEEP } from './toelicker.js';
import { GRAB } from './footbath.js';
import { BossView } from './bossview.js';
import { Flesh, Live, TAU, along, blend, bump, clamp, ease, hide, lumps, mix, rgb, smooth } from './flesh.js';
import { bend, reach } from './sculpt.js';

const UP = new THREE.Vector3(0, 1, 0);
const MOSS = ['#a39a42', '#8b9038', '#b8a650', '#757f36', '#94863a'].map(rgb), ROOT = rgb('#3a3c18'), HIDE = rgb('#5e5f2c'), BROW = rgb('#c8641e'), EMBER = rgb('#f09038'), GUM = rgb('#a81c34'), RAW = rgb('#e0567e'), GULLET = rgb('#1a0208'), NAIL = rgb('#f0e2b0'), DIRT = rgb('#6a4a1c'), CAP = rgb('#7fd8e8'), FOAM = rgb('#f4fbff'), DOT = rgb('#ff8fb4'), DUCK = rgb('#ffd23f'), BLACK = rgb('#07030a'), EYE = rgb('#ffe9a0');
const REST = { x: 7.2, y: 5.2, z: 0.6 }, UPPER = 5.4, FORE = 5; // where its arms begin, and how long they are
const SPIRIT = rgb('#eafbd8'), SHADE = rgb('#8fc09a');
const RINGS = 56, SPLIT = 0.7; // the tongue; and how far along it forks

/** A block with its corners rubbed off, for a ball. */
const squarish = (p = 4) => ([x, y, z]) => (Math.abs(x) ** p + Math.abs(y) ** p + Math.abs(z) ** p) ** (-1 / p);
/** It has never seen a dentist. It has seen a lot of feet. All its teeth look like toenails. n: which one. */
function tooth(s, at, turn, w, h, n, way = -1) {
  s.within(at, turn, () => s.ball([0, 0, 0], [w / 2, h / 2, 0.42], (u, v, [x, y]) => {
    const k = clamp(0.5 + way * y / h), ridge = 0.5 + 0.5 * Math.sin(x * 11 + n * 3), spot = smooth(0.25, 0.7, lumps(x * 1.4 + n * 7, y * 1.1));
    return { tint: blend(blend(NAIL, DIRT, clamp(0.12 * ridge + 0.4 * spot * (1 - k) + 0.75 * smooth(0.16, 0, k) + (n % 5 === 2 ? 0.25 : 0))), GUM, 0.5 * smooth(0.12, 0, 1 - k)), wet: 1, glow: 0.2 };
  }, { dent: (d, a) => squarish(4.5)(d) * (1 + (way * d[1] > 0.4 ? 0.07 * Math.sin(a * 2 + n * 2.3) : 0)), sides: 14, rings: 10 }));
}
/** Hair all over something. on(a, t): [place, way out]; look(place): what it is like there: { long, wide, bare }. */
function coat(s, count, on, { long = 2.4, wide = 0.75, fall = [0, -1, 0], skip = () => false, stiff = 0.34, steps = 3 } = {}) {
  for (let i = 0; i < count; i++) {
    const r = ((i * 7919) % 97) / 97, q = ((i * 104729) % 89) / 89, [p, out] = on(i * 2.399963, (i + 0.5) / count);
    if (skip(...p)) continue;
    const patch = lumps(p[0] * 0.35 + 9, p[1] * 0.35, p[2] * 0.35), tip = blend(MOSS[i % MOSS.length], patch > 0 ? MOSS[2] : MOSS[3], Math.abs(patch) * 0.8), side = 0.35 * lumps(p[0] * 0.5, p[1] * 0.4 + 31, p[2] * 0.5);
    s.lock(p, out, [fall[0] + out[0] * 0.22 + side, fall[1], fall[2] + out[2] * 0.22 + side * 0.5], long * (0.65 + r * 0.7), wide * (0.7 + q * 0.7), ROOT, tip, { curl: 0.05, stiff, steps });
  }
}
/** Half an egg that hair grows on: its middle, its size, and from which height up. */
const egg = ([x, y, z], [w, h, d], from = 0) => (a, t) => { const v = from + (0.995 - from) * t, r = Math.sqrt(1 - v * v), n = [Math.sin(a) * r / w, v / h, Math.cos(a) * r / d], l = Math.hypot(...n); return [[x + Math.sin(a) * w * r, y + v * h, z + Math.cos(a) * d * r], n.map((c) => c / l)]; };
const arc = (a, w, d, y) => [Math.sin(a) * w, y, 3 + Math.cos(a) * d];
/** The inside of its mouth: lit at the front, and then it goes a long way down. k: 0 at the lips, 1 at the back. */
const inside = (u, v, [x, y, z]) => { const deep = smooth(7.4, -0.5, z), fold = 0.5 + 0.5 * Math.sin(z * 4.2 + Math.abs(x) * 0.6); return { tint: blend(blend(GUM, RAW, 0.35 * fold), GULLET, deep), wet: 1 - deep, glow: 0.06 }; };

function fleshHeap() {
  const s = new Flesh('toelicker');
  s.joint('body', null, [0, 0, 0]);
  const wide = [[-6, 6.4], [-2, 7.4], [1, 7.5], [3.4, 6.9], [4.8, 5.6]];
  s.sheet(28, 12, (u, v) => { const a = u * TAU, y = mix(-6, mix(4.8, 2.3, smooth(-0.4, 0.4, Math.cos(a))), v), r = along(wide, y); return [Math.sin(a) * r, y, Math.cos(a) * r * 0.95]; }, () => ({ tint: ROOT }), { round: true });
  coat(s, 1500, (a, t) => { const y = mix(-4.5, 4.4, t), r = along(wide, y); return [[Math.sin(a) * r, y, Math.cos(a) * r * 0.95], [Math.sin(a) * 0.97, 0.24, Math.cos(a) * 0.97]]; }, { long: 3, wide: 0.95, skip: (x, y, z) => z > 0 && y > 2.6 });
  // Bubbles. It has been in here for a while.
  s.joint('foam', 'body', [0, -2.5, 0]);
  for (let i = 0; i < 74; i++) { const a = i * 2.399963, r = 7.7 + ((i * 37) % 11) * 0.17, k = 0.35 + ((i * 53) % 17) / 17 * 0.75; s.ball([Math.sin(a) * r, ((i * 29) % 7) * 0.09, Math.cos(a) * r * 0.96], [k, k * 0.85, k], { tint: i % 6 ? FOAM : rgb('#cfe8ff'), wet: 1, glow: 0.12 }, { sides: 7, rings: 5 }); }

  s.joint('head', 'body', [0, 5, -3]);
  const mid = [0, 0, 3], size = [6.6, 8.3, 6.1];
  s.ball(mid, size, () => ({ tint: ROOT }), { from: 0.06, to: 1, sides: 30, rings: 14 });
  const bare = (x, y, z) => (z > 4.2 && Math.abs(Math.abs(x) - 2.1) < 1.9 && y > 3.5 && y < 7.4) || (z > 6.4 && y < 2.1 && Math.abs(x) < 6.2) || (z > 8 && Math.abs(x) < 1.6 && y < 4.4);
  coat(s, 2500, egg(mid, size, 0.06), { long: 2.3, wide: 0.72, skip: bare });
  coat(s, 130, (a, t) => [[(t - 0.5) * 3.4, 8.15 - Math.abs(t - 0.5) * 0.8, 3.2 + ((a * 3) % 1) * 1.4], [(t - 0.5) * 1.6, 1, 0.5]], { long: 2.4, wide: 0.5, fall: [0, 0.35, 0.6], stiff: 0.5 }); // a tuft that won't lie down
  // The roof of its mouth, its gums, and one long row.
  s.sheet(24, 10, (u, v) => { const a = u * TAU, r = 1 - v; return [Math.sin(a) * 6.3 * r, 0.9 + 1.7 * Math.sqrt(v), 3 + Math.cos(a) * 5.9 * r]; }, inside, { round: true, turned: true });
  s.tube(Array.from({ length: 15 }, (_, i) => { const a = -1.5 + (3 * i) / 14; return [...arc(a, 6.35, 5.95, 1.15), 0.62 + 0.09 * Math.sin(i * 2.1), 0.62]; }), (t, a, [x]) => ({ tint: blend(GUM, RAW, 0.35 + 0.35 * Math.sin(x * 4.2)), wet: 1, glow: 0.08 }), { sides: 9, steps: 3 });
  for (let i = 0; i < 12; i++) { const a = -1.16 + (2.32 * i) / 11, big = 1 - Math.abs(a) * 0.12; s.flip = 1; tooth(s, arc(a, 6.55, 6.2, 0.05 - (i * 5 % 4) * 0.06), [0.06 * ((i * 7) % 3 - 1), a, 0.07 * ((i * 11) % 5 - 2)], 1.18 * big, (2.3 + ((i * 3) % 4) * 0.16) * big, i, 1); }
  s.tube(Array.from({ length: 17 }, (_, i) => { const a = -1.75 + (3.5 * i) / 16, up = 0.28 * Math.cos(a * 2.2); return [...arc(a, 6.7, 6.35, 1.95 + up), 0.78, 0.72]; }), (t, a, [x, y, z]) => { const line = 0.5 + 0.5 * Math.sin(x * 5 + y); return { tint: blend(HIDE, blend(RAW, HIDE, 0.55), 0.35 * line + 0.35 * smooth(0.2, -0.8, Math.cos(a))), wet: 0.35 }; }, { sides: 10, steps: 3 }); // an upper lip, always curled
  coat(s, 210, (a, t) => { const b = -1.9 + 3.8 * t; return [arc(b, 6.75, 6.45, 2.35 + 0.5 * ((a * 7) % 1)), [Math.sin(b) * 0.9, 0.4, Math.cos(b) * 0.9]]; }, { long: 1.05, wide: 0.5, skip: (x) => Math.abs(x) < 1 });
  for (let i = 0; i < 6; i++) { const a = -0.95 + i * 0.37; s.joint('drool' + i, 'head', arc(a, 6.5, 6.15, -0.95)); s.tube([[0, 0.1, 0, 0.1], [0, -0.5, 0, 0.045], [0, -0.92, 0, 0.09], [0, -1, 0, 0.05]], { tint: rgb('#e8f4c8'), wet: 1, glow: 0.15 }, { sides: 6, steps: 3 }); }
  s.joint('uvula', 'head', [0, 2.4, 2.6]); s.tube([[0, 0.2, 0, 0.3], [0, -0.9, 0, 0.26], [0, -1.5, 0, 0.5], [0, -1.85, 0, 0.3]], { tint: RAW, wet: 1, glow: 0.05 });
  s.joint('nose', 'head', [0, 2.9, 9.2]);
  s.ball([0, 0, 0], [1.35, 1.05, 1.15], (u, v, [x, y, z]) => ({ tint: blend(rgb('#7a3a3c'), BLACK, clamp(1.1 * bump(Math.abs(x) - 0.55, y + 0.3, 0.3, 0.34) * +(z > 0) + 0.25 * lumps(x * 3, y * 3))), wet: 1 }), { dent: ([x, y, z]) => 1 - (z > 0 ? 0.3 * bump(Math.abs(x) - 0.42, y + 0.28, 0.2, 0.24) : 0) + 0.05 * lumps(x * 3, y * 3), sides: 22, rings: 16 });
  // One brow for both eyes.
  s.joint('brow', 'head', [0, 7.1, 8.5]);
  for (let i = 0; i < 120; i++) { const t = (i + 0.5) / 120, x = -4 + 8 * t, r = ((i * 7919) % 97) / 97, dip = 1.25 * (1 - Math.abs(x) / 4) ** 0.8, z = -0.35 - Math.abs(x) ** 1.6 * 0.18 + r * 0.8; s.lock([x, 0.95 - dip + (r - 0.5) * 0.9, z], [x * 0.1, 0.12, 1], [x * 0.3 + (r - 0.5) * 0.4, -1, 0.25], 1.35 + r * 0.8, 0.5, blend(ROOT, BROW, 0.5), i % 3 ? BROW : EMBER, { stiff: 0.42, glow: 0.1 }); }
  s.both((side, n) => {
    s.joint('eye' + n, 'head', [side * 2.1, 5.3, 6.6]);
    s.ball([0, 0, 0], [1.95, 1.95, 1.9], (u, v, [x, y, z]) => { const out = Math.hypot(x, y) / 1.9, vein = smooth(0.12, 0.02, Math.abs(lumps(x * 1.7 + 4, y * 1.7, z))) * smooth(0.35, 0.95, out); return { tint: blend(blend(EYE, rgb('#e8b060'), 0.5 * smooth(0.6, 1, out)), rgb('#c01818'), 0.85 * vein), wet: 1, glow: 0.42 }; }, { sides: 26, rings: 20 });
    s.joint('pupil' + n, 'eye' + n, [0, 0, 0]);
    s.within([0, 0, 0], [Math.PI / 2, 0, 0], () => s.ball([0, 0, 0], [1.99, 1.99, 1.99], (u, v) => ({ tint: v > 0.42 ? BLACK : blend(rgb('#5a2a08'), rgb('#e07a20'), smooth(0.1, 0.4, v) * (0.6 + 0.4 * Math.sin(u * TAU * 9))), wet: 1, glow: v > 0.42 ? 0 : 0.3 }), { from: 0.84, to: 1, sides: 18, rings: 9 }));
    s.joint('lid' + n, 'eye' + n, [0, 0, 0]); // always half shut
    s.ball([0, 0, 0], [2.14, 2.14, 2.12], (u, v, [x, y, z]) => ({ tint: blend(blend(HIDE, rgb('#7a4a34'), 0.45), ROOT, 0.7 * (0.5 + 0.5 * Math.sin(y * 7 + z)) * smooth(0, 0.4, v)), wet: 0.3 }), { from: 0.04, to: 1, sides: 22, rings: 8 });
    s.joint('bag' + n, 'eye' + n, [0, -0.1, 0.05]); // and it hasn't slept
    s.ball([0, 0, 0], [2.12, 2.2, 2.2], (u, v, [x, y]) => ({ tint: blend(rgb('#6a4038'), HIDE, 0.5 + 0.5 * Math.sin(y * 6)), wet: 0.3 }), { from: -1, to: -0.42, sides: 22, rings: 7 });
    s.joint('dead' + n, 'eye' + n, [0, 0, 0]); s.ball([0, 0, 0], [2.02, 2.02, 1.98], { tint: BLACK, wet: 1 }, { sides: 24, rings: 16 });
  });

  s.joint('jaw', 'body', [0, 4.6, -2.4]);
  s.sheet(24, 9, (u, v) => { const a = u * TAU, r = 1 - v; return [Math.sin(a) * 6.2 * r, -0.15 - 1.5 * Math.sqrt(v), 3 + Math.cos(a) * 5.8 * r]; }, inside, { round: true });
  s.tube(Array.from({ length: 15 }, (_, i) => { const a = -1.7 + (3.4 * i) / 14; return [...arc(a, 6.4, 6, -0.1), 0.72, 0.62]; }), (t, a, [x]) => ({ tint: blend(blend(RAW, HIDE, 0.6), GUM, 0.3 + 0.3 * Math.sin(x * 5)), wet: 0.8 }), { sides: 9, steps: 3 });
  s.sheet(24, 4, (u, v) => { const a = -1.9 + 3.8 * u, r = 1 - 0.14 * v; return [Math.sin(a) * 6.35 * r, -0.3 - 3 * v, 3 + Math.cos(a) * 6 * r]; }, () => ({ tint: ROOT }), { turned: true });
  for (let i = 0; i < 9; i++) { const a = -0.95 + (1.9 * i) / 8; if (i === 3) continue; tooth(s, arc(a, 6.15, 5.75, 0.45 + ((i * 5) % 3) * 0.12), [0.1, a, 0.12 * ((i * 7) % 5 - 2)], 1.05, 1.5 + ((i * 3) % 3) * 0.22, i + 20, -1); } // one of them is missing
  coat(s, 420, (a, t) => { const b = -2 + 4 * ((a * 0.37) % 1), y = mix(-2.2, -0.35, t); return [[Math.sin(b) * 6.35, y, 3 + Math.cos(b) * 6], [Math.sin(b) * 0.95, 0.15, Math.cos(b) * 0.95]]; }, { long: 3.1, wide: 0.8 });

  // Arms like wet carpets, for holding on to the edge, hitting the water, and counting on its fingers.
  s.both((side, n) => {
    const hairy = (len, r0, r1, count, long) => coat(s, count, (a, t) => { const r = mix(r0, r1, t); return [[Math.sin(a) * r, -len * t, Math.cos(a) * r], [Math.sin(a), 0.1, Math.cos(a)]]; }, { long, wide: 0.62 });
    s.joint('arm' + n, 'body', [REST.x * side, REST.y, REST.z]); s.tube([[0, 0.8, 0, 1.1], [0, -UPPER * 0.5, 0, 1.3], [0, -UPPER, 0, 1.05]], () => ({ tint: ROOT })); hairy(UPPER, 1.5, 1.05, 300, 1.9);
    s.joint('fore' + n, 'arm' + n, [0, -UPPER, 0]); s.tube([[0, 0.3, 0, 0.95], [0, -FORE * 0.4, 0, 1.15], [0, -FORE, 0, 0.7]], () => ({ tint: ROOT })); hairy(FORE * 0.93, 1.1, 0.75, 300, 1.7);
    s.joint('hand' + n, 'fore' + n, [0, -FORE, 0]); const skinned = (t, a, [x, y, z]) => ({ tint: blend(blend(HIDE, rgb('#8a6a3c'), 0.5), ROOT, 0.45 + 0.4 * lumps(x * 3, y * 3, z * 3)), wet: 0.35 });
    s.ball([0, -0.7, 0], [1.05, 1.1, 0.62], (u, v, p) => skinned(v, u, p));
    for (let i = 0; i < 4; i++) {
      const thumb = i === 3, x = thumb ? -0.85 : -0.62 + i * 0.62, l = thumb ? 0.85 : [1.1, 1.25, 1.05][i];
      s.joint(`f${n}${i}`, 'hand' + n, [x * side, thumb ? -0.55 : -1.45, 0.1], [0, 0, thumb ? -0.8 * side : (0.62 - i * 0.62) * -0.25 * side]); s.tube([[0, 0.25, 0, 0.36], [0, -l * 0.5, 0, 0.34], [0, -l, 0, 0.38]], skinned, { sides: 9, steps: 3 });
      s.joint(`g${n}${i}`, `f${n}${i}`, [0, -l, 0]); s.tube([[0, 0.1, 0, 0.36], [0, -l * 0.6, 0, 0.32], [0, -l, 0, 0.24]], skinned, { sides: 9, steps: 3 });
      s.ball([0, -l * 0.86, 0.2], [0.24, 0.34, 0.12], (u, v) => ({ tint: blend(DIRT, NAIL, smooth(0, 0.4, v)), wet: 1, glow: 0.1 }), { sides: 9, rings: 7 });
    }
  });

  // The shower cap, and a friend.
  s.joint('cap', 'head', [0, 7.7, 2.3], [-0.12, 0, 0.12]);
  const spots = Array.from({ length: 17 }, (_, i) => { const a = i * 2.399963, v = 0.15 + 0.8 * ((i * 11) % 17) / 17, r = Math.sqrt(1 - v * v); return [Math.sin(a) * r, v, Math.cos(a) * r]; });
  s.ball([0, 0, 0], [4.7, 3.3, 4.3], (u, v, [x, y, z]) => { const d = [x / 4.7, y / 3.3, z / 4.3], l = Math.hypot(...d), on = spots.some((o) => Math.hypot(...o.map((c, i) => c - d[i] / l)) < 0.2); return { tint: on ? DOT : blend(CAP, FOAM, 0.25 + 0.25 * Math.sin(u * TAU * 14)), wet: 1, glow: 0.04 }; }, { from: 0.02, to: 1, dent: (d, a, b) => 1 + 0.035 * Math.sin(a * 14) * Math.cos(b) + 0.05 * lumps(d[0] * 3, d[1] * 3, d[2] * 3), sides: 56, rings: 16 });
  s.sheet(72, 4, (u, v) => { const a = u * TAU, fold = Math.sin(a * 18), r = 1 + v * 0.24 + 0.03 * fold; return [Math.sin(a) * 4.62 * r, 0.12 - v * 0.75 + fold * 0.22 * v, Math.cos(a) * 4.22 * r]; }, (u, v) => ({ tint: blend(CAP, FOAM, 0.35 + 0.35 * Math.sin(u * TAU * 18) + 0.3 * +(v > 0.9)), wet: 0.6 }), { round: true, turned: true });
  s.joint('duck', 'cap', [0, 3.2, 0]); const yellow = { tint: DUCK, wet: 1, glow: 0.12 };
  s.ball([0, 0.75, -0.2], [1.1, 0.9, 1.45], yellow, { dent: ([x, y, z]) => 1 + (z < -0.6 ? 0.3 * Math.max(0, y) : 0) }); s.ball([0, 2.05, 0.65], [0.84, 0.82, 0.82], yellow);
  s.ball([0, 1.9, 1.5], [0.42, 0.16, 0.5], { tint: rgb('#ff7a2a'), wet: 1, glow: 0.1 }, { sides: 12, rings: 8 }); s.both(() => { s.ball([0.4, 2.3, 1.28], [0.15, 0.18, 0.12], { tint: BLACK, wet: 1 }, { sides: 9, rings: 7 }); s.ball([0.95, 0.85, -0.3], [0.28, 0.5, 0.85], yellow, { sides: 10, rings: 8 }); });
  return s.finish();
}
const tongueLook = (k, a) => {
  const top = smooth(0.1, 0.8, Math.cos(a)), groove = bump(Math.sin(a), Math.cos(a) - 1, 0.13, 0.6), bud = Math.floor(k * 46), dots = top * +((bud + Math.round((a / TAU) * 14)) % 2 === 0), tip = smooth(0.9, 1, k);
  return { r: (1.02 + 0.12 * Math.sin(k * 40) * 0.2 + 0.35 * bump(k - 0.84, 0, 0.12)) * (1 - 0.3 * smooth(0, 0.7, k)) * Math.sqrt(Math.max(0.0004, 1 - tip * tip)) * (1 - 0.13 * groove) * (1 + 0.05 * dots), tint: blend(blend(RAW, GUM, 0.65 * smooth(0.2, -0.8, Math.cos(a)) + 0.6 * groove), rgb('#ff9ab8'), 0.55 * dots), wet: 1, glow: 0.1 };
};
/** Its soul has long arms. The palm is at the middle, the fingers point along +z and close downwards. */
function fleshHand() {
  const s = new Flesh('soul'), pale = (t, a, [x, y, z]) => ({ tint: blend(SPIRIT, SHADE, clamp(0.35 + 0.5 * lumps(x * 3, y * 3, z * 3))), wet: 0.6, glow: 0.16 });
  s.joint('palm', null, [0, 0, 0]);
  s.tube([[0, 0.1, -1.7, 0.42, 0.4], [0, 0.1, -0.7, 0.8, 0.4], [0, 0.1, 0.3, 1.05, 0.38], [0, 0.08, 1, 0.9, 0.28]], pale);
  for (let i = 0; i < 4; i++) s.tube([[-0.2 + i * 0.13, 0.42, -1.1, 0.05], [-0.75 + i * 0.5, 0.5, 0.75, 0.07]], pale, { sides: 6 }); // sinews
  for (let i = 0; i < 5; i++) {
    const thumb = i === 4, x = thumb ? 0.95 : -0.75 + i * 0.5, long = thumb ? 0.85 : [0.95, 1.2, 1.25, 1.05][i];
    s.joint('low' + i, 'palm', [x, 0.1, thumb ? -0.5 : 0.8], [0, thumb ? 0.9 : x * 0.18, 0]); s.tube([[0, 0, -0.2, 0.26], [0, 0, long * 0.5, 0.19], [0, 0, long, 0.25]], pale, { sides: 9 });
    s.joint('high' + i, 'low' + i, [0, 0, long]); s.tube([[0, 0, -0.05, 0.24], [0, 0, long * 0.6, 0.17], [0, 0, long * 1.05, 0.09]], pale, { sides: 9 });
    s.ball([0, 0.12, long * 0.92], [0.13, 0.07, 0.3], { tint: rgb('#f4ffe0'), wet: 1, glow: 0.3 }, { sides: 8, rings: 6 });
  }
  return s.finish();
}
/** What it couldn't keep down. */
function fleshToe() {
  const s = new Flesh('toe');
  s.joint('toe', null, [0, 0, 0]);
  s.ball([0, 0, 0], [0.95, 1.45, 0.95], (u, v, [x, y, z]) => ({ tint: v < 0.12 ? GUM : blend(rgb('#e8a890'), rgb('#b05a50'), clamp(0.3 + 0.5 * lumps(x * 2, y * 4, z * 2))), wet: 1 }), { dent: ([, y]) => 1 - 0.1 * bump(y + 0.1, 0, 0.15), sides: 16, rings: 12 });
  tooth(s, [0, 0.65, 0.72], [-0.35, 0, 0], 1, 1.1, 3); return s.finish();
}

const V = (x, y, z) => new THREE.Vector3(x, y, z), POLES = [V(1, 0.25, -0.8), V(-1, 0.25, -0.8)];
/** Where its hands are, from its own point of view, for side 1. hand: [out, up, forward]; fist: how closed; fast: how quickly it gets there. */
function handsFor(boss, time, side, spin) {
  const { state, clock, sent } = boss, tap = Math.max(0, Math.sin(time * 2.1 + side)) ** 6;
  switch (state) {
    case 'intro': return clock < 3.4 ? { hand: [9, -1.6, 4.5], fist: 0.2 } : { hand: [10.5, 3 + Math.sin(time * 6) * 0.3, 5], fist: 0, fast: 9 };
    case 'hungry': case 'starving': return { hand: [9.4, Math.sin(clock * 15 + (side > 0 ? 0 : Math.PI)) * 3 + 0.4, 6], fist: 1, fast: 26 }; // it wants its dinner
    case 'dazed': return { hand: [2.6 + Math.sin(time * 9) * 0.3, 4.4 + Math.sin(time * 13 + side) * 0.3, 8.7], fist: 0.5, fast: 12 }; // both hands on its poor mouth
    case 'lick': { const t = clock - sent * (LICK.aim + LICK.lash + LICK.stuck), hit = t > LICK.aim; return { hand: [hit ? 8.4 : 10.4, hit ? -2 : 1.5 + clamp(t / LICK.aim) * 3.4, hit ? 7 : 1.5], fist: hit ? 0.9 : 0.1, fast: hit ? 30 : 9 }; }
    case 'sweep': return { hand: [9.2, -1.9, side * spin > 0 ? 6.5 : 2.5], fist: 0.7, fast: 8 };
    case 'gulp': return clock < 1.35 ? { hand: [7.4, 1.5 + Math.sin(time * 14 + side) * 0.5, 8.4], fist: 0.3 + 0.5 * Math.sin(time * 14 + side), fast: 10 } : { hand: [3.4, 0.4, 7.6], fist: 0.6, fast: 9 }; // grabby, and then a rub over the belly
    case 'spit': case 'nails': return { hand: [6.2, 2.2, 8.2], fist: 0.7, fast: 12 };
    case 'flop': return clock < 0.6 ? { hand: [9, -2, 3], fist: 0.6, fast: 14 } : boss.y > -3 ? { hand: [9.6, 11 + Math.sin(time * 16 + side) * 0.8, 1.5], fist: 0, fast: 12 } : { hand: [11.5, -1.5, 3], fist: 0, fast: 22 };
    case 'breath': return clock < BREATH.warn ? { hand: [6 + clock, 2.6 + clock * 1.8, -1 - clock], fist: 0.9, fast: 6 } : { hand: [8.5, 1, 8.5], fist: 0, fast: 24 };
    case 'dying': case 'grab': return clock < 1.7 && state === 'dying' ? { hand: [8.5 + Math.sin(clock * 13 + side) * 2, 4 + Math.sin(clock * 17 + side * 2) * 5, 5], fist: 0, fast: 16 } : { hand: [side > 0 ? 8.4 : 6.4, side > 0 ? 0.5 : -0.5, 6.6], fist: 0.35, fast: 4 };
    default: return { hand: [8.9 + Math.sin(time * 0.6 + side) * 0.5, side > 0 ? -1.7 + tap * 0.6 : -1.7 + Math.max(0, Math.sin(time * 0.43)) ** 8 * 9, side > 0 ? 6.2 : 4.4], fist: 0.25, fast: 6, drum: side > 0 ? 1 : 0 }; // one drums on the water. The other sometimes scratches
  }
}

export class ToelickerView extends BossView {
  constructor(scene) {
    const flesh = hide({ rim: '#ffb0a0', grain: 14 }), toe = fleshToe();
    super(scene, { ring: '#ff8fb4', bolt: '#b8923a', core: '#fff6d0' }, () => toe(flesh).root);
    this.fur = hide({ rim: '#7ac070', grain: 7, wind: 1.3 }); this.wet = hide({ rim: '#ffd0e0', grain: 9, rough: 0.1 });
    const { root, joints } = fleshHeap()(this.fur); this.heap = root; this.joints = joints; this.root.add(root);
    this.tongues = [0, 1].map(() => { const t = new Live(this.wet, RINGS, 14, tongueLook, () => 0.58); t.mesh.visible = false; scene.add(t.mesh); return t; });
    const spirit = hide({ rim: '#c8ff9a', grain: 18, ghost: 0.5 }), hand = fleshHand();
    this.hands = this.pool(4, () => { const g = new THREE.Group(), h = hand(spirit), arm = new Live(spirit, 34, 10, (k, a) => ({ r: 0.4 + 0.07 * Math.sin(k * 60) + 0.05 * Math.sin(a * 3), tint: blend(SPIRIT, SHADE, 0.35 + 0.35 * Math.sin(a * 3 + k * 20)), wet: 0.6, glow: 0.14 })); g.add(h.root, arm.mesh); g.traverse((o) => { o.frustumCulled = false; }); g.userData = { h, arm }; return g; });
    this.root.traverse((o) => { o.frustumCulled = false; });
    [this.bath] = this.pool(1, () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.CircleGeometry(63, 40).rotateX(-Math.PI / 2), this.flat('#5cc9ba', 0.72)), new THREE.Mesh(new THREE.RingGeometry(59, 63, 40).rotateX(-Math.PI / 2), this.flat('#eafffa'))); g.children[1].position.y = 0.05; for (const o of g.children) o.frustumCulled = false; return g; });
    [this.cloud] = this.pool(1, () => { const g = new THREE.Group(), puff = new THREE.IcosahedronGeometry(1, 2); g.add(new THREE.Mesh(puff, this.flat('#a8d040', 0.35)), new THREE.Mesh(puff, this.flat('#e6ff8a', 0.25))); for (const o of g.children) { o.frustumCulled = false; } return g; });
    this.a = V(0, 0, 0); this.b = V(0, 0, 0); this.c = V(0, 0, 0); this.at = [V(9, -1.5, 5), V(-9, -1.5, 5)]; this.fists = [0, 0]; this.was = V(0, 0, 0); this.push = V(0, 0, 0); this.lagged = { yaw: 0, spin: 0, lift: 0, nod: 0 };
  }
  /** Where a tongue starts: at the back of its mouth, lying in the middle of it. */
  root3(t, from, dir) { for (let i = 0; i < 5; i++) t.path[i].copy(from).addScaledVector(dir, -2.2 + i * 0.55).y -= 0.9 * (1 - i / 5); }
  /** A tongue from one place to another, in a bow. stuck: how flat it lies on what it hit. */
  lay(t, from, to, bow, time, stuck = 0) {
    t.mesh.visible = true; const { path } = t, dir = this.c.subVectors(to, from).setY(0).normalize(); this.root3(t, from, dir);
    for (let i = 5; i <= RINGS; i++) { const k = (i - 5) / (RINGS - 5), p = path[i].lerpVectors(from, to, k); p.y = from.y + (to.y - from.y) * k + Math.sin(k * Math.PI) * bow + Math.sin(k * 9 - time * 11) * 0.16 * k; const s = Math.sin(k * 7 - time * 6) * 0.3 * k * (1 - stuck); p.x += dir.z * s; p.z -= dir.x * s; }
    t.lay(UP, (k) => 1 + stuck * 0.75 * smooth(0.72, 0.95, k) - 0.18 * Math.sin(k * Math.PI) * (1 - stuck));
  }
  /** A tongue slung round the bath, in one piece: out of the mouth, up or down to height y, and level from there. middle: the way the two halves share until they part. */
  sling(t, from, angle, middle, far, y, time) {
    t.mesh.visible = true; const dir = this.c.set(Math.sin(middle), 0, Math.cos(middle)); this.root3(t, from, dir);
    for (let i = 5; i <= RINGS; i++) {
      const k = (i - 5) / (RINGS - 5), d = far * k, e = Math.min(1, d / Math.min(13, far * 0.8)), s = ease(e), out = Math.min(1, d / 9), a = middle + (angle - middle) * smooth(0, 11, d), x = Math.sin(a), z = Math.cos(a);
      t.path[i].set(mix(from.x + x * d, x * d, out), from.y + (y - from.y) * s + Math.sin(k * 14 - time * 11) * 0.14 * out, mix(from.z + z * d, z * d, out));
    }
    t.lay(UP);
  }
  /** The hands that come for you and your friends. */
  grabs(boss, time) {
    this.hands.forEach((g, i) => {
      const at = boss?.state === 'grab' && boss.clock > GRAB.show && boss.prey?.[i];
      g.visible = !!at;
      if (!at) return;
      const { h: { root, joints: j }, arm } = g.userData, late = boss.clock > GRAB.hold, h = boss.handFor(at.from), p = late && at.now ? { ...at.now, y: at.now.y + 0.9 } : h, l = boss.maw(), out = this.a.set(p.x - l.x, 0, p.z - l.z);
      const far = Math.max(0.01, out.length()); out.divideScalar(far);
      root.position.set(p.x - out.x * 0.35, p.y + 0.55, p.z - out.z * 0.35); root.rotation.set(0.25 - h.closed * 0.15, Math.atan2(out.x, out.z), late ? 0 : Math.sin(time * 5 + i) * 0.2, 'YXZ');
      for (let n = 0; n < 5; n++) { const wave = late ? 0 : Math.sin(time * 6 + n * 0.8) * 0.2; bend(j['low' + n], n === 4 ? 0.2 + h.closed * 0.5 : 0.1 + wave + h.closed * 0.95, n === 4 ? -h.closed * 1.3 : 0); bend(j['high' + n], 0.25 + wave + h.closed * 1.15); }
      const wrist = this.b.set(root.position.x - out.x * 1.5, root.position.y + 0.35, root.position.z - out.z * 1.5);
      arm.path.forEach((v, n) => { const k = n / 34; v.set(l.x + (wrist.x - l.x) * k, l.y + (wrist.y - l.y) * k + Math.sin(k * Math.PI) * Math.min(3, far * 0.15) + Math.sin(k * 8 - time * 5) * 0.2 * (1 - k), l.z + (wrist.z - l.z) * k); }); arm.lay(UP);
    });
  }
  update(boss, dt, time) {
    this.grabs(boss, time);
    this.air(boss, time);
    this.root.visible = !!boss && boss.state !== 'gone';
    const f = boss?.flood;
    this.bath.visible = !!f && f.k > 0.02;
    if (this.bath.visible) { this.bath.position.set(0, boss.water + Math.sin(time * 2) * 0.12, 0); this.bath.rotation.y = time * 0.05; }
    const puff = boss?.state === 'breath' ? (boss.clock - BREATH.warn) / (BREATH.fire + 0.25) : -1;
    this.cloud.visible = puff > 0 && puff < 1;
    if (this.cloud.visible) { const l = boss.lips(); this.cloud.position.set(l.x, l.y, l.z); this.cloud.children.forEach((o, i) => { o.scale.setScalar(3 + puff * (i ? 38 : 48)); o.rotation.y = time * (i ? 3 : -2); }); }
    for (const t of this.tongues) { t.mesh.visible = false; if (!boss?.sweeps.length) t.swept = null; }
    this.glide ??= new Glide(['head', 'jaw', 'brow', 'lidL', 'lidR', 'pupilL', 'pupilR'].map((n) => this.joints[n])); this.turning ??= new Glide([this.heap], { time: 0.5, move: false });
    if (!this.root.visible) { this.glide.reset(); this.turning.reset(); this.fresh = true; return; }
    this.glide.restore(); this.turning.restore();
    const { joints: j, lagged: g } = this, { state, clock } = boss, soft = (rate) => 1 - Math.exp(-dt * rate), breath = Math.sin(time * 1.9), alive = 1 - boss.dark;
    // How it swings: the hair and the head come a little after the rest.
    if (this.fresh) { this.was.set(boss.x, boss.y, boss.z); g.yaw = boss.yaw; g.spin = g.nod = 0; this.push.set(0, 0, 0); }
    if (dt > 0) {
      const turn = Math.atan2(Math.sin(boss.yaw - g.yaw), Math.cos(boss.yaw - g.yaw)); g.yaw = boss.yaw; g.spin = mix(g.spin, clamp(turn / dt, -5, 5), soft(5));
      this.push.lerp(this.a.set(this.was.x - boss.x, this.was.y - boss.y, this.was.z - boss.z).multiplyScalar(0.05 / dt).clampLength(0, 1.6), soft(7)); g.nod = mix(g.nod, clamp((boss.y - this.was.y) / dt * 0.012, -0.25, 0.25), soft(6)); this.was.set(boss.x, boss.y, boss.z);
    }
    const quiver = ['hungry', 'starving'].includes(state) ? 1 : 0, blow = puff > 0 && puff < 1.4 ? 1 : 0, u = this.fur.userData;
    u.time.value = time; u.push.value.copy(this.push).addScaledVector(this.b.set(-Math.sin(boss.yaw), 0.15, -Math.cos(boss.yaw)), blow * 0.8 + quiver * 0.15 * Math.sin(time * 40)); u.twirl.value = -g.spin * 0.035;
    const fat = 1 + breath * 0.012 - boss.squash * 0.5;
    this.heap.position.set(boss.x, boss.y, boss.z); this.heap.scale.set(fat * (boss.full ? 1.1 : 1), 1 + boss.squash, fat * (boss.full ? 1.1 : 1));
    this.heap.position.y += boss.fall * LIE.up; this.heap.rotation.set(0, boss.yaw, boss.fall * LIE.roll, 'YXZ');
    const chew = boss.full ? Math.max(0, Math.sin(time * 9)) * 0.09 : 0, smack = state === 'sniff' && !boss.full ? Math.max(0, Math.sin(time * 1.3)) ** 14 * 0.1 : 0;
    bend(j.head, -boss.mouth * 0.56 - boss.fall * 0.15 - chew - smack + g.nod - (state === 'breath' && clock < BREATH.warn ? 0.18 * ease(clamp(clock / BREATH.warn)) : 0), -g.spin * 0.05 * alive, (Math.sin(time * 0.7) * 0.05 + g.spin * 0.035 + quiver * Math.sin(time * 34) * 0.03) * alive);
    j.jaw.position.z = j.jaw.userData.at[2] + boss.mouth * 1.1; bend(j.jaw, boss.mouth * 0.17 + chew * 0.6 + quiver * Math.sin(time * 38) * 0.05, Math.sin(time * 9) * 0.05 * (boss.full ? 1 : 0));
    j.uvula.scale.setScalar(1); bend(j.uvula, Math.sin(time * 3.1) * 0.12 + blow * 0.9 + quiver * Math.sin(time * 30) * 0.4, 0, Math.sin(time * 2.3) * 0.15);
    const sniff = state === 'sniff' || state === 'gulp' ? Math.max(0, Math.sin(time * 11)) * Math.max(0, Math.sin(time * 1.7)) : 0; j.nose.scale.set(1 + sniff * 0.16, 1 - sniff * 0.06, 1 + sniff * 0.08); bend(j.nose, -sniff * 0.16);
    for (let i = 0; i < 6; i++) { const k = (time * (0.35 + i * 0.06) + i * 0.37) % 1, long = boss.mouth > 0.2 ? smooth(0, 0.7, k) * (1.4 + (i % 3) * 0.8) * boss.mouth : 0.01; j['drool' + i].visible = !boss.fall; j['drool' + i].scale.set(1, Math.max(0.01, long * (k > 0.86 ? (1 - k) / 0.14 : 1)), 1); bend(j['drool' + i], boss.mouth * 0.5, 0, -g.spin * 0.1); }
    j.foam.visible = !boss.fall && boss.y < -2.5; j.foam.rotation.y = -boss.yaw + time * 0.07; j.foam.position.y = -2.5 + Math.sin(time * 1.8) * 0.12 - (boss.y + 4.5) * 0.9;
    bend(j.cap, -Math.min(0.2, boss.mouth * 0.08), 0, g.spin * 0.05); bend(j.duck, g.nod * 1.5, Math.sin(time * 0.8) * 0.5, Math.sin(time * 3.1) * 0.12 + g.spin * 0.16);
    const eager = state === 'gulp' || state === 'intro';
    bend(j.brow, 0, 0, Math.sin(time * 0.9) * 0.05 + (state === 'sniff' ? 0.1 * Math.sin(time * 0.37) : 0)); j.brow.position.y = j.brow.userData.at[1] - (boss.enraged ? 0.55 : 0) + (eager ? 0.7 : 0) + quiver * Math.sin(time * 26) * 0.12;
    const daze = state === 'dazed' || (state === 'dying' && !boss.dark), blink = Math.sin(time * 0.8) > 0.985 || boss.lids < 0.9, dart = Math.floor(time * 0.9), look = [0, 0.25, -0.2, 0, 0.35, -0.3, 0.1][dart % 7];
    for (const [n, side] of [['L', 1], ['R', -1]]) {
      j['dead' + n].visible = boss.dark > 0.5; j['pupil' + n].visible = j['lid' + n].visible = !j['dead' + n].visible;
      bend(j['lid' + n], blink ? 1.25 : eager ? -0.85 : quiver ? -0.5 : boss.enraged ? 0.32 : 0.12, 0, side * (boss.enraged ? -0.25 : -0.1)); // grumpy, unless there is a toe about
      const a = time * 9 * side; bend(j['pupil' + n], daze ? Math.sin(a) * 0.45 : 0.24 + (state === 'lick' ? -0.35 * +(clock % 0.9 < 0.5) : 0), daze ? Math.cos(a) * 0.45 : -side * 0.1 + look); const wide = eager ? 1.02 : quiver ? 0.97 : 1; j['pupil' + n].scale.setScalar(wide);
    }
    // Arms.
    for (const i of [0, 1]) {
      const side = i ? -1 : 1, n = i ? 'R' : 'L', p = handsFor(boss, time, side, g.spin), at = this.at[i], k = this.fresh ? 1 : soft(p.fast ?? 7); at.lerp(this.a.set(p.hand[0] * side, p.hand[1], p.hand[2]), k); this.fists[i] = mix(this.fists[i], p.fist, k);
      reach(j['arm' + n], j['fore' + n], [UPPER, FORE], at, POLES[i]);
      const flat = smooth(0.5, -1.5, at.y); bend(j['hand' + n], -1.15 * flat - 0.2 * (1 - flat) + 0.5 * this.fists[i], 0, 0);
      for (let m = 0; m < 4; m++) { const drum = p.drum ? Math.max(0, Math.sin(time * 9 - m * 0.9)) * Math.max(0, Math.sin(time * 0.9)) * 0.5 : 0, c = this.fists[i]; bend(j[`f${n}${m}`], -0.15 - drum + -c * 1.1, 0, 0); bend(j[`g${n}${m}`], -0.2 - c * 1.5, 0, 0); }
    }
    this.fresh = false; this.glide.update(dt); this.turning.update(dt);
    const lips = boss.maw(), from = this.a.set(lips.x, lips.y, lips.z);
    if (boss.sweeps.length) from.sub(boss).applyAxisAngle(UP, -boss.yaw).applyQuaternion(this.heap.quaternion).add(boss); // it may still be turning round
    if (boss.sweeps.length) { const middle = boss.sweeps.reduce((s, o) => s + o.angle, 0) / boss.sweeps.length; boss.sweeps.forEach((s, i) => {
      const t = this.tongues[i];
      if (!t) return;
      const y = s.y + (s.high > 0.5 ? SWEEP.high : SWEEP.low), k = 1 - Math.exp(-9 * dt);
      if (!t.swept) t.swept = { y, far: 6 };
      t.swept.y += (y - t.swept.y) * k; t.swept.far += (SWEEP.reach * (s.live > 0.5 ? 0.92 : 0.36) - t.swept.far) * k;
      this.sling(t, from, s.angle, middle, t.swept.far, t.swept.y, time);
    }); }
    else if (boss.out > 0.05) { const to = this.b.set(boss.tip.x, boss.tip.y + 0.4, boss.tip.z).lerp(from, 1 - Math.min(1, boss.out)), hit = state === 'lick' && clock - boss.sent * (LICK.aim + LICK.lash + LICK.stuck) > LICK.aim + LICK.lash * 0.8 ? 1 : 0; this.flatten = mix(this.flatten ?? 0, hit, soft(hit ? 40 : 9)); this.lay(this.tongues[0], from, to, state === 'lick' ? 4 : state === 'dazed' ? 0.5 : 1.2, time, this.flatten); }
    this.fur.userData.flash.value = Math.min(0.16, boss.flash * 1.6); this.wet.userData.flash.value = Math.min(0.1, boss.flash * 1.6) + (boss.blow ? 0.05 : 0); // it lights up when you can punch it
    this.fur.userData.pulse.value = 1 + (boss.enraged ? 0.35 + 0.35 * Math.sin(time * 5) : 0);
  }
}
