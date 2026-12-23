// The Hunger in its larder: what its body does while it fights, the dark it lives in, and what hangs from the ceiling.
// Looks only: what can be shot and what hurts is in hunger.js, and the body itself is in hungerbody.js.
import * as THREE from 'three';
import { BossView } from './bossview.js';
import { ARM, HungerBody, SHOULDER } from './hungerbody.js';
import { CRAWL, HANG, SWEEP } from './hunger.js';
import { ROOF } from './larder.js';
import { Sculpt, SECTION, skin } from './sculpt.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), mix = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);
const SPIKES = 60, REACH = ARM[0] + ARM[1];
const lump = () => { const s = new Sculpt(14); s.joint('lump', null, [0, 0, 0]); s.loft([[-0.6, 0.3, 0.3], [-0.3, 0.9, 0.8], [0.2, 1, 1.1], [0.6, 0.4, 0.3]], { cell: 'sinew', tint: '#9a1a1a', section: SECTION.round }); return s.finish(); };
/** What comes up through the floor: a loop of it, with a point. */
function sculptSpike() {
  const s = new Sculpt(12), wet = { cell: 'sinew', tint: '#a8332a', shade: [0.35, 1.2], section: SECTION.round }; s.joint('spike', null, [0, 0, 0]);
  for (const [a, out, tall, w] of [[0, 0, 1, 0.42], [1.4, 0.6, 0.66, 0.3], [3.7, 0.55, 0.74, 0.3], [5.2, 0.62, 0.5, 0.26]]) { const x = Math.sin(a) * out, z = Math.cos(a) * out; s.limb([x * 0.7, -0.1, z * 0.7], [x, tall * 0.5, z], [[0, w, w], [0.5, w * 1.15, w * 1.15], [1, w * 0.8, w * 0.8]], wet); s.limb([x, tall * 0.48, z], [x * 0.7 + 0.08, tall, z * 0.7], [[0, w * 0.8, w * 0.8], [0.4, w * 0.62, w * 0.62], [1, 0.02, 0.02]], { ...wet, tint: '#d8a080' }); }
  return s.finish();
}
/** A hook on a chain, and for most of them something wrapped up in a sheet. */
function sculptHook(full, long) {
  const s = new Sculpt(16), iron = { cell: 'ribbed', tint: '#4a4238' }; s.joint('hook', null, [0, 0, 0]);
  s.limb([0, 0, 0], [0, long, 0], [[0, 0.07, 0.07], [1, 0.07, 0.07]], iron); s.limb([0, 0.05, 0], [0, -0.7, 0.05], [[0, 0.12, 0.12], [1, 0.1, 0.1]], iron); s.limb([0, -0.66, 0.05], [0, -0.85, 0.35], [[0, 0.1, 0.1], [1, 0.09, 0.09]], iron); s.limb([0, -0.85, 0.35], [0, -0.45, 0.55], [[0, 0.09, 0.09], [1, 0.02, 0.02]], iron);
  if (full) { s.loft([[-5.3, 0.3, 0.3], [-4.9, 0.95, 0.85], [-3.6, 1.35, 1.1], [-2.2, 1.2, 1], [-1.3, 0.6, 0.6], [-0.7, 0.24, 0.24]], { cell: 'cloth', tint: '#8a7a66', section: SECTION.round, shade: [0.45, 1] }); for (const y of [-1.35, -2.9, -4.4]) s.loft([[y - 0.07, 1.42 - Math.abs(y + 3) * 0.3, 1.2 - Math.abs(y + 3) * 0.24], [y + 0.07, 1.42 - Math.abs(y + 3) * 0.3, 1.2 - Math.abs(y + 3) * 0.24]], { cell: 'ribbed', tint: '#2a2018', section: SECTION.round }); s.loft([[-5.36, 0.5, 0.42], [-5.1, 0.98, 0.88]], { cell: 'plain', tint: '#5a1210', section: SECTION.round }); }
  return s.finish();
}

