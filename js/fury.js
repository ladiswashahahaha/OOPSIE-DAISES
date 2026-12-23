// The gardener's body once he is angry: as big as a house, hunched over, on roots for legs, with gloves that nearly
// touch the ground. First with a grin that is far too happy; and when he has counted to three, his head cracks open and
// there is somebody else inside. Built with flesh.js, in metres when his size is 1. Looks only: see grudge.js for the rest.
import * as THREE from 'three';
import { HAT, SWING, BALL } from './grudge.js';
import { Flesh, Live, TAU, along, blend, bump, clamp, ease, hide, lumps, mix, rgb, smooth } from './flesh.js';
import { FACE, paintEyes, paintFace, skinAt } from './wrongface.js';
import { bend, reach } from './sculpt.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const CLAY = rgb('#a84e2a'), BURNT = rgb('#4a2214'), SOOT = rgb('#120a08'), BARK = rgb('#5a4030'), PITH = rgb('#a8865a'), DARKBARK = rgb('#20140e'), MOSS = rgb('#4c7a24'), LEAF = rgb('#5fae2e'), DEEPLEAF = rgb('#1f4a1a'), SHELL = rgb('#e2d5b8'), GRIME = rgb('#7a6a4c'), STRAW = rgb('#d8b050'), OLDSTRAW = rgb('#7a5520'), SEA = rgb('#2f8fd0'), GLOVE = rgb('#e8a820'), MUD = rgb('#5a3a18'), IVORY = rgb('#ece0bc'), PLAQUE = rgb('#8a6a2c'), GUM = rgb('#8a1e34'), BLACK = rgb('#050305'), WHITE = rgb('#f6f2ec'), BLOOD = rgb('#c01a1a'), THORN = rgb('#e8d8a0'), STEEL = rgb('#8f8ba6');
const HIP = 3, SHOULDER = V(2.05, 2.55, 0.25), ARM = [2.45, 2.35], LEG = [1.62, 1.5], ANKLE = 0.42, PACE = 8.4; // metres for a left and a right
const HEAD = V(0, 7.6, 0.45), VINES = 7, NECK = 18;

const bark = (x, y, z, much = 1) => { const ridge = 0.5 + 0.5 * Math.sin(x * 7 + lumps(x, y * 0.6, z) * 6 + z * 5), v = lumps(x * 1.3, y * 0.9, z * 1.3); return { tint: blend(blend(BARK, PITH, clamp(0.35 * ridge + 0.3 * v) * much), blend(DARKBARK, MOSS, smooth(0.2, 0.7, v)), 0.55 * (1 - ridge)), wet: 0.12 }; };
/** A few roots that grew round each other: how far the surface sticks out. */
const twist = (t, a) => 1 + 0.17 * Math.abs(Math.sin(a * 1.5 + t * 5)) - 0.08 + 0.05 * Math.sin(a * 5 - t * 11);
const spike = (s, at, to, w = 0.09) => s.tube([[...at, w], [...to, 0.005]], { tint: THORN, wet: 0.4 }, { sides: 6, steps: 2 });
const chip = (p) => ([x, y]) => (Math.abs(x) ** p + Math.abs(y) ** p + 0.02) ** (-1 / p);

