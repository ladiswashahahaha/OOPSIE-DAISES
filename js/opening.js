// The scene at the start of a run: one pot for each player, the gardener from Tel Aviv pulls up on his
// scooter and waters them, and you and your friends grow out. cutscene.js plays it, in a room of its own.
// Everything here follows from the time alone, so a slow computer sees the same scene, just choppier.
import * as THREE from 'three';
import { tiled, scenery, outside } from './garage.js';
import { GardenerFigure, buildScooter, buildPot, POT, SPOUT } from './gardenermodel.js';
import { Gardener } from './gardener.js';
import { teamFigure } from './crew.js';
import { COLOURS, TOGETHER } from './coop.js';
import { createPlayer } from './player.js';

const GAP = 1.1, ROW = 1, LANE = 0.3;      // metres between the pots, how far in front they stand, and where he walks behind them
const RIDE = 1.5, GROW = 1.5, AFTER = 0.16; // seconds: pulling up, growing, and between one friend and the next
const DROPS = 40, DIRT = 20, FALL = 0.36;  // water drops, crumbs per pot, seconds a drop is in the air
const clamp = (k) => Math.max(0, Math.min(1, k)), smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a + (b - a) * k;
const back = (k) => { k = clamp(k) - 1; return 1 + 2.9 * k ** 3 + 1.9 * k ** 2; }; // grows a little too far, then settles

/** What happens when, for this many pots. All times in seconds from the start. */
export function plan(count) {
  const pots = Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * GAP), park = pots[0] - 1.2;
  let t = RIDE;
  const stops = pots.map((x, i) => { const from = t + (i ? 0.34 : 0.55), to = from + (count > 1 ? 0.75 : 1.05); t = to; return { x, from, to }; });
  const grow = pots.map((_, i) => t + 0.45 + i * AFTER);
  return { pots, park, stops, grow, away: t, side: pots.at(-1) + 1.1, length: grow.at(-1) + GROW + 1.75 };
}

