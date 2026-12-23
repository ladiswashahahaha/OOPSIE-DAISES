// What The Oopsie looks like: your own body, long after. Black petals, cracked open, one red eye,
// the scarf in rags, a ring of petals on its back and a blade made out of one of them.
import * as THREE from 'three';
import { Sculpt, SECTION, skin, bend } from './sculpt.js';
import { PlayerFigure, ROTTEN } from './playermodel.js';
import { TALL, DIVE, THORNS } from './oopsie.js';

const SIZE = TALL / 1.8, RED = '#ff1f3a', BLACK = '#1f1a24', GHOSTS = 7;
// How it holds itself. Every entry is [x, y, z] for that joint; for the left arm outwards is +z, for the right -z.
const POSES = {
  heap: { armR: [0.5, 0, -0.25], foreR: [-0.7, 0, 0], armL: [0.35, 0, 0.3], foreL: [-0.9, 0, 0], body: [0.55, 0, 0.1], head: [0.7, 0, 0.35], blade: -0.4 },
  stand: { armR: [0.12, 0, -0.18], foreR: [-0.12, 0, 0], armL: [0.05, 0, 0.14], foreL: [-0.2, 0, 0], body: [0.16, 0, 0], head: [0.05, 0, 0.3], blade: -0.5 },
  hover: { armR: [0.35, 0, -0.55], foreR: [-0.45, 0, 0], armL: [0.3, 0, 0.6], foreL: [-0.5, 0, 0], body: [0.05, 0, 0], head: [0, 0, 0.12], blade: -1.2 },
  windup: { armR: [-2.5, 0, -0.75], foreR: [-1.1, 0, 0], armL: [-1.1, 0, 0.35], foreL: [-0.3, 0, 0], body: [-0.12, -0.7, 0], head: [0.1, 0.5, 0], blade: -0.7 },
  slash: { armR: [-0.95, 0, 0.75], foreR: [-0.1, 0, 0], armL: [0.7, 0, 0.6], foreL: [-0.3, 0, 0], body: [0.45, 0.8, 0], head: [-0.3, -0.5, 0], blade: -1.35 },
  raise: { armR: [-2.85, 0, -0.12], foreR: [-0.45, 0, 0], armL: [-2.85, 0, 0.12], foreL: [-0.45, 0, 0], body: [-0.2, 0, 0], head: [0.35, 0, 0.15], blade: -1.1 },
  strike: { armR: [-0.9, 0, 0.2], foreR: [-0.1, 0, 0], armL: [-0.9, 0, -0.2], foreL: [-0.1, 0, 0], body: [0.6, 0, 0], head: [-0.2, 0, 0], blade: -1 },
  plunge: { armR: [-1.1, 0, 0.3], foreR: [-0.5, 0, 0], armL: [-1.1, 0, -0.3], foreL: [-0.5, 0, 0], body: [0.75, 0, 0], head: [0.2, 0, 0], blade: 0 },
  cast: { armR: [0.5, 0, -0.5], foreR: [-0.3, 0, 0], armL: [-1.6, 0, 0.1], foreL: [-0.05, 0, 0], body: [0, -0.3, 0], head: [0, 0.25, 0.1], blade: -1.2 },
  open: { armR: [0, 0, -1.5], foreR: [-0.15, 0, 0], armL: [0, 0, 1.5], foreL: [-0.15, 0, 0], body: [-0.25, 0, 0], head: [-0.45, 0, 0], blade: -1.5 },
  gun: { armR: [-1.45, 0, 0.1], foreR: [-0.1, 0, 0], armL: [-1.2, 0, -0.35], foreL: [-0.35, 0, 0], body: [0.1, 0, 0], head: [0, 0, 0.2], blade: -0.2 },
  guard: { armR: [-1.15, 0, 0.6], foreR: [-1.35, 0, 0], armL: [-1.15, 0, -0.6], foreL: [-1.35, 0, 0], body: [0.15, 0, 0], head: [0.1, 0, 0], blade: -1.57 },
  reel: { armR: [0.9, 0, -1.1], foreR: [-0.2, 0, 0], armL: [0.7, 0, 1.2], foreL: [-0.2, 0, 0], body: [-0.7, 0.3, 0], head: [-0.6, 0, 0.3], blade: -1.8 },
};
/** Which pose goes with what it is doing. */
function poseOf(b) {
  const t = b.clock;
  if (b.state === 'mercy') return { stand: 'stand', walk: 'stand', raise: 'raise', strike: 'strike' }[b.pose] ?? 'stand';
  if (b.state === 'intro') return t < 1.2 ? 'heap' : t < 5.6 ? 'stand' : 'open';
  if (b.state === 'cuts') return b.did >= 2 ? 'slash' : 'windup';
  if (b.state === 'dive') return b.did >= 2 || t > DIVE.wind - 0.03 ? 'plunge' : 'raise';
  if (b.state === 'dying') return t < 1 ? 'reel' : 'heap';
  return { snap: 'open', flower: 'cast', thorns: 'cast', spiral: 'open', mimic: 'gun', guard: 'guard', reel: 'reel', gone: 'heap' }[b.state] ?? 'hover';
}