function pot(s) {
  const wide = [[-0.3, 1.2], [0, 1.32], [1.2, 1.62], [2.35, 1.86], [2.42, 2.12], [3.05, 2.18], [3.2, 2.1]];
  s.joint('body', 'hips', [0, HIP, 0]);
  s.sheet(48, 34, (u, v) => { const a = u * TAU, y = -0.3 + 3.5 * v, r = along(wide, y) + 0.05 * lumps(Math.sin(a) * 2, y, Math.cos(a) * 2), bite = y > 2.4 ? 0.5 * smooth(0.35, 0.6, lumps(Math.sin(a) * 2.4 + 5, 3, Math.cos(a) * 2.4)) * smooth(2.4, 3.2, y) : 0; return [Math.sin(a) * r, y - bite, Math.cos(a) * r * 0.93]; }, (u, v, [x, y, z]) => {
    const crack = smooth(0.055, 0.012, Math.abs(lumps(x * 1.1 + 7, y * 0.9, z * 1.1))) * smooth(-0.5, 0.2, lumps(x * 0.6, y * 0.6 + 40, z * 0.6)), old = lumps(x * 1.6, y * 1.6, z * 1.6), damp = smooth(1.1, -0.4, y + old * 0.6);
    return { tint: blend(blend(blend(CLAY, BURNT, clamp(0.25 + 0.4 * old)), blend(MOSS, DEEPLEAF, 0.5), 0.75 * damp), SOOT, crack), wet: 0.15 * (1 - crack) };
  }, { round: true });
  s.ball([0, 2.75, 0], [2, 0.45, 1.85], (u, v, p) => ({ tint: blend(rgb('#2b1a12'), SOOT, 0.5 + 0.5 * lumps(p[0] * 3, p[1] * 3, p[2] * 3)) }), { from: 0, dent: (d) => 1 + 0.1 * lumps(d[0] * 5, d[1] * 5, d[2] * 5) });
  // His apron. It has seen things.
  s.sheet(16, 14, (u, v) => { const x = (u - 0.5) * (2.5 + 0.35 * (1 - v)), torn = v < 0.01 ? 0.32 * Math.abs(Math.sin(u * 19)) + 0.2 * lumps(u * 6, 1) : 0, y = mix(-0.75, 2.25, v) + torn, r = along(wide, Math.max(-0.1, y)) + 0.1, a = x / r; return [Math.sin(a) * r, y, Math.cos(a) * r * 0.95 + 0.06 * Math.sin(u * 14) * (1 - v)]; }, (u, v, [x, y, z]) => ({ tint: blend(blend(LEAF, DEEPLEAF, clamp(0.45 + 0.4 * lumps(x * 2, y * 2, z))), MUD, 0.8 * smooth(0.1, 0.55, lumps(x * 1.1 + 9, y * 1.1, z) + 0.35 * (1 - v))) }));
  s.sheet(10, 5, (u, v) => { const x = (u - 0.5) * 1.35, y = mix(0.55, 1.35, v), r = along(wide, y) + 0.19 + 0.05 * v, a = x / r; return [Math.sin(a) * r, y, Math.cos(a) * r * 0.95]; }, (u, v) => ({ tint: blend(DEEPLEAF, LEAF, 0.25 + 0.5 * +(v > 0.8)) }));
  // Leaves for a collar, and roots that don't fit in there any more.
  for (let i = 0; i < 90; i++) { const a = i * 2.399963, r = ((i * 7919) % 97) / 97; if (Math.cos(a) > 0.8) continue; s.lock([Math.sin(a) * 1.8, 2.95 + r * 0.25, Math.cos(a) * 1.7], [Math.sin(a), 0.7, Math.cos(a)], [Math.sin(a) * 0.8, -0.9, Math.cos(a) * 0.8], 1 + r * 0.9, 0.5, DEEPLEAF, i % 3 ? LEAF : rgb('#a8c848'), { stiff: 0.45 }); }
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.5; s.tube([[Math.sin(a) * 1.6, 2.9, Math.cos(a) * 1.5, 0.13], [Math.sin(a) * 2.15, 3.3, Math.cos(a) * 2.02, 0.12], [Math.sin(a + 0.1) * 2.3, 2.6, Math.cos(a + 0.1) * 2.15, 0.1], [Math.sin(a + 0.25) * 2, 1.7, Math.cos(a + 0.25) * 1.88, 0.03]], (t, b, p) => bark(...p), { sides: 7, steps: 4 }); }
  s.joint('brambles', 'body', [0, 0, 0]); // since he said two
  for (const k of [0, 1]) { const at = (n) => { const a = n * 0.55 + k * 2.5, y = 0.1 + n * 0.095 + k * 0.45, r = along(wide, y) + 0.12; return [Math.sin(a) * r, y, Math.cos(a) * r * 0.95]; }; s.tube(Array.from({ length: 21 }, (_, n) => [...at(n), 0.1]), (t, a) => ({ tint: blend(DEEPLEAF, MOSS, 0.5 + 0.5 * Math.cos(a)), wet: 0.4 }), { sides: 7, steps: 2 }); for (let n = 1; n < 20; n += 0.8) { const p = at(n); spike(s, p, [p[0] * 1.28, p[1] + 0.12, p[2] * 1.28], 0.08); } }
  // Since three, something in there looks back.
  s.joint('peep', 'body', [-1.15, 1.75, 1.32], [0.1, -0.72, 0]);
  s.ball([0, 0, 0], [0.62, 0.5, 0.2], { tint: BLACK }, { dent: (d, a) => 1 + 0.16 * Math.sin(a * 5) * Math.abs(d[0]) + 0.12 * Math.sin(d[1] * 9 + d[0] * 7) });
  s.joint('peeper', 'peep', [0, 0, 0.02]); eyeball(s, 0.36, 0.3);
}
/** An eye that has been open for a while, looking along +z. */
function eyeball(s, r, small, glow = 0.5) {
  s.ball([0, 0, 0], [r, r, r], (u, v, [x, y, z]) => { const out = Math.hypot(x, y) / r; return { tint: blend(blend(WHITE, rgb('#e0b8a0'), smooth(0.65, 1, out)), BLOOD, 0.9 * smooth(0.1, 0.015, Math.abs(lumps(x / r * 3 + r * 9, y / r * 3, z / r))) * smooth(0.45, 0.9, out)), wet: 1, glow }; }, { sides: 26, rings: 20 });
  s.within([0, 0, 0], [Math.PI / 2, 0, 0], () => s.ball([0, 0, 0], [r * 1.02, r * 1.02, r * 1.02], (u, v) => ({ tint: v > 0.35 ? BLACK : rgb('#5a4a18'), wet: 1 }), { from: Math.cos(small), to: 1, sides: 16, rings: 7 }));
}
const tooth = (s, at, turn, w, h, way) => s.within(at, turn, () => s.ball([0, 0, 0], [w, h, 0.15], (u, v, [x, y]) => ({ tint: blend(IVORY, PLAQUE, clamp(0.12 + 0.75 * smooth(0.1, 0.9, 0.5 - way * y / h / 2) + 0.12 * Math.sin(x * 40))), wet: 1, glow: 0.18 }), { dent: ([x, y]) => chip(4)([x, y]) * (way * y > 0 ? 1 - 0.55 * Math.abs(x) * way * y : 1), sides: 12, rings: 9 }));