export class Opening {
  /** play: makes a sound by name. fade(on): the screen goes dark or comes back. */
  constructor(tiles, sheet, play, fade) {
    Object.assign(this, { sheet, play, fade });
    const scene = this.scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#ffdcae', 3), rim = new THREE.PointLight('#ff4fc0', 16, 9), leaves = new THREE.PointLight('#8dff5a', 14, 9);
    scene.background = new THREE.Color('#120a18');
    sun.position.set(-3, 4, 5); rim.position.set(-2, 2.9, -1.2); leaves.position.set(2.6, 1, -1.2);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 3.5), new THREE.MeshBasicMaterial({ map: outside(), color: '#d8c8d8' }));
    sky.position.set(0, 2.65, -4.02);
    const room = scenery(); room.joints.table.visible = false;
    scene.add(new THREE.HemisphereLight('#c9b8ff', '#ff9a60', 1.7), sun, rim, leaves, sky, room.root);
    scene.add(tiled(tiles, 'plates', 22, 0.2, 14, 0, -0.1, 2), tiled(tiles, 'panel', 13, 1.1, 0.3, 0, 0.45, -4), tiled(tiles, 'brick', 6, 5, 0.3, -7.6, 2.4, -4), tiled(tiles, 'brick', 6, 5, 0.3, 7.6, 2.4, -4));
    this.gardener = new GardenerFigure(); this.scooter = buildScooter();
    scene.add(this.gardener.root, this.scooter.root);
    this.pots = COLOURS.slice(0, TOGETHER).map((c) => { const p = buildPot(c); scene.add(p.root); return p; });
    const bits = (n, colour) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: colour }), n); m.frustumCulled = false; scene.add(m); return m; };
    this.water = bits(DROPS, '#8fe0ff'); this.dirt = bits(DIRT * TOGETHER, '#ffffff');
    for (let i = 0; i < this.dirt.count; i++) this.dirt.setColorAt(i, new THREE.Color(['#3a2418', '#5a3a26', '#5fae2e', '#ece6d8'][i % 4]));
    this.selves = new Map(); // characters by number, made when first needed
    this.matrix = new THREE.Matrix4(); this.spout = new THREE.Vector3(); this.arm = new THREE.Quaternion(); this.angle = new THREE.Euler();
    this.voice = new Gardener(() => play('mutter'));
  }
  self(id) {
    let s = this.selves.get(id);
    if (!s) { const figure = teamFigure(this.sheet, id); this.scene.add(figure.root); this.selves.set(id, s = { figure, body: createPlayer({ x: 0, y: POT.soil, z: ROW }) }); }
    return s;
  }
  /** A script for cutscene.js. ids: the numbers of everyone who plays, in order. you: yours. style(id): what they have on, from cosmetics.js. */
  script(ids, you, done, style) {
    const p = this.plan = plan(ids.length), mine = p.pots[Math.max(0, ids.indexOf(you))];
    this.ids = ids; this.dark = false; this.voice.hush();
    for (const s of this.selves.values()) s.figure.root.visible = false;
    ids.forEach((id, i) => { // the band has the colour of the player's own scarf
      const pot = this.pots[id]; pot.root.position.set(p.pots[i], 0, ROW);
      const { figure, body } = this.self(id); figure.dress(style?.(id), COLOURS[id]); body.x = p.pots[i]; body.grounded = true; figure.root.visible = false;
    });
    this.pots.forEach((pot, id) => { pot.root.visible = ids.includes(id); });
    this.cues = [[0.15, () => this.play('servo')], [RIDE - 0.45, () => this.play('slide')], [RIDE - 0.1, () => this.voice.say('arrive')],
      ...p.stops.map((s) => [s.from, () => this.play('pour')]), ...p.grow.map((t) => [t, () => this.play('sprout')]),
      [p.grow.at(-1) + GROW * 0.7, () => this.voice.say('grown')]];
    this.pose(0, 0);
    // The camera meets him at his parking spot, follows him along the pots and ends on you.
    const tall = ids.some((id) => (style?.(id)?.hat ?? 'none') !== 'none') ? 0.16 : 0; // room for hats
    const wide = 5.6 + tall * 3 + Math.max(0, ids.length - 3) * 0.5, first = p.pots[0] - 0.55, vec = (x, y, z) => ({ x, y, z });
    return {
      room: this.scene, figure: false,
      shots: [{ until: p.length, fov: 42, view: (t) => {
        const along = smooth((t - RIDE) / (p.away - RIDE + 0.5)), up = smooth((t - p.away) / 1.1), near = smooth((t - p.grow.at(-1) - GROW * 0.8) / 1.6), x = mix(first, 0.12 * ids.length, along);
        return { at: vec(x * 0.8 + mine * 0.3 * near, mix(1.05, 1.3, up), mix(mix(4.1, wide * 0.85, along), wide, up) - near * 0.35), look: vec(x + mine * 0.35 * near, mix(0.62, 1.22 + tall, up), 0.7) };
      } }],
      step: (dt, t) => this.step(dt, t),
      done: () => { this.fade(false); this.voice.hush(); done?.(); },
    };
  }
  get line() { return this.voice.text; }
  step(dt, t) {
    while (this.cues.length && t >= this.cues[0][0]) this.cues.shift()[1]();
    this.voice.step(dt);
    this.now = t;
    if (!this.dark && t > this.plan.length - 0.42) { this.dark = true; this.fade(true); }
  }
  /** Puts everything where it is now. Once per picture. */
  update(dt) { this.pose(this.now ?? 0, dt); }
  /** Where he is: { x, z, turn, go, pour }. */
  whereabouts(t) {
    const { stops, park, away, side } = this.plan;
    if (t < RIDE) { const k = 1 - (1 - t / RIDE) ** 2.4; return { x: mix(-6.2, park, k), z: LANE, turn: Math.PI / 2, go: 0, pour: 0, ride: 1 }; }
    let x = park, left = RIDE;
    for (const s of stops) {
      if (t < s.from) { const k = (t - left) / (s.from - left); return { x: mix(x, s.x, smooth(k)), z: LANE, turn: Math.PI / 2 * (1 - smooth(k * 3 - 2)), go: Math.sin(clamp(k) * Math.PI) ** 0.5, pour: 0, ride: 1 - smooth((t - RIDE) / 0.16) }; }
      if (t < s.to) { const a = (t - s.from) / 0.16, b = (s.to - t) / 0.16; return { x: s.x, z: LANE, turn: 0, go: 0, pour: smooth(Math.min(a, b)), ride: 0 }; }
      x = s.x; left = s.to;
    }
    const k = (t - away) / 0.85, turned = smooth(k * 3 - 2);
    return { x: mix(x, side, smooth(k)), z: mix(LANE, ROW - 0.15, smooth(k * 1.4 - 0.4)), turn: mix(1.3, -0.45, turned) * smooth(k * 4), go: k < 1 ? Math.sin(clamp(k) * Math.PI) ** 0.5 : 0, pour: 0, ride: 0 };
  }
  pose(t, dt) {
    const { plan: p, gardener: g, scooter, matrix } = this, at = this.whereabouts(t), born = p.grow.at(-1) + GROW * 0.6;
    // Him and his scooter.
    g.root.position.set(at.x, 0.13 * at.ride, at.z); g.root.rotation.y = at.turn;
    const cheer = smooth((t - born) / 0.3), hop = cheer * Math.max(0, Math.sin((t - born) * 9)) * smooth((born + 1.1 - t) / 0.3);
    g.pose(t, { walk: at.x * 3.4 + at.z * 3, go: at.go, pour: at.pour, ride: at.ride, talk: +this.voice.talking, wave: cheer, hop });
    const riding = t < RIDE, skid = smooth((t - RIDE + 0.45) / 0.4);
    scooter.root.position.set(riding ? at.x : p.park, 0, LANE - 0.02); scooter.root.rotation.set(0, Math.PI / 2 + skid * 0.35, riding ? skid * 0.12 : 0.12);
    if (riding) g.root.rotation.y += skid * 0.35;
    for (const w of ['front', 'rear']) scooter.joints[w].rotation.x = (riding ? at.x : p.park) / 0.085;
    // Water, from the spout to the soil.
    g.root.updateWorldMatrix(true, true);
    g.joints.can.localToWorld(this.spout.copy(SPOUT));
    const stop = p.stops.find((s) => t >= s.from && t < s.to + FALL), { x: sx, y: sy, z: sz } = this.spout;
    for (let i = 0; i < DROPS; i++) {
      const age = ((t * 2.7 + i * 0.618) % 1) * FALL, left = t - age, on = stop && left > stop.from + 0.12 && left < stop.to - 0.1, k = age / FALL, side = Math.sin(i * 12.9) * 0.1;
      const size = on ? 0.024 : 0;
      this.water.setMatrixAt(i, matrix.makeScale(size, size * 1.7, size).setPosition(mix(sx, (stop?.x ?? 0) + side, k), mix(sy, POT.soil, k) + 0.32 * k * (1 - k), mix(sz, ROW + Math.cos(i * 7.7) * 0.1, k)));
    }
    this.water.instanceMatrix.needsUpdate = true;
    // The pots, and who comes out of them.
    this.ids.forEach((id, i) => {
      const { root, joints } = this.pots[id], { figure, body } = this.self(id), start = p.grow[i], age = t - start, k = age / GROW, j = figure.joints;
      const wet = smooth((t - p.stops[i].from - 0.3) / 0.6), rumble = smooth((age + 0.5) / 0.4) * (1 - smooth(age / 0.5));
      root.rotation.set(Math.cos(t * 47) * 0.02 * rumble, 0, Math.sin(t * 41) * 0.045 * rumble);
      joints.sprout.visible = k < 0.06; joints.sprout.scale.setScalar(mix(0.7, 1.35, wet)); joints.sprout.rotation.set(0, 0, Math.sin(t * 2.2 + i) * 0.1 + Math.sin(t * 23) * 0.12 * wet * (1 - wet) * 4);
      figure.root.visible = age > 0;
      if (age > 0) {
        const bow = Math.sin(clamp((age - GROW * 0.75) / 0.5) * Math.PI), out = smooth(k * 1.15 - 0.2), arms = smooth((k - 0.62) / 0.3);
        body.y = POT.soil + bow * 0.1;
        figure.update(body, { yaw: Math.PI + (1 - out) * Math.PI * 2, pitch: 0.12 * arms, armed: 0 }, dt, t + i);
        figure.root.scale.setScalar(mix(0.1, 1, back(k)));
        j.head.scale.setScalar(mix(2.6, 1, out)); // first a flower, then somebody
        j.hat.scale.setScalar(Math.max(0.001, out)); // hats don't grow on daisies
        for (const [n, side] of [['L', 1], ['R', -1]]) {
          j['arm' + n].quaternion.slerp(this.arm.setFromEuler(this.angle.set(-0.25, 0, (2.45 + Math.sin(t * 9 + i) * 0.12) * side)), arms);
          j['fore' + n].quaternion.slerp(this.arm.setFromEuler(this.angle.set(-0.3, 0, 0.25 * side)), arms);
        }
      }
      for (let n = 0; n < DIRT; n++) {
        const a = n * 2.4 + i, fast = 1 + ((n * 0.37) % 1) * 1.4, y = POT.soil + 0.1 + (2 + fast) * age - 5.5 * age * age, size = age > 0 && y > 0 ? 0.03 + (n % 3) * 0.014 : 0;
        this.dirt.setMatrixAt(i * DIRT + n, matrix.makeScale(size, size, size).setPosition(p.pots[i] + Math.sin(a) * (0.15 + fast * age), y, ROW + Math.cos(a) * (0.15 + fast * age)));
      }
    });
    for (let i = this.ids.length * DIRT; i < this.dirt.count; i++) this.dirt.setMatrixAt(i, matrix.makeScale(0, 0, 0));
    this.dirt.instanceMatrix.needsUpdate = true;
  }
}