const parts = {};
/** The petals of its ring, and the blade. */
function mould(name) {
  if (parts[name]) return parts[name];
  const s = new Sculpt(44);
  s.joint('it', null, [0, 0, 0]);
  if (name === 'petal') {
    s.slab([[-0.05, 0], [0.05, 0], [0.15, 0.4], [0.11, 0.78], [0, 0.98], [-0.11, 0.78], [-0.15, 0.4]], 0.05, { cell: 'bone', tint: BLACK, peak: 0.03, shade: [0.5, 1] });
    s.limb([0, 0.08, 0.035], [0, 0.9, 0.035], [[0, 0.035, 0.02], [0.5, 0.05, 0.02], [1, 0.005, 0.01]], { cell: 'plain', tint: RED, glow: 1.3 });
  } else { // points along +y from the hand
    s.limb([0, -0.16, 0], [0, 0.12, 0], [[0, 0.05, 0.05], [1, 0.05, 0.05]], { cell: 'cloth', tint: ROTTEN.under, section: SECTION.round });
    for (const side of [1, -1]) s.slab([[0, 0], [0.05 * side, -0.02], [0.24 * side, 0.12], [0.06 * side, 0.1]], 0.05, { cell: 'bone', tint: BLACK, at: [0, 0.12, 0] });
    s.loft([[0.12, 0.13, 0.045], [0.45, 0.2, 0.05], [1.1, 0.15, 0.04, 0.03], [1.62, 0.01, 0.01, 0.1]], { cell: 'bone', tint: BLACK, section: SECTION.edge, shade: [0.6, 1] });
    s.loft([[0.16, 0.025, 0.06], [0.6, 0.045, 0.062], [1.3, 0.01, 0.045, 0.045]], { cell: 'plain', tint: RED, glow: 1.6, section: SECTION.edge });
  }
  return (parts[name] = s.finish());
}
const paint = () => skin({ lava: true, crack: RED, rim: '#ff6a86', burnt: 0, whole: 0.72 });