function head(s) {
  s.joint('head', 'hips', HEAD.toArray());
  const size = [1.78, 1.66, 1.62], dirt = ([x, y, z]) => { const v = lumps(x * 1.2, y * 1.2, z * 1.2), crack = smooth(0.05, 0.01, Math.abs(lumps(x * 0.9 + 3, y * 0.9, z * 0.9 + 8))); return { tint: blend(blend(SHELL, GRIME, clamp(0.25 + 0.5 * v + 0.35 * smooth(0, -1.6, y))), SOOT, 0.85 * crack), wet: 0.35 }; };
  // Before three: his own head, and his own idea of a friendly face.
  s.joint('smile', 'head', [0, 0, 0]);
  const hole = (x, y) => smooth(1.12, 0.86, ((Math.abs(x) / 1.42) ** 3.4 + (Math.abs(y + 0.12) / 1.12) ** 3.4) ** (1 / 3.4));
  s.ball([0, 0, 0], size, (u, v, p) => { const k = p[2] > 0 ? hole(p[0], p[1]) : 0, o = dirt(p); return { tint: blend(o.tint, BLACK, smooth(0.25, 0.7, k)), wet: o.wet }; }, { dent: ([x, y, z]) => 1 + (z > 0 ? 0.045 * bump(hole(x * size[0], y * size[1]) - 0.3, 0, 0.25) - 0.34 * hole(x * size[0], y * size[1]) : 0) + 0.02 * lumps(x * 3, y * 3, z * 3), sides: 56, rings: 44 });
  s.both((side, n) => { const big = side > 0; s.joint('eye' + n, 'smile', [side * 0.6, big ? 0.42 : 0.36, 1.2]); eyeball(s, big ? 0.64 : 0.54, big ? 0.3 : 0.2, 0.62);
    s.joint('brow' + n, 'smile', [side * 0.66, 1.12, 1.62]); for (let i = 0; i < 9; i++) s.lock([-0.55 + i * 0.13, 0.12 - i * 0.015, -0.05], [0, 0.3, 1], [0.75, 0.25, 0.1], 0.5, 0.26, DEEPLEAF, i % 2 ? LEAF : rgb('#9ac83c'), { stiff: 0.3 }); });
  const arc = (x) => 1.42 - 0.27 * x * x;
  s.joint('upper', 'smile', [0, -0.34, 0]);
  s.tube(Array.from({ length: 9 }, (_, i) => { const x = -1.12 + i * 0.28; return [x, 0.14 + 0.2 * x * x, arc(x) - 0.12, 0.17]; }), (t, a, [x]) => ({ tint: blend(GUM, rgb('#d05a6a'), 0.4 + 0.35 * Math.sin(x * 15)), wet: 1 }), { sides: 9 });
  for (let i = 0; i < 9; i++) { const x = -1.06 + i * 0.265; tooth(s, [x, -0.1 + 0.2 * x * x - (i * 5 % 3) * 0.02, arc(x)], [0.06, x * 0.42, 0.07 * ((i * 7) % 3 - 1)], 0.14, 0.27 + (i === 3 || i === 5 ? 0.07 : 0), -1); }
  s.joint('jaw', 'smile', [0, -0.5, 0]);
  s.tube(Array.from({ length: 9 }, (_, i) => { const x = -1 + i * 0.25; return [x, -0.32 + 0.3 * x * x, arc(x) - 0.16, 0.16]; }), (t, a, [x]) => ({ tint: blend(GUM, rgb('#d05a6a'), 0.35 + 0.35 * Math.sin(x * 13)), wet: 1 }), { sides: 9 });
  for (let i = 0; i < 8; i++) { const x = -0.92 + i * 0.263; tooth(s, [x, -0.13 + 0.3 * x * x + (i * 5 % 3) * 0.03, arc(x) - 0.05], [-0.06, x * 0.42, 0.08 * ((i * 11) % 3 - 1)], 0.135, 0.22, 1); }
  // After three: what is left of it, and only the dark behind. The face in it is in wrongface.js.
  s.joint('wrong', 'head', [0, 0, 0]);
  s.sheet(48, 24, (u, v) => { const b = mix(-1.45, 1.5, v), saw = lumps(v * 9, 2) * 0.2 + 0.13 * Math.asin(Math.sin(v * 40)), gap = clamp(1.2 + saw + 0.25 * Math.sin(b * 2)), a = mix(gap, TAU - gap, u), c = Math.cos(b); return [Math.sin(a) * c * size[0] * 1.04, Math.sin(b) * size[1] * 1.04, Math.cos(a) * c * size[2] * 1.04]; }, (u, v, p) => { const o = dirt(p); o.tint = blend(o.tint, SOOT, 0.75 * smooth(0.06, 0, Math.min(u, 1 - u))); return o; });
  s.ball([0, -0.15, 0], [1.66, 1.85, 1.55], { tint: rgb('#020203') });
  // The straw hat stays on, whichever of them it is.
  s.joint('hat', 'head', [0, 1.22, -0.12], [-0.14, 0, 0.07]);
  const weave = (u, v, [x, y, z]) => { const r = Math.hypot(x, z); return { tint: blend(STRAW, OLDSTRAW, clamp(0.3 + 0.28 * Math.sin(r * 22) * Math.sign(Math.sin(Math.atan2(x, z) * 40)) + 0.4 * lumps(x * 1.3, y, z * 1.3))) }; };
  s.sheet(56, 9, (u, v) => { const a = u * TAU, r = mix(3.05, 1.2, v); return [Math.sin(a) * r, 0.12 - 0.3 * (1 - v) ** 2 + 0.17 * Math.sin(a * 3 + 1) * (1 - v) + (Math.cos(a) > 0.2 ? 0.16 * (1 - v) : 0), Math.cos(a) * r * 0.94]; }, weave, { round: true });
  s.ball([0, 0.05, 0], [1.42, 1.18, 1.34], weave, { from: 0, dent: ([x, y, z]) => ((Math.abs(x) ** 3 + Math.abs(y) ** 3 + Math.abs(z) ** 3) ** (-1 / 3)) * (1 - 0.16 * bump(x, y - 1, 0.35, 0.5)), sides: 30 });
  s.sheet(30, 2, (u, v) => { const a = u * TAU, r = 1.47 - v * 0.05; return [Math.sin(a) * r, 0.12 + v * 0.36, Math.cos(a) * r * 0.945]; }, (u) => ({ tint: blend(SEA, rgb('#174a78'), 0.5 + 0.5 * lumps(u * 20, 1)) }), { round: true });
  for (let i = 0; i < 76; i++) { const a = i * 2.399963, r = 2.92; s.lock([Math.sin(a) * r, -0.14 + 0.17 * Math.sin(a * 3 + 1) + (Math.cos(a) > 0.2 ? 0.15 : 0), Math.cos(a) * r * 0.94], [Math.sin(a), 0, Math.cos(a)], [Math.sin(a + (i % 5 - 2) * 0.3), -0.45, Math.cos(a + (i % 5 - 2) * 0.3)], 0.35 + (i % 7) * 0.08, 0.09, OLDSTRAW, STRAW, { steps: 2 }); }
  s.both(() => s.ball([0.36, 0.42, 1.36], [0.31, 0.22, 0.07], { tint: rgb('#0a0910'), wet: 1 }, { dent: chip(3) })); s.tube([[-0.14, 0.48, 1.42, 0.04], [0.14, 0.48, 1.42, 0.04]], { tint: rgb('#0a0910'), wet: 1 }, { sides: 6 });
  s.joint('sprout', 'hat', [0.1, 1.1, 0]); s.tube([[0, -0.1, 0, 0.09], [0.05, 0.4, 0, 0.07], [0, 0.85, 0.05, 0.05]], { tint: MOSS, wet: 0.4 }, { sides: 7 });
  for (const side of [1, -1]) s.sheet(6, 10, (u, v) => { const w = 0.34 * Math.sin(Math.PI * Math.min(1, v * 0.97 + 0.03)) ** 0.8, x = (u - 0.5) * 2 * w; return [side * v * 1.05, 0.8 + 0.42 * Math.sin(v * 2.2) + Math.abs(x) * 0.25, x]; }, (u, v) => ({ tint: blend(LEAF, DEEPLEAF, clamp(0.8 * bump(u - 0.5, 0, 0.12) + 0.4 * v)), wet: 0.5 }));
}

