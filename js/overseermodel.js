// What the Overseer looks like: an eye the size of a house in a brass and iron socket, with a shutter over its iris,
// two haloes, nerves with smaller eyes on them, and six wings of blades that wrap round it, flare and beat. Built with sculpt.js, in the units of overseer.js. Looks only: what can be shot and what hurts is there.
import * as THREE from 'three';
import { Glide } from './glide.js';
import { GAZE, R, SPOKE } from './overseer.js';
import { curve } from './bossmodel.js';
import { BossView } from './bossview.js';
import { Sculpt, SECTION, bend, skin } from './sculpt.js';

const TAU = Math.PI * 2;
const IRON = '#77708e', DARK = '#3a3450', BRASS = '#d09a34', WHITE = '#e6d9d2', FLESH = '#8e1622', TOOTH = '#d8cbb0', IRIS = '#ff3f8e', HOT = '#ffd0ea';
const DENSITY = 10;
const iron = { tint: IRON, cell: 'armour' }, dark = { tint: DARK, cell: 'armour' }, brass = { tint: BRASS, cell: 'armour' }, fang = { tint: TOOTH, cell: 'bone', shade: [0.7, 1.1] };
const ROUND = Array.from({ length: 16 }, (_, i) => [Math.sin((i / 16) * TAU), Math.cos((i / 16) * TAU)]);
/** A ball, or part of one, along +z. from and to: -1 (back) to 1 (front). */
const ball = (s, r, from, to, how, steps = 8) => s.limb([0, 0, 0], [0, 0, 1], Array.from({ length: steps + 1 }, (_, i) => { const z = from + (to - from) * (i / steps), w = 2 * r * Math.sqrt(Math.max(0.0001, 1 - z * z)); return [z * r, w, w]; }), { section: ROUND, ...how });
/** A curved shield over the front of the ball, between two angles above the line of sight. */
function lid(s, r, thick, from, to, how) {
  const arc = Array.from({ length: 9 }, (_, i) => from + (to - from) * (i / 8)), at = (a, k) => [Math.sin(a) * k, -Math.cos(a) * k];
  const section = [...arc.map((a) => at(a, 1)), ...arc.slice().reverse().map((a) => at(a, 1 - thick))];
  const rings = Array.from({ length: 11 }, (_, i) => { const a = -1.42 + (2.84 * i) / 10; return [Math.sin(a) * r, 2 * r * Math.cos(a), 2 * r * Math.cos(a)]; });
  s.loft(rings, { ...how, section, matrix: new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1)) });
}

const ivory = { tint: '#d9cbb4', cell: 'bone' }, flesh = { tint: FLESH, cell: 'sinew' }, cable = { tint: DARK, cell: 'ribbed', section: SECTION.round }, pink = { tint: IRIS, cell: 'plain', glow: 1.2 };
const SHUTTERS = 9, NERVES = 5, TILT = 0.42, WINGS = [0.95, 0.12, -0.75]; // WINGS: how high each pair is held
/** A small eye, looking along dir. */
function peeper(s, at, dir, r) {
  const l = Math.hypot(...dir), on = (k) => at.map((v, i) => v + (dir[i] / l) * k * r);
  s.limb(on(-0.7), on(0.75), [[0, r, r], [0.3, r * 1.9, r * 1.9], [0.7, r * 1.9, r * 1.9], [1, r * 1.1, r * 1.1]], { tint: WHITE, cell: 'plain', section: ROUND });
  s.limb(on(0.72), on(0.86), [[0, r * 1.15, r * 1.15], [1, r * 0.8, r * 0.8]], { ...pink, section: SECTION.round });
  s.limb(on(0.84), on(0.96), [[0, r * 0.45, r * 0.45], [1, r * 0.3, r * 0.3]], { tint: '#08040c', cell: 'plain', section: SECTION.round });
}

