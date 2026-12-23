// What the Toelicker looks like: a heap of matted fur in a shower cap, with one heavy brow, a grin
// full of toenails and a great deal of tongue.
// Built with sculpt.js, in the units of toelicker.js. Looks only: what can be shot and what hurts is there.
import * as THREE from 'three';
import { Glide } from './glide.js';
import { BREATH, LIE, SWEEP } from './toelicker.js';
import { GRAB } from './footbath.js';
import { curve } from './bossmodel.js';
import { GHOST } from './solemodel.js';
import { BossView } from './bossview.js';
import { Sculpt, SECTION, bend, skin } from './sculpt.js';

const UP = new THREE.Vector3(0, 1, 0), TAU = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k;
const FUR = ['#9a9440', '#848a38', '#b0a04c', '#747c36', '#a08a3e'], ROOT = '#5c5a2a', BROW = '#a8551e', TONGUE = '#e0567e', GUM = '#8e1622', NAIL = '#e8dcb4', CAP = '#7fd8e8', DOT = '#ff8fb4', DUCK = '#ffd23f', EYE = '#ffe9a0';
const pelt = { tint: ROOT, cell: 'sinew', shade: [0.6, 1] }, nail = { tint: NAIL, cell: 'bone', shade: [0.9, 1.1], glow: 0.42 }, gum = { tint: GUM, cell: 'sinew' };
const ROUND = Array.from({ length: 14 }, (_, i) => [Math.sin((i / 14) * TAU), Math.cos((i / 14) * TAU)]);
const LINKS = 22;
/** A ball of rings, squashed as you like. */
const ball = (s, [x, y, z], [w, h, d], how, from = -1, to = 1, steps = 6) => s.loft(Array.from({ length: steps + 1 }, (_, i) => { const t = from + ((to - from) * i) / steps, r = Math.sqrt(Math.max(0.002, 1 - t * t)); return [y + t * h, 2 * w * r, 2 * d * r, x, z]; }), { section: ROUND, ...how });

/** Hair. It hangs, it is matted, and there is a lot of it. on(a, t): a place on the skin; a goes round, t from the bottom (0) to the top (1). */
function shag(s, count, on, long, skip = () => false) {
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count, a = i * 2.39996, [x, y, z, mid = 0] = on(a, t), l = Math.hypot(x, z) || 1, r = ((i * 7919) % 97) / 97, w = 1.3 + r * 0.8, h = long * (0.7 + r * 0.7);
    if (skip(x, y, z)) continue;
    const ox = x / l, oz = z / l, up = t > 0.93 ? 1.4 : 0;
    s.limb([x * 0.93, y + 0.5, mid + z * 0.93], [x + ox * (0.75 + r * 0.6), y - h * (up ? -0.4 : 1), mid + z + oz * (0.75 + r * 0.6)], [[0, w, 0.7], [0.45, w * 0.8, 0.62], [1, 0.12, 0.1]], { tint: FUR[i % FUR.length], cell: 'sinew', shade: [0.62, 1.12], section: SECTION.edge });
  }
}
const dome = (w, h, d, y0, from = 0) => (a, t) => { const v = from + (1 - from) * t, r = Math.sqrt(Math.max(0.01, 1 - v * v)); return [Math.sin(a) * w * r, y0 + v * h, Math.cos(a) * d * r]; };