function limbs(s) {
  s.both((side, n) => {
    const woody = (t, a, p) => bark(...p);
    s.joint('arm' + n, 'body', [SHOULDER.x * side, SHOULDER.y, SHOULDER.z]);
    s.ball([0, 0.05, 0], [0.75, 0.68, 0.72], (u, v, [x, y, z]) => ({ tint: blend(CLAY, BURNT, clamp(0.4 + 0.5 * lumps(x * 2, y * 2, z * 2))) }), { from: -0.35, dent: (d, a) => 1 + 0.05 * Math.sin(a * 6) }); // a piece of pot for a shoulder
    s.tube([[0, 0.3, 0, 0.46], [0, -0.7, 0, 0.42], [0, -1.7, 0, 0.36], [0, -ARM[0], 0, 0.42]], woody, { sides: 16, lump: twist });
    s.joint('fore' + n, 'arm' + n, [0, -ARM[0], 0]);
    s.tube([[0, 0.25, 0, 0.36], [0, -0.7, 0, 0.44], [0, -1.6, 0, 0.36], [0, -ARM[1], 0, 0.28]], woody, { sides: 16, lump: twist });
    for (let i = 0; i < 6; i++) { const a = i * 2.1, y = -0.3 - i * 0.24; spike(s, [Math.sin(a) * 0.35, y, Math.cos(a) * 0.35], [Math.sin(a) * 0.78, y + 0.18, Math.cos(a) * 0.78]); }
    const rubber = (t, a, [x, y, z]) => { const m = lumps(x * 2.2 + 4, y * 2.2, z * 2.2); return { tint: blend(blend(GLOVE, rgb('#a86a10'), clamp(0.3 + 0.4 * m)), MUD, 0.85 * smooth(0.15, 0.6, m + 0.25 * smooth(-0.6, -2, y))), wet: 0.3 }; };
    s.joint('hand' + n, 'fore' + n, [0, -ARM[1], 0]);
    s.tube([[0, 0.55, 0, 0.62], [0, 0.35, 0, 0.5], [0, 0, 0, 0.42], [0, -0.55, 0, 0.66, 0.42], [0, -1.05, 0, 0.62, 0.36]], rubber, { sides: 16, lump: (t, a) => (t < 0.15 ? 1 + 0.05 * Math.sin(a * 9) : 1) });
    for (let i = 0; i < 4; i++) {
      const thumb = i === 3, x = thumb ? -0.55 : -0.42 + i * 0.42, l = thumb ? 0.55 : [0.68, 0.76, 0.64][i];
      s.joint(`f${n}${i}`, 'hand' + n, [x * side, thumb ? -0.4 : -0.98, 0.05], [0, 0, thumb ? -0.75 * side : (i - 1) * 0.16 * side]); s.tube([[0, 0.2, 0, 0.25], [0, -l, 0, 0.23]], rubber, { sides: 10 });
      s.joint(`g${n}${i}`, `f${n}${i}`, [0, -l, 0]); s.tube([[0, 0.08, 0, 0.23], [0, -l * 0.6, 0, 0.22], [0, -l * 0.95, 0, 0.15]], rubber, { sides: 10 });
      spike(s, [0, -l * 0.8, 0.02], [0, -l * 1.55, 0.14], 0.1); // they came through
    }
    s.joint('leg' + n, 'hips', [0.8 * side, HIP, 0]); s.tube([[0, 0.35, 0, 0.62], [0, -0.7, 0, 0.5], [0, -LEG[0], 0, 0.42]], woody, { sides: 16, lump: twist });
    s.tube([[0, 0.4, 0, 0.74], [0, -0.5, 0, 0.72], [0, -0.95, 0, 0.78]], (t, a, [x, y, z]) => ({ tint: blend(rgb('#6a5a3a'), MUD, clamp(0.4 + 0.5 * lumps(x * 2, y * 2, z * 2) + 0.5 * smooth(0.85, 1, t))) }), { sides: 18, lump: (t, a) => 1 + 0.05 * Math.sin(a * 5 + t * 3) }); // shorts
    s.joint('shin' + n, 'leg' + n, [0, -LEG[0], 0]); s.tube([[0, 0.3, 0, 0.4], [0, -0.6, 0, 0.4], [0, -LEG[1], 0, 0.3]], woody, { sides: 14, lump: twist });
    s.joint('foot' + n, 'shin' + n, [0, -LEG[1], 0]);
    s.tube([[0, -0.02, -0.45, 0.3], [0, 0.02, 0, 0.42, 0.4], [0, -0.1, 0.75, 0.5, 0.26], [0, -0.16, 1.15, 0.52, 0.18]], (t, a, p) => bark(...p, 1.4), { sides: 14 });
    for (let i = 0; i < 5; i++) { const x = -0.4 + i * 0.2; s.tube([[x, -0.16, 1.05, 0.13], [x * 1.25, -0.12, 1.35, 0.13], [x * 1.4, -0.24, 1.6 - i * 0.05, 0.07]], (t, a, p) => bark(...p, 1.8), { sides: 8 }); }
    s.ball([0, -0.35, 0.42], [0.66, 0.09, 1.32], (u, v, [x, y, z]) => ({ tint: blend(SEA, MUD, clamp(0.35 + 0.5 * lumps(x * 2, 1, z * 2))), wet: 0.4 }), { dent: ([x, , z]) => (Math.abs(x) ** 2.6 + Math.abs(z) ** 2.6 + 0.05) ** (-1 / 2.6), sides: 26, rings: 8 }); // of course he kept them on
    for (const k of [1, -1]) s.tube([[0, 0, 1.02, 0.07], [k * 0.36, 0.22, 0.6, 0.09, 0.06], [k * 0.6, -0.28, 0.1, 0.07]], { tint: rgb('#f0eadc'), wet: 0.3 }, { sides: 7 });
  });
  // His watering can: held at 0,0,0, with the spout ahead.
  s.joint('can', 'body', [0, 1, 3]); const tin = (t, a, [x, y, z]) => ({ tint: blend(blend(SEA, rgb('#1a4a78'), clamp(0.2 + 0.4 * lumps(x, y, z))), rgb('#8a4a20'), 0.8 * smooth(0.25, 0.55, lumps(x * 1.5 + 3, y * 1.5, z * 1.5))), wet: 0.9 });
  s.tube([[0, -2.1, 0, 0.88], [0, -1.9, 0, 0.92], [0, -0.75, 0, 0.78], [0, -0.55, 0, 0.6]], tin, { sides: 20 }); s.tube([[0, -0.65, -0.7, 0.1], [0, -0.05, -0.4, 0.12], [0, 0, 0, 0.12], [0, -0.05, 0.4, 0.12], [0, -0.65, 0.65, 0.1]], { tint: STEEL, wet: 1 }, { sides: 8 });
  s.tube([[0, -1.8, 0.7, 0.27], [0, -1, 1.7, 0.2], [0, -0.35, 2.35, 0.16]], tin, { sides: 10 }); s.tube([[0, -0.4, 2.3, 0.16], [0, -0.12, 2.6, 0.42], [0, -0.08, 2.65, 0.4]], { tint: STEEL, wet: 1 }, { sides: 14 });
}
export const SPOUT = V(0, -0.1, 2.65); // on that can

