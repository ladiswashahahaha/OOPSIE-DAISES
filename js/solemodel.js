// What the Toelicker's soul looks like: a ghost of a foot, standing on its heel, with the Toelicker's own face sunk
// into its sole and its toes for hair. Built with flesh.js, in the units of sole.js. Looks only: what can be shot and
// what hurts is there.
import * as THREE from 'three';
import { Glide } from './glide.js';
import { EYES, KICK, STOMP, TWIRL } from './sole.js';
import { BossView } from './bossview.js';
import { Flesh, Live, TAU, along, blend, bump, clamp, ease, hide, lumps, mix, rgb, smooth } from './flesh.js';
import { bend } from './sculpt.js';

const PALE = rgb('#cfe6ba'), DEEP = rgb('#2f6a5a'), CALLUS = rgb('#e8dc98'), SORE = rgb('#c8606a'), NAIL = rgb('#f8f4c8'), DIRT = rgb('#7a7a3c'), EYE = rgb('#f0ffb0'), HAIR = rgb('#1f4a30'), HAIRTIP = rgb('#7fae4a'), GULLET = rgb('#041410'), GUM = rgb('#7a4a62'), BLACK = rgb('#07110c');
// How wide it is from the heel up, and how far its sole and its other side stick out.
const WIDE = [[0, 1.75], [1.2, 2.1], [3, 2.02], [4.8, 1.92], [6.6, 2.3], [8.4, 2.85], [9.6, 2.8], [10.4, 2.5]], SOLE = [[0, 1.3], [1.4, 1.65], [3.2, 1.45], [5, 1.2], [6.6, 1.3], [8.6, 1.6], [9.6, 1.3], [10.4, 0.9]], BACK = [[0, 1.3], [1.6, 1.75], [3.4, 1.9], [5, 1.75], [7, 1.35], [9, 1.05], [10.4, 0.8]];
const TOES = [[1.95, 0.98, 2.05], [0.62, 0.67, 1.95], [-0.52, 0.6, 1.7], [-1.5, 0.55, 1.42], [-2.32, 0.52, 1.12]]; // where, how thick, how long
const LINKS = 30, STEP = 0.36; // its smoke

const skinny = (x, y, z, more = 0) => { const v = lumps(x * 0.7 + 3, y * 0.7, z * 0.7), line = smooth(0.1, 0, Math.abs(lumps(x * 0.9, y * 0.45 + 20, z * 0.9))); return { tint: blend(PALE, DEEP, clamp(0.18 + 0.4 * v + 0.42 * line + more)), wet: 0.75, glow: 0.04 }; };
/** A toenail nobody has cut. */
const nail = (s, at, turn, w, h) => s.within(at, turn, () => s.ball([0, 0, 0], [w, h, 0.15], (u, v, [x, y]) => ({ tint: blend(blend(NAIL, DIRT, 0.25 + 0.25 * Math.sin(x * 16)), DIRT, 0.8 * smooth(0.55, 0.95, y / h)), wet: 1, glow: 0.14 }), { dent: ([x, y]) => (Math.abs(x) ** 4 + Math.abs(y) ** 4 + 0.02) ** -0.2, sides: 14, rings: 8 }));