function sculptHeap() {
  const s = new Sculpt(9), front = (x, y, z) => z > 0 && Math.abs(x) < 5.2;
  s.joint('body', null, [0, 0, 0]);
  s.loft([[-4, 14, 13.4], [0, 14.6, 13.8], [3, 13.4, 12.4], [4, 11, 10]], { ...pelt, section: ROUND });
  shag(s, 90, (a, t) => [Math.sin(a) * 7, -3 + t * 6.6, Math.cos(a) * 6.6], 2.6);
  s.both((side) => { // elbows on the edge, like someone in a hot tub
    curve(s, [[6, 4.4, 1.6, 3], [8.4, 2.4, 4, 2.6], [7.4, 0.6, 7.6, 2]], pelt);
    for (let i = 0; i < 14; i++) { const k = i / 13, x = 6.4 + Math.sin(k * 2.6) * 2.2, z = 1.6 + k * 6, y = 4.8 - k * 3.6; s.limb([x, y, z], [x + side * 0 + 0.9, y - 2.2, z + 0.4], [[0, 1.5, 0.8], [0.5, 1.1, 0.6], [1, 0.1, 0.1]], { tint: FUR[i % FUR.length], cell: 'sinew', section: SECTION.edge }); }
    for (let i = 0; i < 4; i++) s.limb([7.2, 0.6, 7.4], [6 + i * 0.95, -0.1, 9.9 - Math.abs(i - 1.5) * 0.5], [[0, 1, 1], [0.8, 0.8, 0.8], [1, 0.3, 0.3]], { tint: ROOT, cell: 'scorched' });
  });
  // The back of its mouth. It goes a long way down.
  s.limb([0, 4.2, 0], [0, 4.4, 5.2], [[0, 8, 6], [1, 9.4, 5]], { ...gum, section: ROUND });
  s.limb([0, 4.3, 5.1], [0, 4.3, 5.35], [[0, 6.4, 3], [1, 5, 2]], { tint: '#1c0408', cell: 'plain', section: ROUND });
  s.joint('head', 'body', [0, 5, -3]);
  const top = dome(6.7, 8.4, 6.2, 0);
  s.loft(Array.from({ length: 7 }, (_, i) => { const v = i / 6.2, r = Math.sqrt(Math.max(0.01, 1 - v * v)); return [v * 8.2, 13 * r, 12 * r, 0, 3]; }), { ...pelt, section: ROUND });
  shag(s, 230, (a, t) => [...top(a, t), 3], 2.1, (x, y, z) => (z > 2 && Math.abs(x) < 4.6 && y > 3 && y < 7.6) || (front(x, y, z) && y < 2));
  // The grin: one long row, and every tooth looks a lot like a toenail.
  for (let i = 0; i < 11; i++) { const a = -1.02 + (2.04 * i) / 10, x = Math.sin(a) * 6.7, z = 3 + Math.cos(a) * 6.3; s.slab([[-0.6, -1.55 - (i % 3) * 0.2], [0.6, -1.55 - ((i + 1) % 3) * 0.2], [0.64, 0.75], [-0.64, 0.75]], 0.55, { ...nail, at: [x, 0.35, z], turn: [0, a, 0], bevel: 0.1 }); }
  for (let i = 0; i < 12; i++) { const a = -1.1 + (2.2 * i) / 12, b = a + 0.2, on = (t) => [Math.sin(t) * 6.4, 1.25, 3 + Math.cos(t) * 6]; s.limb(on(a), on(b), [[-0.05, 0.75, 0.9], [1.05, 0.75, 0.9]], gum); }
  s.limb([0, 1.9, 8.4], [0, 2.3, 9.6], [[0, 1.8, 1.5], [0.6, 1.9, 1.5], [1, 0.9, 0.7]], { tint: ROOT, cell: 'scorched', section: ROUND }); // a nose, for sniffing
  s.joint('brow', 'head', [0, 6.9, 9]); // one for both eyes
  for (let i = 0; i < 19; i++) { const x = -3.6 + i * 0.4, dip = 1.5 * (1 - Math.abs(x) / 3.6), r = (i * 37) % 5; s.limb([x, 0.9 - dip, -0.4 - Math.abs(x) * 0.3], [x * 1.14 + (i % 2 ? 0.25 : -0.25), -0.5 - dip - r * 0.1, 1.5 - Math.abs(x) * 0.34], [[0, 1.1, 2], [0.6, 0.95, 1.5], [1, 0.14, 0.3]], { tint: i % 3 ? BROW : '#c87430', cell: 'sinew', glow: 0.12, section: SECTION.edge }); }
  s.both((side, n) => {
    s.joint('eye' + n, 'head', [side * 2.1, 5.3, 6.9]);
    ball(s, [0, 0, 0], [1.85, 1.95, 1.75], { tint: EYE, cell: 'plain', glow: 0.5 }, -0.98, 0.98, 8);
    s.joint('pupil' + n, 'eye' + n, [0, -0.25, 1.62]);
    s.limb([0, 0, 0], [0, 0, 0.22], [[0, 1.05, 1.25], [1, 0.8, 1]], { tint: '#120408', cell: 'plain', section: ROUND });
    s.joint('lid' + n, 'eye' + n, [0, 0, 0]); // always half shut
    ball(s, [0, 0, 0], [2, 2.1, 1.92], { tint: ROOT, cell: 'scorched' }, 0.02, 1, 4);
    s.joint('dead' + n, 'eye' + n, [0, 0, 0]);
    ball(s, [0, 0, 0.05], [1.9, 2, 1.82], { tint: '#07030a', cell: 'plain' }, -0.98, 0.98, 8);
  });
  s.joint('jaw', 'body', [0, 4.6, -2.4]);
  s.loft([[-3, 9, 7.6, 0, 3], [-1.4, 12, 10.6, 0, 3], [-0.2, 12.6, 11.4, 0, 3]], { ...pelt, section: ROUND });
  for (let i = 0; i < 26; i++) { const a = -1.75 + (3.5 * i) / 25, x = Math.sin(a) * 6.3, z = 3 + Math.cos(a) * 5.8; s.limb([x * 0.96, 0.1, z * 0.97], [x * 1.12, -2.6 - (i % 4) * 0.5, z * 1.08], [[0, 1.5, 0.8], [0.45, 1.2, 0.7], [1, 0.1, 0.1]], { tint: FUR[i % FUR.length], cell: 'sinew', shade: [0.62, 1.1], section: SECTION.edge }); }
  for (let i = 0; i < 9; i++) { const a = -0.85 + (1.7 * i) / 8; s.slab([[-0.5, -0.3], [0.5, -0.3], [0.45, 0.75 + (i % 2) * 0.25], [-0.45, 0.75 + (i % 2) * 0.25]], 0.45, { ...nail, at: [Math.sin(a) * 6.2, 0.1, 3 + Math.cos(a) * 5.8], turn: [0, a, 0] }); }
  // The shower cap, and a friend.
  s.joint('cap', 'head', [0, 7.9, 2.2], [-0.12, 0, 0.1]);
  ball(s, [0, 0, 0], [4.3, 3, 3.9], { tint: CAP, cell: 'cloth', shade: [0.8, 1.1] }, 0.05, 1, 5);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; ball(s, [Math.sin(a) * 4.4, 0.1 + (i % 2) * 0.25, Math.cos(a) * 4], [1.1, 0.6, 1.1], { tint: i % 2 ? CAP : '#a8ecf6', cell: 'cloth' }, -1, 1, 3); }
  for (const [a, h] of [[0.4, 0.45], [1.5, 0.6], [2.6, 0.4], [3.6, 0.65], [4.6, 0.4], [5.6, 0.6]]) { const w = Math.sqrt(1 - h * h), at = (k) => [Math.sin(a) * 4.3 * w * k, h * 3 * k, Math.cos(a) * 3.9 * w * k]; s.limb(at(0.95), at(1.05), [[0, 1.2, 1.2], [1, 1, 1]], { tint: DOT, cell: 'plain', section: ROUND }); }
  s.joint('duck', 'cap', [0, 2.9, 0]);
  ball(s, [0, 0.8, -0.2], [1.1, 0.9, 1.5], { tint: DUCK, cell: 'plain', shade: [0.7, 1.1] }); ball(s, [0, 2.2, 0.7], [0.8, 0.8, 0.8], { tint: DUCK, cell: 'plain' });
  s.limb([0, 2.1, 1.3], [0, 2, 2.1], [[0, 0.8, 0.35], [1, 0.6, 0.15]], { tint: '#ff7a2a', cell: 'plain' }); s.both(() => s.box([0.18, 0.24, 0.18], { tint: '#120408', cell: 'plain', at: [0.42, 2.45, 1.32] }));
  return s.finish();
}
/** One length of tongue, along +z. */
function sculptTongue(end) {
  const s = new Sculpt(10);
  s.joint('piece', null, [0, 0, 0]);
  if (end) { s.limb([0, 0, -1], [0, 0, 2.6], [[0, 2, 1.1], [0.35, 3.6, 1.3], [0.75, 3.4, 1.1], [1, 1.4, 0.5]], { tint: TONGUE, cell: 'sinew', section: ROUND }); for (let i = 0; i < 5; i++) ball(s, [-1 + (i % 3), 0.55, 0.2 + i * 0.35], [0.22, 0.2, 0.22], { tint: '#ff9ab8', cell: 'plain' }, -1, 1, 2); }
  else { s.limb([0, 0, -0.62], [0, 0, 0.62], [[0, 1.7, 1.05], [0.5, 2, 1.2], [1, 1.7, 1.05]], { tint: TONGUE, cell: 'sinew', section: ROUND, shade: [0.85, 1] }); s.box([0.16, 0.1, 1.15], { tint: GUM, cell: 'plain', at: [0, 0.6, 0] }); }
  return s.finish();
}
/** Its soul has long arms. The palm is at the middle, the fingers point along +z and close downwards. */
function sculptHand() {
  const s = new Sculpt(16), pale = { tint: GHOST, cell: 'sinew', glow: 0.12, section: ROUND }, nails = { tint: '#f4ffe0', cell: 'bone', glow: 0.2 };
  s.joint('palm', null, [0, 0, 0]);
  s.limb([0, 0.1, -1.5], [0, 0.1, 0.9], [[0, 0.9, 0.8], [0.45, 1.9, 0.75], [0.85, 2.1, 0.7], [1, 1.8, 0.55]], pale);
  for (let i = 0; i < 5; i++) {
    const thumb = i === 4, x = thumb ? 0.95 : -0.75 + i * 0.5, long = thumb ? 0.8 : [0.85, 1.05, 1.1, 0.95][i];
    s.joint('low' + i, 'palm', [x, 0.1, thumb ? -0.5 : 0.75], [0, thumb ? 0.9 : x * 0.18, 0]);
    s.limb([0, 0, -0.1], [0, 0, long], [[0, 0.5, 0.5], [0.5, 0.42, 0.42], [1, 0.48, 0.48]], pale);
    s.joint('high' + i, 'low' + i, [0, 0, long]);
    s.limb([0, 0, 0], [0, 0, long * 0.95], [[0, 0.46, 0.46], [0.7, 0.4, 0.38], [1, 0.12, 0.12]], pale);
    s.slab([[-0.14, -0.2], [0.14, -0.2], [0.12, 0.24], [-0.12, 0.24]], 0.08, { ...nails, at: [0, 0.18, long * 0.68], turn: [-Math.PI / 2, 0, 0] });
  }
  return s.finish();
}
/** One length of arm, along +z. */
function sculptArm() { const s = new Sculpt(12); s.joint('arm', null, [0, 0, 0]); s.limb([0, 0, -0.62], [0, 0, 0.62], [[0, 0.7, 0.7], [0.5, 0.62, 0.62], [1, 0.7, 0.7]], { tint: GHOST, cell: 'sinew', glow: 0.12, section: ROUND }); return s.finish(); }
/** What it couldn't keep down. */
function sculptToe() {
  const s = new Sculpt(14);
  s.joint('toe', null, [0, 0, 0]);
  ball(s, [0, 0, 0], [0.9, 1.4, 0.9], { tint: '#e0a088', cell: 'plain', shade: [0.7, 1.1] }); s.slab([[-0.5, -0.5], [0.5, -0.5], [0.45, 0.5], [-0.45, 0.5]], 0.2, { ...nail, at: [0, 0.65, 0.75], turn: [-0.35, 0, 0] });
  return s.finish();
}