function flower() {
  const s = new Flesh('flower'); s.joint('flower', null, [0, 0, 0]);
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 8; i++) { const a = (i + ring * 0.5) / 8 * TAU, l = ring ? 0.75 : 1.05; s.within([0, 0, 0], [0, 0, a], () => s.sheet(5, 7, (u, v) => { const w = 0.19 * Math.sin(Math.PI * clamp(v * 0.9 + 0.1)) ** 0.7, x = (u - 0.5) * 2 * w; return [x, 0.2 + v * l, 0.1 * ring + 0.32 * Math.sin(v * 2.4) - Math.abs(x) * 0.3]; }, (u, v) => ({ tint: blend(blend(rgb('#1c040a'), rgb('#8a1220'), smooth(0.1, 0.7, v)), rgb('#2a0c10'), smooth(0.75, 1, v)), wet: 0.6, glow: 0.03 }))); }
  s.joint('eye', 'flower', [0, 0, 0.12]); eyeball(s, 0.36, 0.42, 0.45);
  return s.finish();
}
/** Something painted dot by dot, as it is: no light falls on it and no fog hides it. paint(dot) gets a dot(u, v, colour). */
export function picture(wide, high, paint) {
  const c = document.createElement('canvas'); c.width = wide; c.height = high; const g = c.getContext('2d'); paint((u, v, colour) => { g.fillStyle = colour; g.fillRect(u, v, 1, 1); });
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, fog: false });
}
const GAPE = [0, 0.18, 0.36, 0.55, 0.78, 1], LONG = 4.7, ACROSS = LONG * 2 / 2.9; // how far his mouth is open in each picture, and how long his face is
/** One picture of the face, bent into its shape. */
function faceMesh(open) {
  const { wide, high } = FACE, geo = new THREE.PlaneGeometry(ACROSS, LONG, 24, 36), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.max(0, skinAt(p.getX(i) / ACROSS * 2, 1.02 - (0.5 - p.getY(i) / LONG) * 2.9, open)) * ACROSS * 0.36);
  return new THREE.Mesh(geo, picture(wide, high, (dot) => paintFace(open, (u, v, grey) => { const g = Math.round(grey); dot(u, v, `rgb(${g},${Math.round(g * 0.97)},${Math.round(g * 0.95)})`); })));
}
const FINGERS = [[1, 0, 0, 0], [1, 1, 0, 0], [1, 1, 1, 0], [1, 1, 1, 0.55]]; // one, two, three, three and a half