export class OopsieView {
  constructor(scene) {
    this.scene = scene; this.built = false; this.pose = null;
  }
  /** Only made when it first turns up: most runs never see it. */
  build() {
    this.built = true;
    this.figure = new PlayerFigure(null, ROTTEN, paint());
    const { root, joints: j, material } = this.figure;
    root.scale.setScalar(SIZE);
    this.blade = mould('blade')(material).root;
    this.blade.position.set(0, -0.3, 0.02);
    j.foreR.add(this.blade);
    this.ring = new THREE.Group(); this.ring.position.set(0, 0.32, -0.27); j.body.add(this.ring);
    this.petals = Array.from({ length: 8 }, () => { const p = mould('petal')(material).root; this.ring.add(p); return p; });
    this.scene.add(root);
    // Ghosts of where it just was: flat red copies of the whole body.
    this.ghosts = Array.from({ length: GHOSTS }, () => {
      const m = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending });
      const ghost = new PlayerFigure(null, ROTTEN, m); ghost.root.scale.setScalar(SIZE); ghost.root.visible = false;
      this.scene.add(ghost.root);
      return ghost;
    });
    // Its eye throws a flare just before the blade comes: this is what you parry.
    this.flare = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, colour: { value: new THREE.Color(RED) } },
      vertexShader: 'varying vec2 at; void main(){ at = uv * 2. - 1.; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * vec2(length(modelMatrix[0].xyz)); gl_Position = projectionMatrix * c; }',
      fragmentShader: 'uniform float k; uniform vec3 colour; varying vec2 at; void main(){ vec2 a = abs(at); float star = .02 / (a.x * a.y * 9. + .02) * (1. - smoothstep(.1, 1., length(at))); gl_FragColor = vec4(mix(colour, vec3(1.), max(0., star - .55)), star * k); }',
    }));
    this.flare.frustumCulled = false; this.flare.visible = false; this.scene.add(this.flare);
    this.now = structuredClone(POSES.heap);
  }
  update(boss, dt, time) {
    if (!boss) { if (this.built) { this.figure.root.visible = this.flare.visible = false; for (const g of this.ghosts) g.root.visible = false; } this.pose = null; return; }
    if (!this.built) this.build();
    const { figure, now } = this, { root, joints: j, material } = figure, name = poseOf(boss), to = POSES[name];
    const quick = ['slash', 'strike', 'plunge', 'guard', 'reel'].includes(name) ? 34 : name === 'windup' ? 16 : boss.state === 'intro' || boss.state === 'mercy' || boss.state === 'dying' ? 3.5 : 10, k = this.pose ? 1 - Math.exp(-quick * dt) : 1;
    this.pose = name;
    for (const joint of Object.keys(to)) {
      if (joint === 'blade') now.blade += (to.blade - now.blade) * k;
      else to[joint].forEach((v, i) => { now[joint][i] += (v - now[joint][i]) * k; });
    }
    const walks = boss.state === 'mercy' && boss.pose === 'walk', still = boss.state === 'mercy' || (boss.state === 'intro' && boss.clock < 4.6) || boss.state === 'dying' || boss.state === 'gone';
    const down = boss.state === 'intro' ? 0.55 * (1 - (boss.up ?? 0)) : boss.state === 'dying' ? 0.55 * Math.min(1, Math.max(0, boss.clock - 0.7) / 1.4) : boss.state === 'gone' ? 0.55 : 0;
    const body = { x: boss.x, y: boss.y, z: boss.z, vx: walks ? Math.sin(boss.yaw) * 2.6 : boss.vx * 0.5, vy: boss.vy, vz: walks ? Math.cos(boss.yaw) * 2.6 : boss.vz * 0.5, grounded: still, sliding: false, height: 1.8 };
    figure.update(body, { yaw: boss.yaw + Math.PI, down }, walks ? dt * 0.62 : dt, time);
    // Limbs that jump out of place now and then: worse while it is glitching.
    const bad = Math.min(1, 0.05 + boss.glitch), tick = Math.floor(time * 18), jerk = (n) => { const v = Math.sin(tick * 12.9898 + n * 78.233) * 43758.5453, r = v - Math.floor(v); return r > 1 - bad * 0.5 ? (r - 1 + bad * 0.25) * 3.2 : 0; };
    if (walks) { j.hips.rotation.z += Math.sin(figure.stride) * 0.09; now.armL[0] += Math.sin(figure.stride) * 0.02; } // a limp
    let n = 0;
    for (const joint of ['armR', 'foreR', 'armL', 'foreL']) { const [x, y, z] = now[joint]; j[joint].rotation.set(x + jerk(n++), y, z + jerk(n++) * 0.5); }
    j.body.rotation.x += now.body[0]; j.body.rotation.y += now.body[1] - 0.18; j.body.rotation.z += now.body[2];
    bend(j.head, now.head[0] + jerk(n++), now.head[1] + jerk(n++), now.head[2] + jerk(n++));
    this.blade.rotation.x = Math.PI + now.blade; // straight down the arm when 0
    root.position.x += jerk(20) * 0.12; root.position.z += jerk(21) * 0.12;
    material.userData.flash.value = boss.flash > 0 ? 0.35 : 0;
    material.userData.pulse.value = boss.state === 'gone' ? 0.1 : (boss.enraged ? 1.5 : 1) + Math.sin(time * (boss.enraged ? 14 : 4)) * 0.2;

    // The ring of petals: folded at rest, wide open for the thorns, round its front as a shield.
    const open = boss.state === 'thorns' ? Math.min(1, boss.clock / THORNS.wind) : 0, shield = boss.state === 'guard' ? 1 : 0, wilt = down / 0.55;
    this.open = (this.open ?? 0) + (open - (this.open ?? 0)) * (1 - Math.exp(-12 * dt)); this.shield = (this.shield ?? 0) + (shield - (this.shield ?? 0)) * (1 - Math.exp(-16 * dt));
    this.ring.position.z = -0.27 + this.shield * 0.95;
    this.turning = boss.state === 'thorns' ? 0 : (this.turning ?? 0) + dt * (boss.enraged ? 1.6 : 0.5); this.ring.rotation.z = this.turning;
    this.petals.forEach((p, i) => {
      const a = (i / 8) * Math.PI * 2 + (boss.state === 'thorns' ? 0.2 : 0), r = 0.2 + this.open * 0.95 + this.shield * 0.12;
      p.visible = i >= boss.loose;
      p.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
      p.rotation.set(-0.25 - wilt * 0.9 + this.shield * 0.35, 0, a - Math.PI / 2);
      p.scale.setScalar(boss.enraged ? 1.18 : 1);
    });
    this.root = root; root.visible = true;

    this.ghosts.forEach((ghost, i) => {
      const t = boss.trail[boss.trail.length - 1 - i], g = ghost.root;
      g.visible = !!t;
      if (!t) return;
      for (const [key, joint] of Object.entries(ghost.joints)) { joint.quaternion.copy(j[key].quaternion); joint.position.copy(j[key].position); }
      g.position.set(t.x, t.y, t.z); g.rotation.set(0, t.yaw, 0);
      ghost.material.opacity = 0.2 * Math.max(0, 1 - t.age / 0.45);
    });
    const glint = boss.state === 'cuts' && boss.did === 1 ? 1 - Math.abs(boss.clock - 0.4) / 0.4 : boss.state === 'mercy' && boss.pose === 'raise' ? 0.5 : boss.live ? 1 : 0;
    this.flare.visible = glint > 0;
    if (this.flare.visible) { j.head.getWorldPosition(this.flare.position); this.flare.scale.setScalar(boss.live ? 5 : 2.6); this.flare.material.uniforms.k.value = glint; this.flare.material.uniforms.colour.value.set(boss.live ? '#ffd23f' : RED); }
  }
}