function fleshFoot() {
  const s = new Flesh('sole');
  s.joint('foot', null, [0, 0, 0]);
  s.sheet(44, 52, (u, v) => {
    const a = u * TAU, y = 10.5 * v, end = Math.sqrt(clamp(1 - (1 - Math.min(1, y / 1.3)) ** 2)) * Math.sqrt(clamp(1 - (1 - Math.min(1, (10.5 - y) / 0.9)) ** 2)), c = Math.cos(a), sn = Math.sin(a), k = (Math.abs(sn) ** 2.5 + Math.abs(c) ** 2.5) ** -0.4 * end;
    let x = sn * along(WIDE, y) * k, z = c * along(c > 0 ? SOLE : BACK, y) * k;
    if (c > 0) z -= 0.5 * bump(x - 1.6, (y - 4.6) * 0.6, 1.1) + 0.1 * smooth(0.12, 0, Math.abs(Math.sin(y * 2.6 + x * 0.35 + lumps(x, y * 0.5, 4) * 1.6))) * bump(0, (y - 5.6) / 3, 1) + 0.25 * bump(Math.abs(x) - 1.05, y - EYES.y, 0.9) - 0.22 * bump(x - 1.7, y - 8.9, 0.9);
    else z -= 0.16 * bump(((x + 5) % 0.95) - 0.47, 0, 0.14) * smooth(4.5, 8, y); // sinews
    return [x + 0.12 * lumps(y, z, 2), y, z];
  }, (u, v, [x, y, z]) => {
    const hard = z > 0 ? Math.max(bump(x, y - 1.2, 1.5, 0.9), 0.8 * bump(x - 1.6, y - 9, 0.9), 0.6 * bump(x + 1.7, y - 8.8, 0.7)) : 0, o = skinny(x, y, z, z > 0 ? 0.3 * bump(Math.abs(x) - 1.05, y - EYES.y, 1) : 0), crack = smooth(0.09, 0.01, Math.abs(lumps(x * 2.4, y * 1.6, 9))) * hard;
    o.tint = blend(blend(blend(o.tint, CALLUS, 0.6 * hard), SORE, 0.25 * smooth(8, 10.4, y)), DEEP, 0.6 * crack); return o;
  }, { round: true });
  for (const [a, b, c] of [[-1.6, -0.4, 0.5], [1.2, 0.3, 0.9], [-0.2, 1.1, -0.6]]) s.tube([[a, 8.8, -1.06, 0.07], [b, 7, -1.45, 0.11], [c, 5.2, -1.8, 0.1], [c * 0.6, 3.8, -2, 0.04]], { tint: rgb('#6aa8a0'), wet: 0.8, glow: 0.12 }, { sides: 7 }); // veins
  for (const side of [1, -1]) s.ball([side * 1.75, 3.5, -1.5], [0.72, 0.8, 0.75], (u, v, p) => skinny(...p));
  s.joint('ankle', 'foot', [0, 3.3, -1.9]);

  TOES.forEach(([x, r, l], i) => {
    const flesh = (t, a, p) => { const o = skinny(p[0] + i * 3, p[1], p[2]), fold = smooth(0.3, 0, Math.abs(p[1] - l * 0.04)); o.tint = blend(blend(o.tint, SORE, 0.42 * smooth(0.35, 1, t)), DEEP, 0.35 * fold * (p[2] > 0 ? 1 : 0.4)); return o; };
    s.joint('toe' + i, 'foot', [x, 9.85 - i * i * 0.075, 0.05], [0, 0, -x * 0.035]);
    s.tube([[0, -0.55, 0, r * 0.92], [0, l * 0.28, 0, r * 0.86, r * 0.82], [0, l * 0.52, 0, r * 0.84]], flesh, { sides: 16 });
    s.joint('tip' + i, 'toe' + i, [0, l * 0.5, 0]);
    s.tube([[0, -r * 0.5, 0, r * 0.76], [0, 0, 0.02, r * 0.86], [0, l * 0.22, 0.1, r * 1.08], [0, l * 0.45, 0.08, r * 0.92], [0, l * 0.45 + r * 0.42, 0.04, r * 0.35]], flesh, { sides: 16 });
    nail(s, [0, l * 0.36, -r * 0.93], [0.12, 0, 0], r * 0.6, r * 0.66);
    s.now = s.joints.find((j) => j.name === 'toe' + i);
    for (let n = 0; n < (i ? 7 : 16); n++) { const a = n * 2.4, h = ((n * 37) % 11) / 11; s.lock([Math.sin(a) * r * 0.55, l * (0.05 + h * 0.4), -r * 0.8], [Math.sin(a) * 0.5, 0.2, -1], [Math.sin(a), 0.5, -0.5], 0.75 + h * 0.6, 0.14, HAIR, HAIRTIP, { curl: 0.12, glow: 0.12 }); }
  });

  // The face. You know this face.
  s.joint('face', 'foot', [0, 0, 0]);
  s.joint('gape', 'face', [0, 3.75, 1.25]); s.ball([0, 0, 0], [1.6, 1, 0.34], (u, v, [x, y, z]) => ({ tint: blend(GULLET, GUM, 0.35 * smooth(0.8, 1.6, Math.abs(x)) * +(z > 0)) }));
  const curve = (x) => -0.34 * (x / 1.7) ** 2, row = (from, to, y, z) => Array.from({ length: 9 }, (_, i) => { const x = from + ((to - from) * i) / 8; return [x, y + curve(x), z - 0.14 * x * x, 0.27 - 0.06 * Math.abs(x)]; });
  const lip = (t, a, p) => { const o = skinny(p[0] * 2, p[1] * 2, p[2] * 2, 0.12 + 0.12 * Math.sin(p[0] * 9)); o.tint = blend(o.tint, SORE, 0.35); return o; };
  s.joint('upper', 'face', [0, 4.35, 1.42]); s.tube(row(-1.5, 1.5, 0.12, 0.14), lip, { sides: 12 });
  for (let i = 0; i < 8; i++) { const x = -1.26 + i * 0.36; nail(s, [x, -0.3 + curve(x) - (i * 5 % 3) * 0.05, 0.07 - 0.09 * x * x], [Math.PI, 0, 0.08 * ((i * 7) % 3 - 1)], 0.185, 0.42); }
  s.joint('lower', 'face', [0, 3.2, 1.4]); s.tube(row(-1.45, 1.45, -0.1, 0.14), lip, { sides: 12 });
  for (let i = 0; i < 7; i++) { if (i === 2) continue; const x = -1.11 + i * 0.37; nail(s, [x, 0.22 + curve(x) + (i * 5 % 3) * 0.05, 0.06 - 0.09 * x * x], [0, 0, 0.1 * ((i * 11) % 3 - 1)], 0.19, 0.34); }
  s.joint('nose', 'face', [0, 5.75, 1.45]); s.ball([0, 0, 0], [0.62, 0.5, 0.55], (u, v, [x, y, z]) => ({ ...skinny(x, y, z, 0.5 * bump(Math.abs(x) - 0.26, y + 0.2, 0.13)), wet: 1 }), { dent: ([x, y, z]) => 1 - (z > 0 ? 0.25 * bump(Math.abs(x) - 0.42, y + 0.35, 0.2) : 0) });
  s.both((side, n) => {
    s.joint('eye' + n, 'face', [side * 1.05, EYES.y - 0.05, 1.12]);
    s.ball([0, 0, 0], [0.94, 0.96, 0.82], (u, v, [x, y, z]) => ({ tint: blend(EYE, rgb('#5aa060'), 0.8 * smooth(0.09, 0.01, Math.abs(lumps(x * 3 + 4, y * 3, z))) * smooth(0.4, 0.9, Math.hypot(x, y))), wet: 1, glow: 0.7 }), { sides: 24, rings: 18 });
    s.joint('pupil' + n, 'eye' + n, [0, 0, 0]); s.within([0, 0, 0], [Math.PI / 2, 0, 0], () => s.ball([0, 0, 0], [0.97, 0.85, 0.99], (u, v) => ({ tint: v > 0.4 ? BLACK : blend(rgb('#2c6a3c'), rgb('#7ad060'), 0.5 + 0.5 * Math.sin(u * TAU * 9)), wet: 1, glow: v > 0.4 ? 0 : 0.35 }), { from: 0.84, to: 1, sides: 18, rings: 9 }));
    const fold = (u, v, [x, y, z]) => skinny(x * 2, y * 2, z * 2, 0.25 + 0.2 * Math.sin(y * 13));
    s.joint('lid' + n, 'eye' + n, [0, 0, 0]); s.ball([0, 0, 0], [1.07, 1.08, 0.95], fold, { from: 0.04, to: 1, sides: 22, rings: 8 });
    s.joint('bag' + n, 'eye' + n, [0, -0.05, 0]); s.ball([0, 0, 0], [1.06, 1.12, 0.98], fold, { from: -1, to: -0.4, sides: 22, rings: 7 });
  });
  s.joint('brow', 'face', [0, EYES.y + 0.95, 1.75]);
  for (let i = 0; i < 80; i++) { const t = (i + 0.5) / 80, x = -2.05 + 4.1 * t, r = ((i * 7919) % 97) / 97, dip = 0.62 * (1 - Math.abs(x) / 2.05) ** 0.8; s.lock([x, 0.42 - dip + (r - 0.5) * 0.4, -0.1 - Math.abs(x) * 0.12 + r * 0.25], [x * 0.2, 0.15, 1], [x * 0.6 + (r - 0.5) * 0.5, -0.9, 0.25], 0.62 + r * 0.45, 0.24, HAIR, HAIRTIP, { stiff: 0.42, glow: 0.12 }); }
  return s.finish();
}