function sculptEye() {
  const s = new Sculpt(DENSITY);
  s.joint('ball', null, [0, 0, 0]);
  ball(s, R * 0.93, -0.98, 0.86, { tint: WHITE, cell: 'bone', shade: [0.5, 1.1] }, 10);
  for (let i = 0; i < 13; i++) { // veins that crawl in from the edge
    const a = (i / 13) * TAU + (i % 3) * 0.2, on = (z, t) => { const r = R * 0.945, w = Math.sqrt(1 - z * z); return [Math.sin(a + t) * w * r, Math.cos(a + t) * w * r, z * r]; };
    curve(s, [[...on(0.05, 0), 0.42], [...on(0.35, 0.09), 0.34], [...on(0.55, -0.05), 0.24], [...on(0.74, 0.08), 0.08]], { ...flesh, section: SECTION.edge });
    if (i % 2) curve(s, [[...on(0.4, 0.06), 0.24], [...on(0.52, 0.17), 0.16], [...on(0.66, 0.15), 0.05]], { ...flesh, section: SECTION.edge });
  }
  s.joint('iris', 'ball', [0, 0, 0]);
  ball(s, R * 0.965, 0.79, 0.86, { tint: '#3a0a20', cell: 'plain' }, 1);
  ball(s, R * 0.975, 0.835, 0.93, { tint: IRIS, cell: 'sinew', glow: 0.9 }, 2);
  ball(s, R * 0.985, 0.915, 0.97, { tint: HOT, cell: 'sinew', glow: 1.3 }, 1);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, long = i % 3 ? 1.75 : 1.45, on = (r) => [Math.sin(a) * r, Math.cos(a) * r, Math.sqrt(R * R - r * r) * 0.985]; s.limb(on(2.45), on(long), [[0, 0.34, 0.12], [1, 0.04, 0.08]], { tint: '#7a1048', cell: 'plain', glow: 0.5 }); }
  s.joint('pupil', 'iris', [0, 0, R * 0.95]);
  s.limb([0, 0, -0.1], [0, 0, 0.35], [[0, 1.7, 4.2], [0.6, 1.4, 3.8], [1, 0.4, 2.2]], { tint: '#08040c', cell: 'plain', section: SECTION.edge });
  // The shutter: blades that slide in over the iris from under its brass rim.
  for (let i = 0; i < SHUTTERS; i++) {
    s.joint('blade' + i, 'ball', [0, 0, 0]);
    s.slab([[-1.1, 1.2], [1.1, 1.2], [0.9, 0.4], [0.12, -0.5], [-0.45, 0.3]], 0.14, { ...dark, tint: i % 2 ? '#5a5274' : DARK, bevel: 0.06 });
    s.limb([0.88, 0.5, 0.05], [0.12, -0.45, 0.05], [[0, 0.12, 0.2], [1, 0.08, 0.16]], { ...brass, cell: 'plain' });
  }
  s.joint('rim', 'ball', [0, 0, 0]);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU, b = a + TAU / 18, on = (x, r, z) => [Math.sin(x) * r, Math.cos(x) * r, z];
    s.limb(on(a, 2.95, R * 0.8), on(b, 2.95, R * 0.8), [[-0.05, 0.75, 0.8], [1.05, 0.75, 0.8]], i % 3 ? brass : iron);
    if (i % 3 === 0) s.limb(on(a, 3, R * 0.86), on(a, 3.05, R * 0.95), [[0, 0.5, 0.5], [1, 0.3, 0.3]], { ...iron, section: SECTION.round });
  }

  // The socket: a cage round the back, ribs of ivory, and a clockwork that turns it.
  s.joint('socket', null, [0, 0, 0]);
  ball(s, R * 1.04, -0.97, -0.12, { ...dark, shade: [0.7, 1] }, 6);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.16, x = Math.sin(a), y = Math.cos(a);
    curve(s, [[x * 1.6, y * 1.6, -5.5, 1.1], [x * 4.1, y * 4.1, -3.3, 1.3], [x * 5.05, y * 5.05, -0.8, 1.2], [x * 4.95, y * 4.95, 0.6, 0.7]], i % 2 ? ivory : brass, 1.1);
    curve(s, [[x * 2.4 + y * 0.9, y * 2.4 - x * 0.9, -5, 0.5], [x * 4.2 + y * 1.2, y * 4.2 - x * 1.2, -2.7, 0.5], [x * 4.7 + y * 0.9, y * 4.7 - x * 0.9, -0.9, 0.5]], cable);
  }
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, b = a + TAU / 20; s.limb([Math.sin(a) * 4.95, Math.cos(a) * 4.95, -0.5], [Math.sin(b) * 4.95, Math.cos(b) * 4.95, -0.5], [[-0.05, 0.9, 0.7], [1.05, 0.9, 0.7]], i % 5 ? iron : brass); }
  s.both(() => { // the hinges of its lids
    s.limb([4.4, 0, 0], [5.8, 0, 0], [[0, 2.8, 2.8], [0.6, 2.8, 2.8], [1, 1.8, 1.8]], { ...brass, section: ROUND });
    peeper(s, [6, 0, 0.1], [1, 0, 0.35], 0.75);
  });
  s.joint('gear', 'socket', [0, 0, -5]);
  s.limb([0, 0, 0.2], [0, 0, -0.7], [[0, 5, 5], [1, 4.8, 4.8]], { ...brass, section: ROUND });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; s.box([0.8, 0.9, 0.7], { ...brass, at: [Math.sin(a) * 2.7, Math.cos(a) * 2.7, -0.25], turn: [0, 0, -a] }); }
  s.limb([0, 0, -0.6], [0, 0, -1.3], [[0, 2.8, 2.8], [1, 1.6, 1.6]], { ...iron, section: ROUND });
  // Nerves that never let go of whatever it was pulled out of. Each ends in an eye of its own.
  for (let n = 0; n < NERVES; n++) {
    const a = (n / (NERVES - 1) - 0.5) * 2.2, w = n % 2 ? 0.55 : 0.85, long = n === 2 ? 3.4 : 2.7;
    for (let k = 0; k < 3; k++) {
      s.joint(`nerve${n}${k}`, k ? `nerve${n}${k - 1}` : 'socket', k ? [0, 0, -long] : [Math.sin(a) * 2.6, -Math.cos(a) * 2.2, -3.9], k ? [0, 0, 0] : [-0.5, a * 0.35, 0]);
      const v = w * (1 - k * 0.25);
      s.limb([0, 0, 0.2], [0, 0, -long - 0.1], [[0, v * 1.4, v * 1.4], [0.3, v, v], [0.55, v * 1.3, v * 1.3], [1, v * 0.8, v * 0.8]], { ...flesh, section: SECTION.round });
      if (k < 2) for (const c of [0.5, 2.6, 4.7]) curve(s, [[Math.sin(c) * v, Math.cos(c) * v, 0.1, 0.28], [Math.sin(c + 0.8) * v * 1.25, Math.cos(c + 0.8) * v * 1.25, -long * 0.5, 0.3], [Math.sin(c + 1.6) * v * 0.7, Math.cos(c + 1.6) * v * 0.7, -long, 0.24]], cable);
      else peeper(s, [0, 0, -long - 0.5], [0, 0.4, -1], n % 2 ? 0.55 : 0.8);
    }
  }
  // Lids: overlapping plates with a brass edge, and lashes like a gate.
  for (const [name, up] of [['upper', 1], ['lower', -1]]) {
    s.joint(name, null, [0, 0, 0]);
    lid(s, R * 1.14, 0.07, up * -0.02, up * 0.45, ivory);
    lid(s, R * 1.18, 0.07, up * 0.36, up * 0.85, iron);
    lid(s, R * 1.14, 0.07, up * 0.78, up * 1.3, { ...dark, cell: 'scorched' });
    lid(s, R * 1.17, 0.06, up * 1.2, up * 1.72, iron);
    lid(s, R * 1.17, 0.05, up * -0.03, up * 0.08, brass);
    for (let i = 0; i < 11; i++) { const a = -1.15 + (2.3 * i) / 10, r = R * 1.12, tall = (i % 2 ? 0.75 : 1.15) * (1.7 - Math.abs(a) * 0.5) * (up > 0 ? 1 : 0.75); curve(s, [[Math.sin(a) * r, up * 0.2, Math.cos(a) * r, 0.42], [Math.sin(a) * r * 1.14, up * tall * 0.35, Math.cos(a) * r * 1.2, 0.3], [Math.sin(a) * r * 1.2, up * tall * 1.15, Math.cos(a) * r * 1.25, 0.04]], fang); }
    if (up > 0) for (const a of [-0.55, 0, 0.55]) { const at = (k, v) => [Math.sin(a) * k * Math.cos(v), Math.sin(v) * k, Math.cos(a) * k * Math.cos(v)]; curve(s, [[...at(R * 1.2, 0.5), 0.9], [...at(R * 1.42, 0.75), 0.75], [...at(R * 1.62, 1.12), 0.05]], a ? iron : brass); } // a crown of three
  }
  return s.finish();
}
/** Six wings: an arm, a hand, and blades for feathers with an eye at every wrist. They lie flat, spread to the sides. */
function sculptWings() {
  const s = new Sculpt(DENSITY);
  const feather = (x, y, angle, long, wide, i, z) => {
    s.slab([[-wide * 0.3, 0], [wide * 0.3, 0], [wide * 0.55, long * 0.5], [wide * 0.4, long * 0.82], [0, long], [-wide * 0.45, long * 0.72], [-wide * 0.5, long * 0.3]], 0.22, { ...(i % 3 === 2 ? brass : i % 3 ? iron : ivory), at: [x, y, z], turn: [0, 0, -angle], bevel: 0.1, peak: 0.12, shade: [0.75, 1.1] });
    s.limb([x + Math.sin(angle) * 0.4, y + Math.cos(angle) * 0.4, z + 0.16], [x + Math.sin(angle) * long * 0.86, y + Math.cos(angle) * long * 0.86, z + 0.16], [[0, 0.22, 0.12], [1, 0.05, 0.06]], { ...dark, cell: 'plain' });
  };
  s.joint('wings', null, [0, 0, 0]);
  WINGS.forEach((_, n) => {
    const big = [1, 0.92, 0.8][n];
    s.both((side, m) => {
      s.joint(`arm${n}${m}`, 'wings', [4.7 * side, [2.6, 0, -2.4][n], -1.5 - n * 0.5]);
      s.limb([-0.8, 0, 0], [0.9, 0, 0], [[0, 1.9, 1.9], [1, 1.4, 1.4]], { ...brass, section: ROUND });
      curve(s, [[0, 0, 0, 1.2], [3.2 * big, 0.75, 0, 0.95], [6.2 * big, 0.2, 0, 1.05]], ivory);
      curve(s, [[0.4, -0.5, 0.2, 0.6], [3.2 * big, 0.1, 0.2, 0.5], [6 * big, -0.2, 0.2, 0.4]], flesh);
      for (let i = 0; i < 5; i++) feather((1.3 + i * 1.12) * big, 0.1 + Math.sin(i * 0.8) * 0.3, 2.75 - i * 0.16, (3.2 + i * 0.5) * big, 1.35 * big, i, -0.12 * (i % 2) - 0.1);
      s.joint(`hand${n}${m}`, `arm${n}${m}`, [6.2 * big * side, 0.2, 0]);
      for (let i = 0; i < 6; i++) feather(0.2 + (5 - i) * 0.12, 0, 2.15 - i * 0.24, (6 + i * 0.5 - (i > 4 ? 1.2 : 0)) * big, 1.35 * big, i, -0.1 * (i % 2) + 0.05);
      s.limb([-0.4, 0, -0.5], [0.5, 0, 0.5], [[0, 1.7, 1.7], [1, 1.7, 1.7]], { ...brass, section: SECTION.round });
      peeper(s, [0.1, 0.05, 0.75], [0, 0, 1], 0.8 * big);
    });
  });
  return s.finish();
}
/** Two haloes: a sun of brass, and one with a gap where it broke. They turn against each other. */
function sculptHaloes() {
  const s = new Sculpt(DENSITY), n = 24;
  s.joint('sun', null, [0, 0, 0]);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, r = 7.1, x = Math.sin((a + b) / 2), y = Math.cos((a + b) / 2);
    s.limb([Math.sin(a) * r, Math.cos(a) * r, 0], [Math.sin(b) * r, Math.cos(b) * r, 0], [[-0.02, 0.7, 0.5], [1.02, 0.7, 0.5]], brass);
    if (i % 2) s.limb([x * 7.3, y * 7.3, 0], [x * (i % 4 === 1 ? 9.8 : 8.6), y * (i % 4 === 1 ? 9.8 : 8.6), 0], [[0, 0.8, 0.4], [1, 0.05, 0.05]], i % 4 === 1 ? brass : ivory);
  }
  s.joint('ring', null, [0, 0, 0]);
  for (let i = 0; i < n; i++) {
    if (i > 19) continue; // where it broke
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, r = 11, x = Math.sin((a + b) / 2), y = Math.cos((a + b) / 2);
    s.limb([Math.sin(a) * r, Math.cos(a) * r, 0], [Math.sin(b) * r, Math.cos(b) * r, 0], [[-0.02, 1, 0.5], [1.02, 1, 0.5]], i % 4 ? dark : iron);
    if (i % 4 === 2) peeper(s, [x * r, y * r, 0.35], [0, 0, 1], 0.6);
    else if (i % 2) s.limb([x * 11.3, y * 11.3, 0], [x * 12.7, y * 12.7, 0], [[0, 0.7, 0.4], [1, 0.05, 0.05]], fang);
  }
  return s.finish();
}
function sculptLens() {
  const s = new Sculpt(14);
  s.joint('lens', null, [0, 0, 0]);
  s.limb([0, 0, -1.4], [0, 0, 0.9], [[0, 0.5, 0.5], [0.25, 1.5, 1.5], [0.5, 1.9, 1.9], [0.55, 1.6, 1.6], [0.8, 1.7, 1.7], [1, 2.3, 2.3]], { ...dark, section: ROUND });
  s.limb([0, 0, 0.75], [0, 0, 1.15], [[0, 2.6, 2.6], [1, 2.35, 2.35]], { ...brass, section: ROUND });
  s.limb([0, 0, 1.1], [0, 0, 1.45], [[0, 1.8, 1.8], [1, 0.9, 0.9]], { tint: '#7dff3a', cell: 'plain', glow: 1.2, section: ROUND });
  s.limb([0, 0, 1.4], [0, 0, 1.52], [[0, 0.24, 1.1], [1, 0.12, 0.8]], { tint: '#0c1a08', cell: 'plain', section: SECTION.edge });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU, x = Math.sin(a), y = Math.cos(a);
    curve(s, [[x * 0.8, y * 0.8, -0.6, 0.55], [x * 1.9, y * 1.9, -0.9, 0.45], [x * 2.5, y * 2.5, 0.5, 0.05]], ivory, 0.7);
    curve(s, [[x * 0.3, y * 0.3, -1.2, 0.3], [x * 0.6, y * 0.6, -2.2, 0.24], [x * 0.2 + y * 0.4, y * 0.2 - x * 0.4, -3, 0.04]], flesh);
  }
  return s.finish();
}
const near = (v, to, rate, dt) => v + (to - v) * (1 - Math.exp(-rate * dt));