export class ToelickerView extends BossView {
  constructor(scene) {
    const flesh = skin({ rim: '#ffb0a0' }), toe = sculptToe();
    super(scene, { ring: '#ff8fb4', bolt: '#b8923a', core: '#fff6d0' }, () => toe(flesh).root);
    this.metal = skin({ rim: '#9ad8a0' }); this.wet = skin({ rim: '#ffd0e0' });
    const { root, joints } = sculptHeap()(this.metal), piece = sculptTongue(false), end = sculptTongue(true);
    this.heap = root; this.joints = joints; this.root.add(root);
    const tongue = () => { const g = new THREE.Group(), links = Array.from({ length: LINKS }, () => piece(this.wet).root), tip = end(this.wet).root; g.add(...links, tip); g.traverse((o) => { o.frustumCulled = false; }); return { g, links, tip }; };
    this.tongues = [tongue(), tongue()]; for (const t of this.tongues) { t.g.visible = false; scene.add(t.g); }
    const spirit = skin({ rim: '#e0ff9a' }), hand = sculptHand(), arm = sculptArm();
    this.hands = this.pool(4, () => { const g = new THREE.Group(), h = hand(spirit), links = Array.from({ length: LINKS }, () => arm(spirit).root); g.add(h.root, ...links); g.traverse((o) => { o.frustumCulled = false; }); g.userData = { h, links }; return g; });
    this.root.traverse((o) => { o.frustumCulled = false; });
    [this.bath] = this.pool(1, () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.CircleGeometry(63, 40).rotateX(-Math.PI / 2), this.flat('#5cc9ba', 0.72)), new THREE.Mesh(new THREE.RingGeometry(59, 63, 40).rotateX(-Math.PI / 2), this.flat('#eafffa'))); g.children[1].position.y = 0.05; for (const o of g.children) o.frustumCulled = false; return g; });
    [this.cloud] = this.pool(1, () => { const g = new THREE.Group(), ball2 = new THREE.IcosahedronGeometry(1, 2); g.add(new THREE.Mesh(ball2, this.flat('#a8d040', 0.35)), new THREE.Mesh(ball2, this.flat('#e6ff8a', 0.25))); for (const o of g.children) { o.frustumCulled = false; } return g; });
    this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.c = new THREE.Vector3();
  }
  /** A tongue from one place to another, in a bow. */
  lay({ g, links, tip }, from, to, bow, time) {
    g.visible = true;
    const long = from.distanceTo(to), at = (k, v) => v.lerpVectors(from, to, k).setY(from.y + (to.y - from.y) * k + Math.sin(k * Math.PI) * bow + Math.sin(k * 9 - time * 11) * 0.12);
    links.forEach((o, i) => { at((i + 0.5) / LINKS, o.position); o.lookAt(at((i + 0.7) / LINKS, this.c)); const w = 1.15 - (i / LINKS) * 0.35; o.scale.set(w, w, Math.max(0.12, (long + Math.abs(bow)) / LINKS / 1.05)); });
    tip.position.copy(to); tip.lookAt(this.c.copy(to).multiplyScalar(2).sub(at(0.93, this.b)));
  }
  /** A tongue slung round the bath, in one piece: out of the mouth, up or down to height y, and level from there. */
  sling({ g, links, tip }, from, angle, far, y, time) {
    g.visible = true;
    const x = Math.sin(angle), z = Math.cos(angle), at = (k, v) => {
      const d = far * k, e = Math.min(1, d / Math.min(13, far * 0.8)), s = e * e * (3 - 2 * e), out = Math.min(1, d / 9), wave = Math.sin(k * 14 - time * 11) * 0.12 * out;
      return v.set(mix(from.x + x * d, x * d, out), from.y + (y - from.y) * s + wave, mix(from.z + z * d, z * d, out));
    };
    links.forEach((o, i) => {
      at(i / LINKS, this.b); at((i + 1) / LINKS, this.c);
      const w = 1.15 - (i / LINKS) * 0.35, long = this.b.distanceTo(this.c);
      o.position.lerpVectors(this.b, this.c, 0.5); o.lookAt(this.c); o.scale.set(w, w, long / 1.05);
    });
    at(1, tip.position); tip.lookAt(this.c.copy(tip.position).multiplyScalar(2).sub(at(0.97, this.b)));
  }
  /** The hands that come for you and your friends. */
  grabs(boss, time) {
    this.hands.forEach((g, i) => {
      const at = boss?.state === 'grab' && boss.clock > GRAB.show && boss.prey?.[i];
      g.visible = !!at;
      if (!at) return;
      const { h: { root, joints: j }, links } = g.userData, late = boss.clock > GRAB.hold, h = boss.handFor(at.from), p = late && at.now ? { ...at.now, y: at.now.y + 0.9 } : h, l = boss.maw(), out = this.a.set(p.x - l.x, 0, p.z - l.z);
      const far = Math.max(0.01, out.length()); out.divideScalar(far);
      root.position.set(p.x - out.x * 0.35, p.y + 0.55, p.z - out.z * 0.35); root.rotation.set(0.25 - h.closed * 0.15, Math.atan2(out.x, out.z), late ? 0 : Math.sin(time * 5 + i) * 0.2, 'YXZ');
      for (let n = 0; n < 5; n++) { const wave = late ? 0 : Math.sin(time * 6 + n * 0.8) * 0.2; bend(j['low' + n], n === 4 ? 0.2 + h.closed * 0.5 : 0.1 + wave + h.closed * 0.95, n === 4 ? -h.closed * 1.3 : 0); bend(j['high' + n], 0.25 + wave + h.closed * 1.15); }
      const wrist = this.b.set(root.position.x - out.x * 1.4, root.position.y + 0.2, root.position.z - out.z * 1.4), put = (k, v) => v.set(l.x + (wrist.x - l.x) * k, l.y + (wrist.y - l.y) * k + Math.sin(k * Math.PI) * Math.min(3, far * 0.15) + Math.sin(k * 8 - time * 5) * 0.15, l.z + (wrist.z - l.z) * k);
      const size = wrist.distanceTo(this.c.set(l.x, l.y, l.z)) / LINKS;
      links.forEach((o, n) => { put((n + 0.5) / LINKS, o.position); o.lookAt(put((n + 0.8) / LINKS, this.c)); o.scale.set(1, 1, Math.max(0.1, size * 1.15)); });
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
    for (const t of this.tongues) { t.g.visible = false; if (!boss?.sweeps.length) t.swept = null; }
    this.glide ??= new Glide(['head', 'jaw', 'brow', 'lidL', 'lidR'].map((n) => this.joints[n])); this.turning ??= new Glide([this.heap], { time: 0.5, move: false });
    if (!this.root.visible) { this.glide.reset(); this.turning.reset(); return; }
    this.glide.restore(); this.turning.restore();
    const { joints: j } = this, fat = 1 + Math.sin(time * 2) * 0.015 - boss.squash * 0.5;
    this.heap.position.set(boss.x, boss.y, boss.z); this.heap.scale.set(fat * (boss.full ? 1.1 : 1), 1 + boss.squash, fat * (boss.full ? 1.1 : 1));
    this.heap.position.y += boss.fall * LIE.up; this.heap.rotation.set(0, boss.yaw, boss.fall * LIE.roll, 'YXZ');
    bend(j.head, -boss.mouth * 0.5 - boss.fall * 0.15, 0, Math.sin(time * 0.7) * 0.05 * (1 - boss.dark)); bend(j.jaw, boss.mouth * 0.3);
    bend(j.duck, 0, Math.sin(time * 0.8) * 0.5, Math.sin(time * 3.1) * 0.12); bend(j.brow, 0, 0, Math.sin(time * 0.9) * 0.05); j.brow.position.y = j.brow.userData.at[1] - (boss.enraged ? 0.45 : 0) + (boss.state === 'gulp' || boss.state === 'intro' ? 0.5 : 0);
    const daze = boss.state === 'dazed' || (boss.state === 'dying' && !boss.dark), blink = Math.sin(time * 0.8) > 0.985 || boss.lids < 0.9;
    for (const [n, side] of [['L', 1], ['R', -1]]) {
      j['dead' + n].visible = boss.dark > 0.5; j['pupil' + n].visible = j['lid' + n].visible = !j['dead' + n].visible;
      bend(j['lid' + n], blink ? 1.1 : boss.state === 'gulp' ? -0.75 : boss.enraged ? 0.35 : 0.2); // grumpy, unless there is a toe about
      const a = daze ? time * 9 * side : Math.sin(time * 0.7) * 0.5;
      j['pupil' + n].position.set(daze ? Math.cos(a) * 0.6 : Math.sin(a) * 0.35 - side * 0.15, daze ? Math.sin(a) * 0.6 : -0.45, daze ? 1.55 : 1.62);
    }
    this.glide.update(dt); this.turning.update(dt);
    const lips = boss.maw(), from = this.a.set(lips.x, lips.y, lips.z);
    if (boss.sweeps.length) from.sub(boss).applyAxisAngle(UP, -boss.yaw).applyQuaternion(this.heap.quaternion).add(boss); // it may still be turning round
    if (boss.sweeps.length) boss.sweeps.forEach((s, i) => {
      const t = this.tongues[i];
      if (!t) return;
      const y = s.y + (s.high > 0.5 ? SWEEP.high : SWEEP.low), k = 1 - Math.exp(-9 * dt);
      if (!t.swept) t.swept = { y, far: 6 };
      t.swept.y += (y - t.swept.y) * k; t.swept.far += (SWEEP.reach * (s.live > 0.5 ? 0.86 : 0.32) - t.swept.far) * k;
      this.sling(t, from, s.angle, t.swept.far, t.swept.y, time);
    });
    else if (boss.out > 0.05) { const to = new THREE.Vector3(boss.tip.x, boss.tip.y + 0.4, boss.tip.z).lerp(from, 1 - Math.min(1, boss.out)); this.lay(this.tongues[0], from, to, boss.state === 'lick' ? 4 : 1.2, time); }
    this.metal.userData.flash.value = Math.min(0.4, boss.flash * 4); this.wet.userData.flash.value = Math.min(0.12, boss.flash * 2) + (boss.blow ? 0.012 : 0); // it lights up when you can punch it
    this.metal.userData.pulse.value = 1 + (boss.enraged ? 0.5 + 0.5 * Math.sin(time * 12) : 0);
  }
}