const A = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

export class SoleView extends BossView {
  constructor(scene) {
    super(scene, { ring: '#c8ff8a', bolt: '#6fae3a', core: '#f8ffe0' });
    const mould = fleshFoot();
    this.feet = [0, 1].map(() => {
      const paint = hide({ rim: '#b8ff9a', grain: 16, ghost: 0.12, wind: 0.6 }), { root, joints } = mould(paint); this.root.add(root);
      const smoke = new Live(paint, LINKS, 14, (k, a) => ({ r: mix(1.75, 1.25, smooth(0, 0.3, k)) * (1 - k) ** 0.75 * (1 + 0.16 * Math.sin(a * 3 + k * 16) * smooth(0.1, 0.4, k)) + 0.01, tint: blend(PALE, DEEP, clamp(0.2 + 0.7 * k + 0.25 * Math.sin(a * 3 + k * 16))), wet: 0.4, glow: 0.12 + 0.25 * k }));
      scene.add(smoke.mesh); return { paint, root, joints, smoke, chain: smoke.path.map(() => new THREE.Vector3()), fresh: true };
    });
    this.feet[1].joints.face.visible = false; // the other one has nothing to say
    this.root.traverse((o) => { o.frustumCulled = false; });
    this.mouth = 0.2;
  }
  /** What toe i is doing: [how far it curls, how much of that is in the tip, how far it leans out]. */
  toe(boss, f, i, time, mirror) {
    const { state, clock } = boss, lead = f === (boss.lead ?? boss), wave = Math.sin(time * 2.5 - i * 0.7), wriggle = [0.12 + wave * 0.16, 0.18 + wave * 0.2, 0];
    if (!mirror || lead) switch (state) {
      case 'intro': if (boss.toes) return [-0.25 + Math.sin(time * 17 - i * 1.3) * 0.35, 0.3, 0.16]; break;
      case 'stomp': { const t = clock - boss.sent * (STOMP.up + STOMP.hang + STOMP.down + STOMP.rest); if (!lead) break; return t < STOMP.up + STOMP.hang ? [-0.5 * ease(clamp(t / STOMP.up)), -0.3, 0.2] : t < STOMP.up + STOMP.hang + STOMP.down ? [0.1, 0, 0.12] : [0.35, 0.7, 0.05]; } // spreads, slaps, grips
      case 'kick': { const t = clock - boss.sent * (KICK.wind + KICK.go + KICK.rest); return t < KICK.wind ? [0.75, 1.2, -0.03] : t < KICK.wind + KICK.go ? [-0.2, 0, 0] : [0.3 + wave * 0.2, 0.3, 0.05]; } // a fist, or whatever that is on a foot
      case 'piggy': { const n = boss.sent - 1, since = clock - 0.7 - n * 0.36, on = n % 5 === i, next = (n + 1) % 5 === i; return on && since < 0.3 ? [0.9 * (1 - since / 0.3), 0.5, 0] : next ? [-0.7, -0.4, 0] : [0.05 + wave * 0.06, 0.1, 0.06]; }
      case 'twirl': return clock < TWIRL.wind ? [0.6, 0.9, 0] : [-0.25 + Math.sin(time * 20 + i) * 0.06, -0.1, 0.24];
      case 'prints': { const tap = Math.max(0, Math.sin(time * 9 - i * 0.7)); return [0.1 - 0.55 * tap, 0.15, 0.03]; }
      case 'dazed': return i ? [0.4 + Math.sin(time * 21 + i * 2) * 0.12, 0.7, 0.04] : [-0.35 + Math.sin(time * 9) * 0.12, -0.1, -0.1];
      case 'dying': return [clock < 2 ? 0.4 + Math.sin(time * 25 + i * 2) * 0.35 : 0.3, clock < 2 ? 0.5 : 0.35, 0.05];
    }
    if (state === 'hop' && !mirror) { const k = (clock * 2.6) % 1, grip = bump(k > 0.5 ? k - 1 : k, 0, 0.13); return [wriggle[0] - 0.3 * Math.sin(k * Math.PI) + grip * 0.5, wriggle[1] + grip * 0.7, 0.08 * Math.sin(k * Math.PI)]; }
    return wriggle;
  }
  pose(foot, f, boss, dt, time, mirror) {
    const { root, joints: j, paint } = foot, { squash = 0 } = f, late = time + (mirror ? 1.3 : 0), { state, clock } = boss, soft = 1 - Math.exp(-dt * 16);
    const hop = state === 'hop' && !mirror ? Math.cos(((clock * 2.6) % 1) * TAU) * 0.05 : 0, reel = state === 'dazed' && !mirror ? 1 : 0;
    root.position.set(f.x, f.y + 1.5 * f.tilt, f.z); root.rotation.set((f.tilt * Math.PI) / 2 + hop + reel * Math.sin(time * 7) * 0.05, f.yaw, Math.sin(late * 2.2) * 0.04 + reel * Math.sin(time * 5) * 0.08, 'YXZ');
    root.scale.set((1 - squash * 0.6) * (mirror ? -1 : 1), 1 + squash, 1 - squash * 0.6);
    foot.toes ??= TOES.map(() => [0.1, 0.1, 0]);
    for (let i = 0; i < 5; i++) {
      const now = foot.toes[i], to = this.toe(boss, f, i, late, mirror), k = foot.fresh ? 1 : soft; for (let n = 0; n < 3; n++) now[n] = mix(now[n], to[n], k);
      bend(j['toe' + i], now[0], 0, -(TOES[i][0] - 0.1) * now[2]); bend(j['tip' + i], now[1]);
      const sore = reel && !i ? 1.22 + 0.13 * Math.sin(time * 14) : 1; j['toe' + i].scale.setScalar(sore); // it stubbed that one
    }
    const u = paint.userData; u.time.value = time; u.solid.value = mirror ? boss.other.on * 0.8 : boss.fade; u.flash.value = Math.min(0.16, boss.flash * 1.6);
    u.pulse.value = 1 + (boss.blow && !mirror ? 2.2 : 0) + Math.sin(time * 4) * 0.2; // it lights up when you can punch it
  }
  /** Everything past the ankle is smoke, and smoke is always a little late. */
  trail(foot, dt, time) {
    const { root, joints: j, smoke, chain } = foot; root.updateMatrixWorld(true); j.ankle.getWorldPosition(A); const away = B.set(0, 0.35, -1).applyQuaternion(root.quaternion).normalize(), was = chain[0];
    const jump = foot.fresh || was.distanceTo(A) > 25; was.copy(A).addScaledVector(away, -0.5);
    for (let i = 1; i <= LINKS; i++) {
      const p = chain[i], prev = chain[i - 1], k = i / LINKS, hold = jump ? 1 : 1 - Math.exp(-dt * mix(40, 2.5, Math.sqrt(k))); if (jump) p.copy(prev).addScaledVector(away, STEP);
      p.sub(prev); if (p.lengthSq() < 1e-6) p.copy(away); p.normalize(); p.x = mix(p.x, mix(away.x, 0, k * 0.7), hold); p.y = mix(p.y, mix(away.y, 0.7, k * 0.7), hold); p.z = mix(p.z, mix(away.z, 0, k * 0.7), hold); if (p.lengthSq() < 1e-6) p.y = 1; p.normalize().multiplyScalar(STEP).add(prev);
      const w = k * k * 0.9; smoke.path[i].set(p.x + Math.sin(time * 2.4 - k * 7) * w, Math.max(0.3, p.y + Math.sin(time * 1.9 - k * 5) * w * 0.5), p.z + Math.cos(time * 2.1 - k * 6) * w);
    }
    smoke.path[0].copy(chain[0]); smoke.lay(UP); smoke.mesh.visible = true; foot.fresh = false;
  }
  /** Its face: [mouth open 0 to 1, brow up, eyes wide], for whatever it is up to. */
  mood(boss, time) {
    const { state, clock } = boss;
    switch (state) {
      case 'intro': return boss.toes ? [1, 0.1, 0.5] : [0.05, 0, 0];
      case 'stomp': { const t = clock - boss.sent * (STOMP.up + STOMP.hang + STOMP.down + STOMP.rest); return t < STOMP.up + STOMP.hang ? [0.45, 0.35, 0.4] : [0.95, -0.2, 0.3]; }
      case 'kick': { const t = clock - boss.sent * (KICK.wind + KICK.go + KICK.rest); return t < KICK.wind ? [0.02, -0.3, -0.25] : t < KICK.wind + KICK.go ? [1.05, -0.15, 0.5] : [0.3, 0, 0]; }
      case 'twirl': return clock < TWIRL.wind ? [0.1, -0.1, 0] : [0.75 + 0.15 * Math.sin(time * 9), 0.4, 0.5];
      case 'piggy': return [0.25 + 0.5 * Math.max(0, 1 - ((clock - 0.7 + 3.6) % 0.36) / 0.2), 0.15, 0];
      case 'prints': return [0.08, -0.15, -0.35]; // it isn't angry, it is disappointed
      case 'dazed': return [0.8 + 0.2 * Math.sin(time * 17), 0.55, 0.6];
      case 'dying': return [clock < 2 ? 1.1 : 0.25, clock < 2 ? 0.6 : 0.3, 0.3];
      default: return [0.2 + 0.1 * Math.sin(time * 2.6), 0, 0];
    }
  }
  update(boss, dt, time) {
    this.air(boss, time);
    this.root.visible = !!boss && boss.state !== 'gone';
    this.glides ??= this.feet.map((f) => new Glide(['brow', 'lidL', 'lidR', 'pupilL', 'pupilR'].map((n) => f.joints[n]), { time: 0.16 }));
    if (!this.root.visible) { for (const g of this.glides) g.reset(); for (const f of this.feet) { f.slide?.reset(); f.smoke.mesh.visible = false; f.fresh = true; } return; }
    for (const g of this.glides) g.restore();
    for (const f of this.feet) (f.slide ??= new Glide([f.root], { time: 0.3, far: 40 })).restore(); // a kick out of the ring slides back in
    const [a, b] = this.feet, { joints: j } = a;
    this.pose(a, boss, boss, dt, time, false);
    b.root.visible = boss.other.on > 0.02; if (b.root.visible) this.pose(b, boss.other, boss, dt, time, true); else { b.smoke.mesh.visible = false; b.fresh = true; }
    const daze = ['dazed', 'dying'].includes(boss.state), [open, brow, wide] = this.mood(boss, time); this.mouth = mix(this.mouth, open, 1 - Math.exp(-dt * 18)); const m = this.mouth;
    j.gape.scale.set(1.04 - m * 0.12, 0.3 + m * 0.95, 1); j.upper.position.y = j.upper.userData.at[1] - 0.42 + m * 0.62; j.lower.position.y = j.lower.userData.at[1] + 0.34 - m * 0.72; j.gape.position.y = 3.72 - m * 0.05;
    j.upper.scale.x = j.lower.scale.x = 1.04 - m * 0.14; bend(j.upper, 0, 0, Math.sin(time * 1.1) * 0.04); bend(j.lower, 0, 0, Math.sin(time * 0.9 + 1) * 0.05 + (daze ? Math.sin(time * 15) * 0.05 : 0)); j.nose.scale.setScalar(1 + 0.05 * Math.sin(time * 5) + m * 0.08);
    j.brow.position.y = j.brow.userData.at[1] - (boss.enraged ? 0.22 : 0) + brow * 0.75; bend(j.brow, 0, 0, Math.sin(time * 0.9) * 0.05);
    for (const [n, side] of [['L', 1], ['R', -1]]) {
      const shut = boss.lids < 0.1 || Math.sin(time * 0.9) > 0.985; bend(j['lid' + n], shut ? 1.35 : 0.14 - wide * 1.3, 0, side * (boss.enraged ? -0.25 : -0.08)); j['bag' + n].position.y = j['bag' + n].userData.at[1] + (shut ? 0.1 : 0);
      const spin = time * 9 * side; bend(j['pupil' + n], daze ? Math.sin(spin) * 0.4 : 0.12, daze ? Math.cos(spin) * 0.4 : -side * 0.07 + Math.sin(time * 0.8) * 0.22);
    }
    for (const g of this.glides) g.update(dt);
    for (const f of this.feet) if (f.root.visible) { f.slide.update(dt); this.trail(f, dt, time); } else f.slide.reset();
  }
}