export class OverseerView extends BossView {
  constructor(scene) {
    super(scene, { ring: '#b98aff', bolt: '#ff3f9e', core: '#fff0fa' });
    this.metal = skin({ rim: '#a06aff' }); this.dim = skin({ rim: '#a06aff' });
    const eye = sculptEye()(this.metal);
    this.eye = eye.root; this.joints = eye.joints;
    const wings = sculptWings()(this.dim), { sun, ring } = sculptHaloes()(this.dim).joints;
    this.wings = wings.root; this.feathers = wings.joints; this.sun = sun; this.ring = ring; this.root.add(this.eye, this.wings, sun, ring);
    for (let i = 0; i < SHUTTERS; i++) this.joints['blade' + i].rotation.order = 'ZXY'; // leaning back along the ball first, then round it
    this.how = { fold: 1, lift: 0, back: 0, droop: 0, shutter: 0.3, wide: 1, kick: 0 };
    const lens = sculptLens();
    this.lenses = Array.from({ length: 6 }, () => { const own = skin({ rim: '#a06aff' }), { root } = lens(own); this.root.add(root); return { own, root, closing: new Glide([root], { time: 0.4, far: 30 }) }; }); // closing: the others close up when one breaks
    this.root.traverse((o) => { o.frustumCulled = false; });
    this.beams = this.pool(6, () => this.beam());
    this.to = new THREE.Vector3();
  }
  /** Everything round the eye: wings, shutter, haloes and nerves. Only looks. */
  live(boss, dt, time, wide, wild) {
    const { joints: j, feathers: f, how } = this, { state, clock: t } = boss, l = boss.facing, h = Math.max(dt, 1e-3), first = !this.was;
    const was = this.was ?? { x: boss.x, y: boss.y, z: boss.z, up: 0, side: 0 };
    was.up = near(was.up, Math.max(-20, Math.min(20, (boss.y - was.y) / h)), 9, dt); was.side = near(was.side, Math.max(-15, Math.min(15, ((boss.x - was.x) * l.z - (boss.z - was.z) * l.x) / h)), 6, dt);
    if (dt > 0) Object.assign(was, { x: boss.x, y: boss.y, z: boss.z });
    this.was = was;
    // How it holds its wings. fold: wrapped round the front, 1, or thrown back, below 0. lift: raised. droop: hanging, broken.
    const goal = { fold: 0, lift: 0, droop: 0, shutter: boss.enraged ? 0.35 : 0.12 };
    let beat = 1.9, deep = 0.16, rate = 7;
    if (state === 'intro') { goal.fold = t < 4.05 ? 1 : -0.25; goal.shutter = t < 4.6 ? 1 : 0.1; goal.lift = t > 5.6 ? 0.5 : 0; rate = t < 4.05 ? 20 : 13; if (t < 4.05) deep = 0.015; }
    else if (state === 'petals') { const k = ((t - 0.7) / 0.55) % 1; if (t > 0.35) { goal.fold = k < 0 || k > 0.6 ? 0.42 : -0.3; goal.shutter = k < 0 || k > 0.6 ? 0.6 : 0; } rate = 15; deep = 0.05; } // a beat for every flower
    else if (state === 'spiral') { goal.lift = -0.25; goal.fold = 0.12; goal.shutter = 0.5; deep = 0.05; }
    else if (state === 'spin') { goal.lift = t < SPOKE.warn ? 0.6 : 0.1; goal.fold = t < SPOKE.warn ? -0.1 : 0; deep = 0.07; beat = 5; }
    else if (state === 'stare') { goal.fold = -0.55; goal.lift = 0.35; goal.shutter = boss.gaze?.live ? 0.55 : Math.min(1, t * 0.9); deep = 0.03; beat = 23; }
    else if (state === 'storm') { goal.lift = 0.75 + 0.25 * Math.sin(t * 17.4); goal.shutter = 0.3; deep = 0.06; }
    else if (state === 'rage') { goal.lift = 0.6; goal.fold = -0.45; goal.shutter = 0; beat = 26; deep = 0.07; rate = 14; }
    else if (state === 'blink') { goal.fold = boss.lid < 0.5 ? 1 : -0.2; rate = 22; }
    else if (state === 'blind') { goal.droop = 1; goal.shutter = 0; beat = 13; deep = 0.3; }
    else if (state === 'dying') { goal.droop = Math.min(1, t / 3); goal.shutter = 0.5 + 0.5 * Math.sin(t * 19); beat = 17; deep = 0.35; }
    for (const key of Object.keys(goal)) how[key] = first ? goal[key] : near(how[key], goal[key], key === 'shutter' ? 13 : rate, dt);
    this.beat = (this.beat ?? 0) + dt * beat * (1 + Math.max(0, was.up) * 0.12);

    // The wings come round after the eye does.
    this.wings.position.copy(this.eye.position); if (first) this.wings.quaternion.copy(this.eye.quaternion); else this.wings.quaternion.slerp(this.eye.quaternion, 1 - Math.exp(-6 * dt));
    this.whirl = near(this.whirl ?? 0, state === 'spiral' && t > 0.7 ? 1 : 0, 4, dt); this.turned = this.whirl > 0.02 ? (this.turned ?? 0) + dt * this.whirl * 4 * (boss.way ?? 1) : near(this.turned ?? 0, Math.round((this.turned ?? 0) / TAU) * TAU, 3, dt);
    f.wings.rotation.set(0, 0, this.turned - was.side * 0.02);
    WINGS.forEach((rest, n) => {
      const flap = Math.sin(this.beat - n * 0.55), late = Math.sin(this.beat - n * 0.55 - 0.9), { fold, lift, droop } = how, wrap = Math.max(0, fold), back = Math.min(0, fold);
      for (const [m, side] of [['L', 1], ['R', -1]]) {
        const limp = droop * (0.9 + 0.25 * Math.sin(time * 7 + n * 2 + side)), spread = 1 - wrap * 0.75;
        const up = (rest + lift * (n === 2 ? 0.5 : 0.35)) * spread * (1 - droop * 0.6) + flap * deep - was.up * 0.018 * spread - limp * 0.7;
        bend(f[`arm${n}${m}`], 0, -side * (wrap * 1.62 + back * 1.1 + late * deep * 0.5 - (n - 1) * 0.08 * wrap), side * up);
        bend(f[`hand${n}${m}`], 0, -side * (wrap * 1.45 + back * 0.5), side * (late * deep * 1.5 - was.up * 0.02 - limp * 0.5 + (1 - n) * 0.12 * spread));
      }
    });
    // Shutter and pupil: a pinprick when it stares, wide open when it can't see.
    for (let i = 0; i < SHUTTERS; i++) { const a = (i / SHUTTERS) * TAU + how.shutter * 0.5, r = 3.05 - how.shutter * 1.55, b = j['blade' + i]; b.position.set(Math.sin(a) * r, Math.cos(a) * r, R * 1.005 * Math.sqrt(Math.max(0, 1 - (r * r) / (R * R))) - 0.02 + (i % 2) * 0.03); b.rotation.set(-TILT, 0, -a); b.scale.y = Math.min(1, 0.2 + how.shutter * 2); }
    this.pupil = near(this.pupil ?? 1, wild ? 2.4 : boss.gaze ? 0.4 : boss.enraged ? 0.6 : 1 + 0.12 * Math.sin(time * 1.3), 12, dt); j.pupil.scale.set(this.pupil, wild ? 1.05 : 1, 1);
    const dart = Math.sin(Math.floor(time * 1.7) * 12.9) * (boss.gaze || wild ? 0 : 0.07); // it never quite sits still
    this.dart = near(this.dart ?? 0, dart, 30, dt); bend(j.ball, wild ? Math.sin(time * 17) * 0.12 : this.dart * 0.4, wild ? Math.cos(time * 13) * 0.12 : this.dart, 0);
    j.iris.rotation.z = Math.sin(time * 0.7) * 0.15 + (boss.gaze ? t * 1.5 : 0); j.gear.rotation.z = -this.wheel * 2;
    // Nerves hang, whichever way it looks, and trail behind when it moves.
    const down = Math.asin(Math.max(-1, Math.min(1, l.y)));
    for (let n = 0; n < NERVES; n++) for (let k = 0; k < 3; k++) {
      const sway = Math.sin(time * (wild ? 9 : 1.6) - k * 0.9 + n * 1.7) * (wild ? 0.45 : 0.16);
      bend(j[`nerve${n}${k}`], (k ? -0.42 : 0.1 + down * 0.8) + sway * 0.7 + was.up * (k ? 0.03 : 0.02), Math.cos(time * 1.1 - k + n) * 0.12 + was.side * 0.03, 0);
    }
    const size = 0.35 + 0.65 * Math.min(1.4, boss.spread), tight = boss.gaze ? 1 - Math.min(1, t) * 0.22 : 1;
    this.halo = near(this.halo ?? size, size * tight, 10, dt);
    for (const [o, z, k, spin] of [[this.sun, -2.9, 1, 1], [this.ring, -4, 0.92, -0.6]]) {
      o.position.copy(this.eye.position).addScaledVector(this.to.set(l.x, l.y, l.z), z + (boss.gaze ? Math.min(1, t) * 1.6 : 0)); o.quaternion.copy(this.wings.quaternion);
      const lean = wild ? 0.5 : 0.13; o.rotateX(Math.sin(time * 0.8 + z) * lean); o.rotateY(Math.cos(time * 0.6 + z) * lean); o.rotateZ(this.wheel * spin); o.scale.setScalar(Math.max(0.05, this.halo * k));
    }
  }
  update(boss, dt, time) {
    this.air(boss, time);
    this.root.visible = !!boss && !boss.hidden && boss.state !== 'gone';
    this.wheel = (this.wheel ?? 0) + dt * (boss?.state === 'spin' ? 2.6 : boss?.enraged ? 1.3 : 0.45); this.glide ??= new Glide([this.joints.upper, this.joints.lower]);
    const spokes = boss?.spokes ?? [];
    this.beams.forEach((b, i) => {
      const s = spokes[i];
      if (s) { const y = s.high > 0.5 ? 1.6 : 0.6; this.aim(b, { x: 0, y, z: 0 }, { x: Math.sin(s.angle), y: 0, z: Math.cos(s.angle) }, s.length ?? 60, 0.42, s.live, time); }
      else if (i === 5 && boss?.gaze) { const l = boss.facing; this.aim(b, { x: boss.x + l.x * R, y: boss.y + l.y * R, z: boss.z + l.z * R }, l, Math.max(0.1, (boss.gaze.length ?? 0) - R), GAZE.width, boss.gaze.live, time); }
      else b.visible = false;
    });
    if (!this.root.visible) { this.glide.reset(); this.was = null; return; }
    this.glide.restore();
    const { joints: j } = this, l = boss.facing, wild = boss.state === 'blind' || boss.state === 'dying';
    this.eye.position.set(boss.x, boss.y, boss.z);
    this.eye.lookAt(boss.x + l.x, boss.y + l.y, boss.z + l.z);
    const blink = boss.lid * (Math.sin(time * 0.9) > 0.985 && !boss.gaze ? 0.3 : 1), wide = blink * (boss.gaze ? 1.15 : 1);
    bend(j.upper, -wide * 0.92 - 0.02, 0, 0); bend(j.lower, wide * 0.78 + 0.02, 0, 0); this.glide.update(dt);
    this.live(boss, dt, time, wide, wild);
    this.metal.userData.flash.value = Math.min(0.4, boss.flash * 4);
    this.dim.userData.pulse.value = this.metal.userData.pulse.value = 1 + Math.sin(time * 3) * 0.12 + (boss.gaze ? Math.min(1, boss.clock) * 0.8 : 0) + (boss.enraged ? 0.4 + 0.4 * Math.sin(time * 13) : 0);
    boss.lenses.forEach((n, i) => {
      const { own, root, closing } = this.lenses[i];
      root.visible = n.health > 0 && boss.spread > 0.05;
      if (!root.visible) { closing.reset(); return; }
      closing.restore(); root.position.set(n.x, n.y, n.z); root.lookAt(n.x * 2 - boss.x + l.x * 9, n.y * 2 - boss.y + l.y * 9, n.z * 2 - boss.z + l.z * 9); root.rotateZ(time + i); closing.update(dt);
      own.userData.flash.value = n.flash * 6;
    });
  }
}