export class Fury {
  constructor() {
    this.material = hide({ rim: '#7a90d0', grain: 9, rough: 0.2, lit: 0.13, wind: 0.6 });
    const s = new Flesh('fury'); s.joint('hips', null, [0, 0, 0]); pot(s); head(s); limbs(s); Object.assign(this, s.finish()(this.material));
    const neck = (k, a) => ({ r: (0.62 - 0.2 * bump(k - 0.55, 0, 0.3)) * twist(k * 2, a), ...bark(Math.sin(a) + k * 2, k * 4, Math.cos(a)) }), stem = (k, a) => { const ring = Math.round(k * 44), side = Math.round((a / TAU) * 8) % 8, sharp = ring > 2 && ring < 42 && ring % 3 === 0 && side === (ring * 5) % 8; return { r: (0.2 - 0.12 * k) * (sharp ? 3.4 : 1), tint: sharp ? THORN : blend(DEEPLEAF, MOSS, clamp(0.5 + 0.5 * Math.cos(a) + 0.3 * Math.sin(k * 30))), wet: 0.4 }; };
    this.neck = new Live(this.material, NECK, 14, neck); this.root.add(this.neck.mesh);
    const bloom = flower(); this.vines = Array.from({ length: VINES }, () => { const v = new Live(this.material, 44, 8, stem), f = bloom(this.material); this.root.add(v.mesh, f.root); return { v, f }; });
    // Under the grin is another face, with those eyes. They are always on you: whoever draws this is who they look at.
    const { wide, high } = FACE, sight = new THREE.PlaneGeometry(ACROSS, LONG); this.watcher = V(0, 8, 20); this.face = new THREE.Group(); this.face.position.set(0, -0.62, 1.2); this.joints.wrong.add(this.face);
    this.masks = GAPE.map(faceMesh); [this.balls, this.irises] = ['ball', 'iris'].map((what) => new THREE.Mesh(sight, picture(wide, high, (dot) => paintEyes(dot, what))));
    this.balls.position.z = 0.151 * LONG; this.irises.position.z = 0.155 * LONG; this.face.add(...this.masks, this.balls, this.irises);
    const see = (r, sc, camera) => { this.watcher.setFromMatrixPosition(camera.matrixWorld); }; this.root.traverse((o) => { o.frustumCulled = false; if (o.isMesh) o.onBeforeRender = see; });
    this.hands = [V(2.8, 2, 1), V(-2.8, 2, 1)]; this.grip = [0.3, 0.3]; this.fingers = [0, 0, 0, 0]; this.now = { lean: 0, twist: 0, sink: 0, roll: 0, go: 0, gape: 0, nod: 0, tilt: 0 };
    this.headAt = V(); this.headGo = V(); this.a = V(); this.b = V(); this.c = V(); this.q = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.e = new THREE.Euler(); this.fresh = true; this.struck = 9;
  }
  /** From the world to a place in his own space, or in that of his body. */
  mine(v, body = true) { this.root.worldToLocal(v); if (body) v.sub(this.joints.body.position).applyQuaternion(this.q.copy(this.joints.body.quaternion).invert()); return v; }
  /** What he does with himself: how he leans forward, turns and sinks through his knees, and where his hands are. In his own space, for side 1 (his left) and -1. */
  acting(boss, time) {
    const { state, clock, sent } = boss, wrong = boss.stage > 1, shiver = (f) => Math.sin(time * f), cyc = ((boss.stride ?? 0) / (PACE * boss.size)) * TAU, swing = Math.sin(cyc) * 1.3 * this.now.go;
    const o = { lean: wrong ? 0.34 : 0.2, twist: Math.sin(cyc) * 0.12 * this.now.go, sink: wrong ? 0.35 : 0.12, roll: 0, gape: 0.12, nod: 0, fast: 9, hands: [1, -1].map((s) => (wrong ? { at: [s * (2.5 + 0.12 * shiver(1.3 + s * 0.2)), 4.3 + 0.25 * Math.sin(time * 1.7 + s), 2.9 - s * swing * 0.4], fist: 0.45 + 0.2 * Math.sin(time * 5.3 + s * 2) * (Math.sin(time * 0.9 + s) > 0.5 ? 1 : 0.2) } : { at: [s * 2.95, 1.75 + Math.abs(swing) * 0.25, 0.9 - s * swing * 1.5], fist: 0.4 })) };
    const both = (at, fist) => { o.hands = [1, -1].map((s) => ({ at: [at[0] * s, at[1], at[2]], fist })); };
    switch (state) {
      case 'intro': if (clock > 5.5) { o.lean = -0.12; o.sink = 0.4; o.gape = 1; o.fast = 14; both([4.7, 4.6 + 0.12 * shiver(41), 1.4], 0); } break;
      case 'counts': { const roar = clock > 1.2, n = Math.min(3, boss.stage); if (!roar) { o.lean = -0.02; o.gape = 0.25; o.hands[0] = { at: [2.3, 7.5, 2.5], count: FINGERS[n] }; o.hands[1] = { at: [-2.6, 2.4, 1.2], fist: 1 }; o.fast = 12; } else { o.lean = -0.1; o.gape = 1; o.sink = 0.45; o.fast = 18; both([4.7, 4.9 + 0.12 * shiver(43), 1.2], 0); } break; }
      case 'dazed': o.lean = -0.05; o.gape = 0.7; both([0.95, 7.1 + 0.15 * shiver(17), 2.35], 0.25); o.twist = 0.2 * shiver(3.1); o.sink = 0.6; o.fast = 14; break;
      case 'bloom': { const k = Math.max(0, Math.sin((clock - 0.55) / 0.42 * Math.PI * 2)); o.lean = 0.02; o.gape = 0.8; o.twist = Math.sin(clock * 3) * 0.3; both([4.1 - k * 0.5, 7 + k * 0.7, 1], 0); break; }
      case 'figs': { const t = clock - 0.4, n = Math.floor(t / 0.2), k = (t / 0.2) % 1; o.lean = 0.05; o.gape = 0.6; o.fast = 24; o.hands = [1, -1].map((s) => { const mine = t > 0 && (n % 2 ? 1 : -1) === s; return { at: mine ? [s * 1.7, 8.7, 1 + k * 1.8] : [s * 2.5, 7.4, -1.2], fist: mine ? 0 : 0.8 }; }); break; }
      case 'weeds': { const t = clock - 0.45, k = t < 0 ? clamp((clock - 0.1) / 0.35) * 0.72 : (t / 0.62) % 1, up = t < 0 ? ease(k / 0.72) : k < 0.35 ? 0 : ease(clamp((k - 0.35) / 0.4)) * (k > 0.9 ? 1 - (k - 0.9) * 10 : 1); o.lean = mix(0.75, -0.12, up); o.sink = mix(0.95, 0, up); o.gape = 0.3 + 0.7 * (1 - up); o.fast = up < 0.5 ? 34 : 14; both([mix(1.7, 1.9, up), mix(0.75, 8.6, up), mix(3.9, 0.6, up)], 1); break; }
      case 'hose': o.lean = 0.24; o.twist = -0.1; o.gape = 0.35; o.hands[1] = { at: [-1.25, 4.35 + 0.08 * shiver(9), 2.1], fist: 1 }; o.hands[0] = { at: [0.05, 2.9, 2.75], fist: 0.5 }; break;
      case 'hat': { const t = clock - HAT.wind, n = Math.round(t / 0.6), d = t - n * 0.6, out = boss.sent > 0 && d >= -0.02 && d < 0.3, wind = d < 0 && d > -0.3; o.lean = out ? 0.42 : 0.1; o.twist = out ? 0.55 : -0.5; o.gape = out ? 0.9 : 0.2; o.fast = out ? 30 : 13; o.hands[0] = { at: out ? [2.6, 5, 4.2] : wind || boss.sent ? [-0.8, 5, 3.1] : [1.5, 8.7, 0.9], fist: out ? 0 : 0.9 }; break; }
      case 'paddle': { const k = clamp(this.struck / 0.28); o.twist = mix(-0.4, 0.45, ease(1 - k)); o.lean = 0.15; o.sink = 0.4; o.gape = k < 1 ? 0.9 : 0.25; o.fast = k < 0.7 ? 32 : 9; o.hands[0] = { at: k < 0.7 ? [1.3, 5.4, 4.1] : [3.9, 5.2 + 0.2 * shiver(6), 0.7], fist: 1 }; o.hands[1] = { at: [-3, 3.9, 1.7], fist: 0.2 }; break; }
      case 'vanish': o.lean = 0.45; o.sink = 0.2; o.gape = 1; o.fast = 20; both([2.2, 6.7 + 0.1 * shiver(37), 3.7], 0.15); break;
      case 'sunset': case 'dying': o.lean = 0.1 + 0.15 * shiver(15); o.twist = 0.4 * shiver(11); o.gape = 0.8; both([3.2 + shiver(19), 5.2 + 1.6 * shiver(13), 1.5], 0.1); break;
      case 'ride': case 'swing': { const t = clock - sent * SWING.every, k = clamp(t / SWING.back); o.gape = state === 'ride' ? (boss.lane.on === 3 ? 1 : 0.2) : t > SWING.back - 0.08 && t < SWING.back + SWING.lash + 0.12 ? 1 : 0.15; o.fast = 26; o.sink = state === 'ride' ? 0.75 : 0.3; o.lean = state === 'ride' ? (boss.lane.on === 3 ? 0.42 : 0.05) : boss.high > 0.5 ? (t < SWING.back ? -0.22 * ease(k) : 0.5) : 0.22; break; }
    }
    return o;
  }
  /** riding: on his scooter. bar: the two ends of its handlebar in the world, when he holds it. turn: which way he swings it. grown: 0 to 1, his vines. */
  update(boss, dt, time, { riding = false, bar = null, turn = 0, grown = 0 }) {
    const { root, joints: j, now, a, b, c, q } = this, { state, clock, size, stage } = boss, wrong = stage > 1, soft = (rate) => (this.fresh ? 1 : 1 - Math.exp(-dt * rate)), breath = Math.sin(time * 1.8);
    if (this.fresh) { this.held = 0; this.kept = 0; } // how he holds his head
    const served = boss.ball?.on && !boss.ball.back; if (served && !this.served) this.struck = 0; this.served = served; this.struck += dt;
    now.go = mix(now.go, +this.walking, soft(9));
    const act = this.acting(boss, time), k = soft(act.fast); if (bar) act.twist = turn * 0.5;
    now.lean = mix(now.lean, act.lean, k); now.twist = mix(now.twist, act.twist, soft(bar ? 40 : act.fast)); now.sink = mix(now.sink, act.sink, k); now.gape = mix(now.gape, act.gape, soft(16));
    // Legs: one stands still on the ground while the other one goes.
    const cyc = ((boss.stride ?? 0) / (PACE * size)) % 1, bob = Math.abs(Math.sin(cyc * TAU)) * 0.28 * now.go;
    j.body.position.set(Math.sin(cyc * TAU) * 0.16 * now.go, HIP - now.sink - 0.12 * now.go + bob + breath * 0.03, -now.lean * 0.5); j.body.rotation.set(now.lean * 0.8 + breath * 0.012, now.twist, Math.sin(cyc * TAU) * 0.05 * now.go, 'YXZ');
    for (const [n, side] of [['L', 1], ['R', -1]]) {
      const p = (cyc + (side > 0 ? 0 : 0.5)) % 1, swing = p > 0.5 ? (p - 0.5) * 2 : 0, z = p < 0.5 ? mix(2.1, -2.1, p * 2) : mix(-2.1, 2.1, ease(swing)), up = Math.sin(swing * Math.PI) * 1.05 * now.go, stand = riding ? side * 0.95 : side * -0.35, x = riding ? 0.18 * side : 0.98 * side;
      a.set(mix(x, 0.8 * side, now.go), ANKLE + up, mix(stand, z - 0.15, now.go)); j['leg' + n].position.set(0.8 * side, -0.15, 0).applyQuaternion(j.body.quaternion).add(j.body.position);
      reach(j['leg' + n], j['shin' + n], LEG, a, b.set(side * 0.45, 0, 1)); q.copy(j['leg' + n].quaternion).multiply(j['shin' + n].quaternion).invert(); const pitch = now.go * (p > 0.5 ? mix(0.7, -0.35, swing) * Math.sin(swing * Math.PI) : 0);
      j['foot' + n].quaternion.copy(q).multiply(this.q2.setFromEuler(this.e.set(pitch, side * (riding ? 0.1 : 0.22), 0)));
    }
    // Arms.
    root.updateMatrixWorld(true);
    [1, -1].forEach((side, i) => {
      const n = side > 0 ? 'L' : 'R', h = act.hands[i], at = this.hands[i];
      if (bar) { this.mine(a.copy(bar[i])); at.lerp(a, soft(45)); } else at.lerp(a.set(...h.at).sub(j.body.position).applyQuaternion(q.copy(j.body.quaternion).invert()), k);
      this.grip[i] = mix(this.grip[i], bar ? 1 : h.fist ?? 0, soft(16)); reach(j['arm' + n], j['fore' + n], ARM, at, c.set(side * 0.9, -0.25, -0.75)); const g = this.grip[i];
      bend(j['hand' + n], bar ? -0.5 : h.count ? 0.1 : 0.25 - 0.5 * g, h.count ? Math.PI * 0.9 * side : 0, 0);
      for (let m = 0; m < 4; m++) { const f = h.count ? 1 - h.count[(m + 3) % 4 === 3 ? 0 : m] : g, live = wrong && !h.count ? 0.13 * Math.sin(time * 7 + m * 1.7 + i) : 0; bend(j[`f${n}${m}`], -0.12 - f * 1.35 + live, 0, 0); bend(j[`g${n}${m}`], -0.25 - f * 1.5 + live, 0, 0); }
    });
    // His head is on a root, and always a little late. The other one's keeps still in the air, and then it doesn't.
    const goal = a.set(0, 3.75 + now.sink * 0.35, 0.35).applyQuaternion(j.body.quaternion).add(j.body.position); goal.lerp(HEAD, 0.72); if (state === 'weeds') goal.y -= now.sink * 0.6; root.localToWorld(goal); const loose = (wrong ? 0.95 : 0.55) * size;
    if (this.fresh || this.headAt.distanceTo(goal) > 6 * size) { this.headAt.copy(goal); this.headGo.set(0, 0, 0); }
    const pull = wrong ? 60 : 150, drag = wrong ? 11 : 9, most = Math.min(dt, 0.1); for (let i = 0; i < 4; i++) { const h = most / 4; this.headGo.addScaledVector(b.subVectors(goal, this.headAt), pull * h).multiplyScalar(Math.exp(-drag * h)); this.headAt.addScaledVector(this.headGo, h); }
    b.subVectors(this.headAt, goal); if (b.length() > loose) { b.setLength(loose); this.headAt.copy(goal).add(b); }
    root.worldToLocal(j.head.position.copy(this.headAt)); const off = b.copy(j.head.position).sub(HEAD);
    root.worldToLocal(c.copy(this.watcher)).sub(j.head.position); const yaw = Math.atan2(c.x, c.z), pitch = -Math.atan2(c.y, Math.hypot(c.x, c.z));
    j.smile.visible = !wrong; j.wrong.visible = wrong;
    if (wrong) { // now and then it is suddenly the other way up
      const n = Math.floor(time / 2.3), tilt = state === 'dazed' ? Math.sin(time * 19) * 0.3 : [0, 0.45, 0, -0.6, 0.2, 0, Math.PI, -0.25][n % 8]; now.tilt = mix(now.tilt, tilt, soft(24));
      const jerk = Math.sin(time * 0.73) > 0.72 ? Math.sin(time * 61) * 0.05 : 0; j.head.rotation.set(clamp(pitch, -0.7, 0.8), clamp(yaw, -2.7, 2.7) + jerk, now.tilt, 'YXZ');
      const at = Math.round(clamp(now.gape * 1.05) * (GAPE.length - 1)), lit = 1 + this.material.userData.flash.value * 2; this.masks.forEach((o, i) => { o.visible = i === at; o.material.color.setScalar(lit); });
      root.updateMatrixWorld(true); const to = this.face.worldToLocal(c.copy(this.watcher)), long = Math.max(0.5, to.length()); this.irises.position.x = clamp(to.x / long * 0.18, -0.07, 0.07); this.irises.position.y = clamp((to.y - 1.1) / long * 0.12, -0.035, 0.035);
    } else {
      const mad = now.gape; j.head.rotation.set(clamp(pitch, -0.4, 0.5) * 0.7 - mad * 0.14 - off.z * 0.25 + (state === 'dazed' ? 0.25 * Math.sin(time * 9) : 0), clamp(yaw, -0.9, 0.9) * 0.85, off.x * -0.3 + Math.sin(time * 1.7) * 0.09 + (Math.sin(time * 23) * Math.sin(time * 3.1) > 0.55 ? 0.05 : 0), 'YXZ');
      const grind = mad < 0.3 ? Math.sin(time * 9) * 0.045 : 0; j.jaw.position.set(grind, j.jaw.userData.at[1] - mad * 0.42 + Math.abs(grind) * 0.5, 0); bend(j.jaw, mad * 0.12); j.upper.position.y = j.upper.userData.at[1] + mad * 0.06;
      for (const [n, side] of [['L', 1], ['R', -1]]) { const swell = 1 + 0.13 * mad + (state === 'dazed' ? 0.1 * Math.sin(time * 21) : 0), dart = state === 'dazed' ? [Math.sin(time * 11 * side) * 0.6, Math.cos(time * 11 * side) * 0.6] : [0.06 * Math.sin(time * 37), side * -0.05 + 0.05 * Math.sin(time * 29 + side)]; bend(j['eye' + n], ...dart); j['eye' + n].scale.setScalar(swell); bend(j['brow' + n], 0, 0, side * (-0.45 + mad * 0.25 + 0.06 * Math.sin(time * 5 + side))); j['brow' + n].position.y = j['brow' + n].userData.at[1] + mad * 0.12; }
    }
    bend(j.hat, wrong ? -0.12 : -off.z * 0.12 - now.gape * 0.06, 0, off.x * -0.12); j.hat.position.y = j.hat.userData.at[1] + (wrong ? 0.42 : 0) + Math.max(0, -this.headGo.y) * 0.012; bend(j.sprout, -off.z * 0.7 + 0.1 * Math.sin(time * 3), 0, -off.x * 0.7 + 0.12 * breath);
    j.hat.visible = !(state === 'hat' && boss.hats.length > 0); j.can.visible = state === 'hose'; if (j.can.visible) { j.can.position.copy(this.hands[1]); j.can.position.y -= 0.35; j.can.quaternion.copy(j.body.quaternion).invert().multiply(this.q2.setFromEuler(this.e.set(0.42 + Math.sin(time * 8) * 0.03, 0.1, 0))); }
    j.brambles.visible = stage > 0; j.peep.visible = wrong; if (wrong) { this.mine(c.copy(this.watcher)).sub(j.peep.position); bend(j.peeper, clamp(-c.y / 20, -0.4, 0.4), clamp(Math.atan2(c.x, c.z) + 0.72, -0.6, 0.6), 0); j.peeper.scale.y = (time * 0.37) % 1 < 0.04 ? 0.08 : 1; }
    // What holds it up.
    a.set(0, 2.6, 0.1).applyQuaternion(j.body.quaternion).add(j.body.position); b.set(0, -0.9, -0.35).applyQuaternion(j.head.quaternion.angleTo(this.q2.identity()) > 1.4 ? this.q2 : j.head.quaternion).add(j.head.position);
    for (let i = 0; i <= NECK; i++) { const u = i / NECK; this.neck.path[i].lerpVectors(a, b, u); this.neck.path[i].z -= Math.sin(u * Math.PI) * (wrong ? 0.5 : 0.25); this.neck.path[i].x += Math.sin(u * 6 + time * 1.3) * 0.08; } this.neck.lay(c.set(0, 0, -1));
    this.vines.forEach(({ v, f }, n) => {
      const on = grown > 0.02; v.mesh.visible = f.root.visible = on; if (!on) return;
      const side = (n / (VINES - 1)) * 2 - 1, long = (stage > 2 ? 6.6 : 5.4) * grown * (1 - Math.abs(side) * 0.12), fan = side * 1.15 + Math.sign(side) * 0.42 + 0.1 * Math.sin(time * 0.9 + n), strike = now.gape * 0.8;
      c.set(side * 0.9, 2.3, -1.25).applyQuaternion(j.body.quaternion).add(j.body.position);
      v.path.forEach((p, i) => { const u = i / 44, w = u * u, s1 = Math.sin(u * 2.5) / 0.95 * 0.75 + u * 0.35; p.set(c.x + Math.sin(fan) * long * s1 + Math.sin(time * 1.9 + n * 2 - u * 4) * 0.5 * w, c.y + Math.cos(fan) * long * s1 * 0.82 + 0.6 * u + Math.sin(time * 1.5 + n - u * 5) * 0.35 * w, c.z - 1.5 * Math.sin(u * 2.6) + (2.6 + strike * 1.6) * w * grown); }); v.lay(UP);
      f.root.position.copy(v.path[44]); f.root.scale.setScalar(Math.max(0.01, grown) * (0.72 + 0.08 * Math.sin(time * 2 + n))); root.worldToLocal(a.copy(this.watcher)).sub(f.root.position); f.root.rotation.set(-Math.atan2(a.y, Math.hypot(a.x, a.z)), Math.atan2(a.x, a.z) + 0.15 * Math.sin(time * 1.1 + n * 3), Math.sin(time + n) * 0.3, 'YXZ'); // they have always turned to the light
    });
    this.material.userData.time.value = time; this.fresh = false;
  }
}