export class HungerView extends BossView {
  constructor(scene) {
    const paint = skin({ rim: '#5a2018' }), blob = lump();
    super(scene, { ring: '#ff3a22', bolt: '#a81818', core: '#ffd8b0' }, () => blob(paint).root);
    this.scene = scene; this.paint = paint; this.him = new HungerBody(); this.root.add(this.him.root);
    const spike = sculptSpike()(paint).root, piece = []; spike.traverse((o) => { if (o.isMesh) piece.push(o); });
    const many = (g, m) => { const o = new THREE.InstancedMesh(g, m, SPIKES); o.count = 0; o.frustumCulled = false; scene.add(o); return o; };
    this.spikes = many(piece[0].geometry, piece[0].material);
    this.spots = many(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff2a10', transparent: true, opacity: 0.42, depthWrite: false, fog: false }));
    this.rims = many(new THREE.RingGeometry(0.93, 1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb23f', fog: false }));
    const strip = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5); this.laneMats = [this.flat('#ff2a10', 0.3), this.flat('#ffb23f', 0.6)]; for (const m of this.laneMats) m.fog = false;
    [this.lane] = this.pool(1, () => new THREE.Mesh(strip, this.laneMats[0]));
    const slice = new THREE.CircleGeometry(1, 30, Math.PI / 2 - SWEEP.wide, SWEEP.wide * 2).rotateX(-Math.PI / 2).rotateY(Math.PI); // open towards +z
    [this.fan] = this.pool(1, () => new THREE.Mesh(slice, this.laneMats[0]));
    // The wind into him, as streaks.
    [this.wind] = this.pool(1, () => { const p = new Float32Array(120 * 6), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#c8a088', transparent: true, opacity: 0.5, fog: false })); });
    this.hands = [new THREE.Vector3(5, -3, 2), new THREE.Vector3(-5, -3, 2)]; this.grips = [0.4, 0.4]; this.v = new THREE.Vector3(); this.w = new THREE.Vector3(); this.last = new THREE.Vector3(); this.drag = new THREE.Vector3(); this.inv = new THREE.Matrix4();
  }
  /** Hooks, whatever is on them, and the bulbs. They flicker when he is near, and one by one they give up. */
  scenery(map, boss, time) {
    const here = map.boss === 'hunger';
    if (here && !this.stuff) {
      this.stuff = new THREE.Group(); this.scene.add(this.stuff);
      this.hooks = map.hooks.map((h) => { const o = sculptHook(h.full, ROOF - h.y)(this.paint).root, g = new THREE.Group(); o.position.y = h.y - ROOF; g.add(o); g.position.set(h.x, ROOF, h.z); this.stuff.add(g); return g; });
      const glass = new THREE.SphereGeometry(0.22, 8, 6), cord = new THREE.CylinderGeometry(0.03, 0.03, 1, 4).translate(0, 0.5, 0), dark = new THREE.MeshBasicMaterial({ color: '#0a0806' });
      const pool = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), cone = new THREE.CylinderGeometry(0.03, 1, 1, 24, 1, true).translate(0, -0.5, 0);
      const soft = (max) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec3 at; void main(){ at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `uniform float k; varying vec3 at; void main(){ gl_FragColor = vec4(vec3(1., .62, .3) * k * ${max}, 1.); }` });
      this.bulbs = map.bulbs.map((b) => {
        const g = new THREE.Group(), lit = new THREE.MeshBasicMaterial({ color: '#ffc27a', fog: false }), wire = new THREE.Mesh(cord, dark), bulb = new THREE.Mesh(glass, lit), spot = new THREE.Mesh(pool, soft('.2 * pow(max(0., 1. - length(at.xz)), 1.5)')), beam = new THREE.Mesh(cone, soft('.035 * (1. + at.y)'));
        wire.scale.y = ROOF - b.y; g.position.set(b.x, b.y, b.z); spot.position.y = 0.06 - b.y; spot.scale.setScalar(8.5); beam.scale.set(6, b.y, 6); g.add(wire, bulb, spot, beam); this.stuff.add(g); return { g, lit, soft: [spot.material, beam.material], b };
      });
    }
    if (!this.stuff) return;
    this.stuff.visible = here;
    if (!here) return;
    this.hooks.forEach((g, i) => { const near = boss ? clamp(1 - Math.hypot(boss.x - g.position.x, boss.z - g.position.z) / 9, 0, 1) : 0; g.rotation.set(Math.sin(time * 0.7 + i * 2) * (0.012 + near * 0.05), i * 1.3, Math.cos(time * 0.6 + i) * (0.012 + near * 0.05)); });
    this.bulbs.forEach(({ g, lit, soft, b }, i) => {
      const dead = boss && ((boss.stage > 1 && i !== 1) || (boss.stage > 0 && i % 2 === 0)), gone = boss && (['listen', 'lunge'].includes(boss.state) || (boss.state === 'intro' && boss.clock > 2.5 && boss.clock < 5.4)), near = boss ? clamp(1.3 - Math.hypot(boss.x - b.x, boss.z - b.z) / 12, 0, 1) : 0;
      const hum = 0.92 + 0.08 * Math.sin(time * 9 + i), dips = near * 0.45 * (0.5 + 0.5 * Math.sin(time * 4.1 + i * 3)), k = this[`lit${i}`] = mix(this[`lit${i}`] ?? 1, dead || gone ? 0 : hum - dips, 0.12);
      lit.color.setRGB(1 * k + 0.02, 0.6 * k + 0.015, 0.3 * k + 0.01); for (const m of soft) m.uniforms.k.value = k; g.rotation.z = Math.sin(time * 0.9 + i) * 0.03;
    });
  }
  ground(boss) {
    const strikes = boss?.strikes ?? [], n = Math.min(SPIKES, strikes.length), slapping = boss?.state === 'slap'; let up = 0, told = 0;
    for (const o of this.strikes) o.visible = false;
    for (let i = 0; i < n; i++) {
      const s = strikes[i], late = s.t - s.time;
      if (late < 0) { const k = clamp(s.t / s.time, 0.05, 1); this.q.identity(); this.p.set(s.x, s.y + 0.09, s.z); this.rims.setMatrixAt(told, this.m.compose(this.p, this.q, this.s.set(s.radius, 1, s.radius))); this.p.y -= 0.02; this.spots.setMatrixAt(told++, this.m.compose(this.p, this.q, this.s.set(s.radius * k, 1, s.radius * k))); }
      if (late < -0.04 || slapping || s.radius > 3) continue;
      const tall = late < 0.05 ? (late + 0.04) / 0.09 : 1 - clamp((late - 0.12) / 0.18, 0, 1);
      this.q.setFromEuler(this.e.set(0, i * 1.7 + s.x, 0)); this.p.set(s.x, s.y - 0.1, s.z); this.spikes.setMatrixAt(up++, this.m.compose(this.p, this.q, this.s.set(s.radius * 0.9, Math.max(0.01, tall) * (3 + s.radius * 0.6), s.radius * 0.9)));
    }
    if (boss?.state === 'hang' && boss.up > 20) { const r = HANG.r * boss.size; this.q.identity(); this.p.set(boss.x, 0.12, boss.z); this.rims.setMatrixAt(told, this.m.compose(this.p, this.q, this.s.set(r, 1, r))); this.p.y -= 0.02; this.spots.setMatrixAt(told++, this.m.compose(this.p, this.q, this.s.set(r * 0.35, 1, r * 0.35))); } // he is right over this
    this.spikes.count = up; this.spots.count = this.rims.count = told;
    if (up) this.spikes.instanceMatrix.needsUpdate = true; if (told) this.spots.instanceMatrix.needsUpdate = this.rims.instanceMatrix.needsUpdate = true;
  }
  /** He can't see you, so his head does something else: it hangs, it cocks, it snaps round to whatever made that sound. */
  nods(boss, dt, time) {
    const { state, clock } = boss, n = Math.floor(time / 1.9), rest = time / 1.9 - n, head = this.head ??= { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
    let x = 0.12 + 0.05 * Math.sin(time * 1.3), y = [0, 0.5, 0.1, -0.6, -0.2, 0.35, 0, -0.4][n % 8], z = [0, 0.35, 0.05, -0.3, 0.5, 0, -0.55, 0.15][n % 8], stiff = 420, drag = 26, breath = 0.5 + 0.5 * Math.sin(time * 2.6);
    switch (state) {
      case 'intro': if (clock < 3) { x = 0.75; y = 0; z = 0.1 * Math.sin(time * 8); } else if (clock < 5) { x = mix(0.75, -0.1, ease(clamp((clock - 3) / 1.6, 0, 1))); y = 0; z = 0.6 * ease(clamp((clock - 3.6) / 0.8, 0, 1)); stiff = 90; } else { x = -0.55; y = z = 0; } break;
      case 'listen': x = -0.05; y = [0.7, -0.7][Math.floor(clock / 0.7) % 2]; z = [0.65, -0.65][Math.floor(clock / 0.7) % 2]; breath = 0; break; // an ear, or where one was. He holds his breath, too
      case 'lunge': case 'crawl': x = boss.lane === 3 || state === 'lunge' ? -0.62 : -0.35; y = boss.lane === 3 ? 0.16 * Math.sin(time * 26) : 0; z = 0; break; // looks ahead, however low he is
      case 'scream': case 'hungrier': case 'starving': x = -0.6 + 0.05 * Math.sin(time * 41); y = 0; z = 0.12 * Math.sin(time * 33); breath = 1; break;
      case 'slap': x = 0.3; y = 0.3 * Math.sin(time * 5); z = 0; break;
      case 'sweep': x = 0.2; y = clamp(boss.arc, -1, 1) * 0.6; z = -clamp(boss.arc, -1, 1) * 0.25; break;
      case 'roots': x = 0.55; y = 0.1 * Math.sin(time * 9); z = 0; break;
      case 'retch': { const k = Math.sin(clock * 7); x = 0.1 - 0.5 * Math.max(0, -k) + 0.35 * Math.max(0, k); y = 0; z = 0; breath = 0.5 + 0.5 * k; break; }
      case 'swallow': x = -0.75; y = 0; z = 0.08 * Math.sin(time * 21); breath = 1; break;
      case 'hang': x = boss.up > 2 ? 0.7 : 0.3; y = 0.3 * Math.sin(time * 2); z = 0; break;
      case 'dazed': case 'lost': x = 0.45 + 0.2 * Math.sin(time * 3.1); y = 0.5 * Math.sin(time * 2.3); z = 0.45 * Math.sin(time * 2.7 + 1); stiff = 120; drag = 12; break;
      case 'dying': x = clock < 1.2 ? -0.6 : mix(-0.5, 0.95, ease(clamp((clock - 2) / 2, 0, 1))); y = clock < 1.2 ? 0.3 * Math.sin(time * 23) : 0; z = clock < 1.2 ? 0 : 0.35; stiff = 110; breath = clamp(1 - clock / 3, 0, 1); break;
      default: if (rest < 0.5) z += 0.05 * Math.sin(rest * 60) * (0.5 - rest); // it doesn't settle at once
    }
    if (this.fresh) Object.assign(head, { x, y, z, vx: 0, vy: 0, vz: 0 });
    const step = Math.min(dt, 0.1) / 6; for (let i = 0; i < 6; i++) for (const [k, v, to] of [['x', 'vx', x], ['y', 'vy', y], ['z', 'vz', z]]) { head[v] = (head[v] + (to - head[k]) * stiff * step) * Math.exp(-drag * step); head[k] += head[v] * step; }
    this.breath = mix(this.breath ?? 0, breath, 1 - Math.exp(-dt * 6)); this.him.look(head.x, head.y, head.z, this.breath, time);
  }
  /** On all fours his hands stay where he put them until he has gone past them. */
  crawls(boss, i, dt) {
    const { size, yaw, y } = boss, side = i ? -1 : 1, s = Math.sin(yaw), c = Math.cos(yaw), foot = (this.feet ??= [0, 1].map(() => ({ at: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), k: 1, on: false })))[i], other = this.feet[1 - i];
    const pace = Math.hypot(this.drag.x, this.drag.z), ahead = (4.6 + Math.min(2.4, pace * 0.07)) * size, w = 2.5 * size, goal = this.goal ??= new THREE.Vector3(); goal.set(boss.x + s * ahead + c * side * w, y + 0.4, boss.z + c * ahead - s * side * w);
    if (!foot.on || foot.at.distanceTo(goal) > 14 * size) { foot.at.copy(foot.on ? goal : this.handAt(i)); foot.from.copy(foot.at); foot.to.copy(goal); foot.k = foot.on ? 1 : 0; foot.on = true; }
    if (foot.k >= 1 && foot.at.distanceTo(goal) > (i ? 2.7 : 3) * size && other.k > 0.55) { foot.from.copy(foot.at); foot.k = 0; }
    if (foot.k < 1) { foot.k = Math.min(1, foot.k + dt / mix(0.26, 0.085, clamp(pace / 32, 0, 1))); foot.to.copy(goal); const e = ease(foot.k); foot.at.lerpVectors(foot.from, foot.to, e); foot.at.y += Math.sin(foot.k * Math.PI) * 1.7 * size; }
    return foot;
  }
  handAt(i) { return this.v.copy(this.hands[i]).applyMatrix4(this.him.trunk.matrixWorld); }
  update(boss, dt, time) {
    this.air(boss, time); this.ground(boss);
    const shown = this.root.visible = !!boss && boss.state !== 'gone';
    this.lane.visible = shown && (boss.lane === 1 || boss.lane === 2);
    if (this.lane.visible) { this.lane.material = this.laneMats[boss.lane - 1]; this.lane.position.set(boss.laneX, 0.12, boss.laneZ); this.lane.rotation.y = Math.atan2(boss.laneDx, boss.laneDz); this.lane.scale.set(CRAWL.r * 2 * boss.size, 1, Math.max(0.1, boss.laneFar)); }
    const spent = shown ? boss.clock - boss.sent * SWEEP.every : 0; this.fan.visible = shown && boss.state === 'sweep' && spent < SWEEP.wind;
    if (this.fan.visible) { this.fan.material = this.laneMats[spent > SWEEP.wind - 0.42 ? 1 : 0]; this.fan.position.set(boss.x, boss.plane + 0.11, boss.z); this.fan.rotation.y = boss.yaw; this.fan.scale.setScalar(SWEEP.reach * boss.size); }
    this.wind.visible = shown && !!boss.pulling;
    if (this.wind.visible) {
      const p = this.wind.geometry.attributes.position, c = boss.place({ x: 0, y: 1.9, z: 0.4 });
      for (let i = 0; i < 120; i++) { const a = i * 2.4, k = 1 - ((time * (1.1 + (i % 5) * 0.16) + i * 0.137) % 1), r = 1 + k * k * 26, h = ((i * 7) % 13) / 13 * 7 * k, x = Math.sin(a + k * 0.7) * r, z = Math.cos(a + k * 0.7) * r, e = 0.93; p.setXYZ(i * 2, c.x + x, mix(c.y, 0.4 + h, k), c.z + z); p.setXYZ(i * 2 + 1, c.x + x * e, mix(c.y, 0.4 + h, k * e), c.z + z * e); }
      p.needsUpdate = true;
    }
    if (!shown) { this.fresh = true; return; }
    const { him } = this, { state, clock, size, low, sent } = boss, scale = size;
    him.root.position.set(boss.x, boss.y + boss.up + boss.lift * size + (low < 0.3 ? Math.sin(time * 1.6) * 0.14 : 0), boss.z); him.root.rotation.set(0, boss.yaw, 0); him.root.scale.setScalar(scale);
    const n = Math.floor(time / 1.9), tic = ['listen', 'prowl'].includes(state) ? [0, 0.05, 0, -0.07, 0.03, 0, 0.08, -0.03][n % 8] : 0, shake = ['scream', 'hungrier', 'starving', 'lunge', 'dying'].includes(state) ? Math.sin(time * 47) * 0.035 : 0;
    him.trunk.rotation.set(boss.lean, state === 'sweep' ? boss.arc * 0.28 : Math.sin(time * 0.9) * 0.05, this.roll = mix(this.roll ?? 0, tic + shake + (state === 'crawl' && boss.lane === 3 ? Math.sin(time * 26) * 0.16 : 0), 1 - Math.exp(-dt * 14)));
    him.tears(clamp(boss.torn + 0.03 * Math.sin(time * 2.1), 0, 1), time, boss.torn);
    this.nods(boss, dt, time);
    const s = him.skin; s.beat.value = Math.max(0, Math.sin(time * (boss.enraged ? 7 : 4.2))) ** 3; s.flash.value = boss.flash > 0 ? 0.09 : 0;
    // His own light: from above and in front. It dies with him, and it goes out nearly all the way when he listens.
    const front = this.w.set(Math.sin(boss.yaw), 0, Math.cos(boss.yaw)); s.key.value.set(boss.x + front.x * (3.6 + low * 3) * size, him.root.position.y + mix(8.6, 5.4, low) * size, boss.z + front.z * (3.6 + low * 3) * size);
    s.far.value = 7.4 * size; const lamp = state === 'intro' ? (clock < 1.8 ? 0.32 : clock < 4.7 ? 0.1 + 0.25 * clamp((clock - 3) / 1.7, 0, 1) : 1) : state === 'listen' ? 0.42 : state === 'dying' ? 1 - 0.5 * clamp((clock - 2) / 2, 0, 1) : 0.92; s.lamp.value = this.lampNow = mix(this.lampNow ?? lamp, lamp, 1 - Math.exp(-dt * 6));
    // Where his hands are. In his own space, seen from his shoulders.
    him.root.updateMatrixWorld(true); this.inv.copy(him.trunk.matrixWorld).invert(); const to = (x, y, z) => this.v.set(x, y, z).applyMatrix4(this.inv);
    const strikes = boss.strikes, quick = { slap: 22, sweep: 20, crawl: 24, lunge: 24 }[state] ?? 7;
    for (const i of [0, 1]) {
      const side = i ? -1 : 1, sway = Math.sin(time * 1.1 + i * 2.2); let grip = 0.35, reachTo, rate = quick, planted = false;
      const idle = () => to(...Object.values(boss.place({ x: 0, y: 0, z: 0 }))).set(side * (4.1 + sway * 0.3), mix(-1.9, 1, low) + Math.cos(time * 0.8 + i) * 0.4, 2.4 + sway * 0.4); // hanging, a little too far out
      if (state === 'slap') {
        const mine = strikes.find((o) => (Math.round(o.x * 7 + o.z * 5) & 1) === i && o.t < o.time + 0.22) ?? strikes.find((o) => o.t < o.time + 0.22 && this.taken !== o);
        if (mine) { this.taken = mine; const k = mine.t / mine.time, y = mine.y + (k < 0.8 ? mix(4, 8.5, ease(clamp(k / 0.8, 0, 1))) : mix(8.5, 0.5, clamp((k - 0.8) / 0.2, 0, 1) ** 2)); reachTo = to(mine.x, y, mine.z); grip = k < 0.85 ? 0.1 : 0.5; } else reachTo = idle();
      } else if (state === 'sweep' && (boss.side > 0 ? 0 : 1) === i) { const a = boss.yaw + boss.arc, d = REACH * 1.55 * size, wound = !boss.sweeping && spent < SWEEP.wind; reachTo = to(boss.x + Math.sin(a) * d, boss.plane + 0.55 + (wound ? 1.6 * (1 - spent / SWEEP.wind) : 0), boss.z + Math.cos(a) * d); grip = 0.15; }
      else if (low > 0.55 || state === 'crawl' || state === 'lunge') { const foot = this.crawls(boss, i, dt); reachTo = to(foot.at.x, foot.at.y, foot.at.z); grip = foot.k < 1 ? 0.75 : 0.12; planted = true; rate = 60; }
      else if (state === 'swallow' || state === 'lost') { reachTo = this.v.set(side * (state === 'lost' ? 3.4 : 4.6), state === 'lost' ? -2.4 : 3.6 + sway * 0.3, state === 'lost' ? 0.8 : 3.2); grip = state === 'lost' ? 0.2 : 0.05; }
      else if (['scream', 'hungrier', 'starving'].includes(state) || (state === 'intro' && clock > 5)) { reachTo = this.v.set(side * 4.8, 1.6 + sway * 0.3, -1.4); grip = 0.9; }
      else if (state === 'listen') { reachTo = this.v.set(side * (1.6 + sway * 0.5), -1.4 + sway * 0.6, 4.6); grip = 0.2 + 0.3 * Math.max(0, Math.sin(time * 5 + i)); }
      else if (state === 'hang') { reachTo = boss.up > 2 ? this.v.set(side * 1.6, 7.5, 0.4) : this.v.set(side * 4, -2.6, 2.5); grip = 0.8; rate = 14; }
      else if (state === 'dazed') { reachTo = this.v.set(side * 0.5, 3.6, 1.7); grip = 0.9; }
      else if (state === 'dying') { reachTo = clock < 1.2 ? this.v.set(side * 4.6, 2, 1) : this.v.set(side * mix(1.3, 0.25, clamp((clock - 1.2) / 1.6, 0, 1)), mix(4.4, 2.4, clamp((clock - 1.8) / 1.4, 0, 1)), 1.1); grip = 1; rate = 8; }
      else if (state === 'intro') { reachTo = clock < 3 ? this.v.set(side * (0.9 + 0.3 * Math.sin(time * 9 + i)), 3.4, 3.2) : idle(); grip = 0.9; rate = 5; }
      else reachTo = idle();
      if (!planted && this.feet) this.feet[i].on = false;
      this.hands[i].lerp(reachTo, this.fresh ? 1 : 1 - Math.exp(-dt * rate)); this.grips[i] = mix(this.grips[i], grip, 1 - Math.exp(-dt * 12));
      const h = this.hands[i], arm = him.arms[i], far = Math.hypot(h.x - SHOULDER[0] * side, h.y - SHOULDER[1], h.z - SHOULDER[2]), long = clamp(far / (REACH * 0.97), 1, 2.6); // and when that isn't enough, they get longer
      him.hand(i, SHOULDER[0] * side + (h.x - SHOULDER[0] * side) / long, SHOULDER[1] + (h.y - SHOULDER[1]) / long, SHOULDER[2] + (h.z - SHOULDER[2]) / long, this.grips[i]); arm.stretch(long);
    }
    // Everything below trails behind.
    const k = 1 - Math.exp(-dt * 5), vx = this.fresh || !dt ? 0 : clamp((boss.x - this.last.x) / dt, -30, 30), vz = this.fresh || !dt ? 0 : clamp((boss.z - this.last.z) / dt, -30, 30); this.last.set(boss.x, 0, boss.z); this.drag.x = mix(this.drag.x, vx, k); this.drag.z = mix(this.drag.z, vz, k);
    const a = Math.sin(boss.yaw), c = Math.cos(boss.yaw), spill = state === 'swallow' ? clamp(clock - 0.7, 0, 1) * (boss.pulling ? 1 : 0.2) : 0; this.spill = mix(this.spill ?? 0, spill, 1 - Math.exp(-dt * 4));
    him.entrails(time, { hang: mix(4.5, 1.5, low) + (boss.up > 2 ? 2.5 : 0) + (state === 'roots' ? 0.4 : 0), dragX: (this.drag.x * c - this.drag.z * a) * 0.14 / size, dragZ: (this.drag.x * a + this.drag.z * c) * 0.14 / size + low * 1.4, spill: this.spill, lively: state === 'roots' || state === 'dying' ? 2 : 1 });
    this.fresh = false;
  }
}
