// The Garden's 3D side: a greenhouse garage with your character on a turntable and two robot arms.
// garden.js holds the menu around it.
import * as THREE from 'three';
import { PlayerFigure } from './playermodel.js';
import { createPlayer } from './player.js';
import { Sculpt, SECTION, skin, reach } from './sculpt.js';
import { Outfit, SPOTS, FLOATS } from './parts.js';
import { GadgetView } from './gadgetview.js';
import { floatSpot } from './gadgets.js';
import { MODS, GROWTHS, without } from './upgrades.js';
import { news } from './news.js';
import { teamFigure } from './crew.js';
import { START, weapon } from './guns.js';
import { COLOURS } from './coop.js';

const TABLE = 0.24;                 // height of the turntable
const ARM = [0.95, 0.85];           // the robot arms' two halves
const LEAF = '#5fae2e', DEEP = '#2f6b24', STEEL = '#8f8ba6', GOLD = '#f0b020';
export const INSTALL = { reach: 0.32, fit: 0.78, done: 1.35 }; // seconds: arms arrive, the part appears, all over
// How far to turn the character to show something, and how close to go.
const VIEW = {
  head: [0.35, 0.55], shoulders: [-0.55, 0.6], torso: [0.3, 0.62], back: [Math.PI - 0.5, 0.8], arms: [0.6, 0.62], legs: [-0.45, 0.7], feet: [0.75, 0.55], compost: [0, 1],
  gun: [-1.15, 0.62], float: [0.2, 0.95], worn: [0.2, 0.7],
};
for (const { id, on } of GROWTHS) VIEW[id] = VIEW[on];
const WORN_TURN = { cactus: -0.4, nectar: 1.2, stomp: -1.2, mower: 0.5, dynamo: 0, spring: -1.1, grease: Math.PI, fireflies: -2.3, clover: 0.3, garland: 0, penny: 0.4, corpse: 0.5, skates: -0.9, pinwheel: Math.PI - 0.4 };
const ELBOW = new THREE.Vector3(0, 1, -0.6); // which way the robot arms bend
const CLOSE = 0.5;        // gadgets float closer to you in here, so they fit in the window
const BESIDE = [[-0.64, 0, -1.02], [0.64, 0, -1.02], [0, 0.85, -1.75]]; // where friends stand: either side of you, and on a crate behind you
const ROOM = 1.3;         // how much further back you look from when friends are here
const QUIET = 0.45;       // how loud the work on a friend is
const holds = (what) => what?.kind === 'weapon' || (what?.kind === 'swap' && weapon[what.id].slot < 3); // something with a gun in hand
const onFist = (what) => what?.kind === 'swap' && !holds(what);
const placeOn = ({ id }) => (weapon[id].worn ? 'back' : 'arms'); // where you see a fist: some hang on your back
const FIST_SPOT = { arms: ['foreL', [0, -0.27, 0]], back: ['body', [0, 0.3, -0.24]] };
const smooth = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const spring = (k) => (k >= 1 ? 1 : 1 + 1.1 * Math.cos(k * 11) * (1 - k) ** 3); // overshoots, then settles

export function tiled(tiles, name, w, h, d, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, size = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) { const [a, b] = size[Math.floor(i / 4)]; uv.setXY(i, uv.getX(i) * a / 1.6, uv.getY(i) * b / 1.6); }
  const m = new THREE.Mesh(g, tiles[name]);
  m.position.set(x, y, z);
  return m;
}

/** Everything that stands around: plants, tools, lamps, vines. */
export function scenery() {
  const s = new Sculpt(26), lit = (tint, glow) => ({ cell: 'plain', tint, glow });
  const leaf = (at, turn, w, l, tint = LEAF) => s.slab([[-w * 0.1, 0], [w * 0.1, 0], [w * 0.5, l * 0.4], [0, l], [-w * 0.5, l * 0.4]], 0.03, { cell: 'cloth', tint, at, turn, peak: w * 0.1, shade: [0.6, 1.1] });
  const daisy = (x, y, z, size, tint = '#ece6d8') => {
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; s.slab([[-0.02, 0], [0.02, 0], [0.05, 0.13], [0, 0.2], [-0.05, 0.13]].map((p) => p.map((v) => v * size)), 0.02, { cell: 'bone', tint, at: [x + Math.sin(a) * 0.05 * size, y + Math.cos(a) * 0.05 * size, z], turn: [0, 0, -a], tip: -0.3 }); }
    s.limb([x, y, z - 0.02], [x, y, z + 0.05 * size], [[0, 0.16 * size, 0.16 * size], [1, 0.1 * size, 0.1 * size]], { ...lit(GOLD, 0.35), section: SECTION.round });
  };
  s.joint('room', null, [0, 0, 0]);
  // Frames of the greenhouse window.
  for (let i = 0; i <= 6; i++) s.box([0.12, 3.3, 0.14], { cell: 'armour', tint: '#3b3749', at: [-4.5 + i * 1.5, 2.65, -3.92] });
  for (const y of [1, 2.65, 4.3]) s.box([9.2, 0.12, 0.16], { cell: 'armour', tint: '#3b3749', at: [0, y, -3.9] });
  // A tool board on either side.
  for (const x of [-3.4, 3.4]) {
    s.box([1.5, 1.05, 0.08], { cell: 'scorched', tint: '#7a5230', at: [x, 1.75, -3.7] });
    s.limb([x - 0.45, 1.4, -3.62], [x - 0.45, 1.95, -3.62], [[0, 0.09, 0.05], [0.8, 0.07, 0.04], [1, 0.2, 0.06]], { cell: 'armour', tint: STEEL }); // spanner
    for (const side of [-1, 1]) { s.limb([x + side * 0.07, 1.4, -3.62], [x - side * 0.03, 1.75, -3.62], [[0, 0.06, 0.05], [1, 0.05, 0.05]], { cell: 'plain', tint: '#c41826' }); s.limb([x - side * 0.03, 1.75, -3.62], [x + side * 0.09, 2.1, -3.62], [[0, 0.09, 0.03], [1, 0.01, 0.02]], { cell: 'armour', tint: STEEL }); } // shears
    s.limb([x + 0.45, 1.4, -3.62], [x + 0.45, 1.75, -3.62], [[0, 0.06, 0.06], [1, 0.05, 0.05]], { cell: 'scorched', tint: '#8a5a34' });
    s.slab([[-0.09, 0], [0.09, 0], [0.09, 0.2], [0, 0.34], [-0.09, 0.2]], 0.04, { cell: 'armour', tint: STEEL, at: [x + 0.45, 1.74, -3.62] }); // trowel
  }
  // Lamps.
  for (const x of [-1.9, 1.9]) {
    s.box([0.3, 0.12, 2.6], { cell: 'armour', tint: '#3b3749', at: [x, 3.52, -1.2] });
    s.box([0.2, 0.05, 2.4], { ...lit(x < 0 ? '#ff5fd0' : '#ffd9a0', 1.8), at: [x, 3.44, -1.2] });
    for (const z of [-2.2, -0.2]) s.limb([x, 3.55, z], [x, 5, z], [[0, 0.03, 0.03], [1, 0.03, 0.03]], { cell: 'plain', tint: '#17131d' });
  }
  // Planters full of daisies and leaves.
  for (const [x, z, n] of [[-2.9, -2.5, 6], [2.9, -2.5, 6], [-3.6, -0.6, 5], [3.6, -0.6, 5]]) {
    s.box([1.7, 0.5, 0.7], { cell: 'scorched', tint: '#7a5230', at: [x, 0.25, z] });
    s.box([1.56, 0.06, 0.56], { cell: 'scorched', tint: '#2b1a12', at: [x, 0.51, z] });
    for (let i = 0; i < n; i++) {
      const px = x - 0.65 + (i / (n - 1)) * 1.3, high = 0.95 + s.rng.next() * 0.55, lean = (s.rng.next() - 0.5) * 0.3, pz = z + (s.rng.next() - 0.5) * 0.3;
      s.limb([px, 0.5, pz], [px + lean, high, pz + 0.05], [[0, 0.05, 0.05], [1, 0.035, 0.035]], { cell: 'sinew', tint: DEEP });
      for (const side of [1, -1]) leaf([px, 0.6 + s.rng.next() * 0.2, pz], [0.5, 0, -side * (0.7 + s.rng.next() * 0.5)], 0.2, 0.45, i % 2 ? LEAF : DEEP);
      daisy(px + lean, high + 0.03, pz + 0.08, 1 + s.rng.next() * 0.5, ['#ece6d8', '#ff8ac0', '#ffd45a'][i % 3]);
    }
  }
  // Vines hanging from the roof.
  for (const [x, z, long] of [[-3.3, -3.4, 1.4], [-2.3, -3.5, 0.8], [2.2, -3.5, 1.1], [3.5, -3.3, 1.6], [-0.9, -3.6, 0.5], [0.9, -3.6, 0.6]]) {
    let px = x, py = 4.6;
    for (let i = 0; i < long * 5; i++) {
      const nx = px + (s.rng.next() - 0.5) * 0.18;
      s.limb([px, py, z], [nx, py - 0.26, z], [[0, 0.05, 0.05], [1, 0.045, 0.045]], { cell: 'sinew', tint: DEEP });
      leaf([nx, py - 0.1, z + 0.03], [0.4, 0, (i % 2 ? 1 : -1) * 2.1], 0.2, 0.36, i % 3 ? LEAF : DEEP);
      px = nx; py -= 0.26;
    }
  }
  // The turntable.
  const sixteen = Array.from({ length: 16 }, (_, i) => [Math.sin(i * Math.PI / 8), Math.cos(i * Math.PI / 8)]);
  s.joint('table', null, [0, 0, 0]);
  s.loft([[0, 2.1, 2.1], [0.12, 2.1, 2.1]], { cell: 'armour', tint: '#5b586e', section: sixteen });
  s.loft([[0.12, 1.95, 1.95], [0.16, 1.95, 1.95]], { ...lit('#7dff3a', 0.9), section: sixteen });
  s.loft([[0.16, 1.8, 1.8], [TABLE, 1.74, 1.74]], { cell: 'armour', tint: STEEL, section: sixteen });
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; s.box([0.18, 0.012, 0.05], { cell: 'plain', tint: GOLD, at: [Math.sin(a) * 0.74, TABLE + 0.004, Math.cos(a) * 0.74], turn: [0, a, 0] }); }
  return s.finish()(skin({ rim: '#5a4a80', clear: 0 }));
}
function robotArm() {
  const s = new Sculpt(34), metal = { cell: 'armour', tint: STEEL };
  s.joint('base', null, [0, 0, 0]);
  s.loft([[0, 0.55, 0.55], [0.12, 0.5, 0.5], [0.2, 0.3, 0.3], [1.15, 0.24, 0.24]], metal);
  s.loft([[0.5, 0.3, 0.3], [0.75, 0.3, 0.3]], { cell: 'hazard', tint: GOLD });
  s.joint('upper', 'base', [0, 1.2, 0]);
  s.limb([-0.17, 0, 0], [0.17, 0, 0], [[0, 0.3, 0.3], [1, 0.3, 0.3]], { cell: 'armour', tint: '#3b3749', section: SECTION.round });
  s.loft([[0, 0.17, 0.2], [-ARM[0], 0.12, 0.14]], { cell: 'armour', tint: '#c41826' });
  s.joint('fore', 'upper', [0, -ARM[0], 0]);
  s.limb([-0.12, 0, 0], [0.12, 0, 0], [[0, 0.21, 0.21], [1, 0.21, 0.21]], { cell: 'armour', tint: '#3b3749', section: SECTION.round });
  s.loft([[0, 0.12, 0.13], [-ARM[1] + 0.22, 0.08, 0.09]], metal);
  s.loft([[-ARM[1] + 0.24, 0.15, 0.15], [-ARM[1] + 0.16, 0.13, 0.13]], { cell: 'plain', tint: GOLD, section: SECTION.round });
  s.loft([[-ARM[1] + 0.16, 0.05, 0.05], [-ARM[1], 0.015, 0.015]], { cell: 'plain', tint: '#8fe6ff', glow: 1.6, section: SECTION.round });
  return s.finish()(skin({ rim: '#6a6488', clear: 0 }));
}
/** The evening outside, and the neon sign. Both are painted here. */
function painted(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  return t;
}
export const outside = () => painted(180, 66, (g) => {
  const sky = g.createLinearGradient(0, 0, 0, 66);
  sky.addColorStop(0, '#2a1140'); sky.addColorStop(0.5, '#a02848'); sky.addColorStop(0.85, '#ff8a3a'); sky.addColorStop(1, '#ffd06a');
  g.fillStyle = sky; g.fillRect(0, 0, 180, 66);
  g.fillStyle = '#ffe9b0'; for (let i = 0; i < 40; i++) g.fillRect((i * 47) % 180, (i * 29) % 26, 1, 1);
  g.fillStyle = '#ffdf8a'; g.beginPath(); g.arc(118, 54, 11, 0, 7); g.fill();
  for (const [colour, base, size] of [['#6a1c3a', 46, 9], ['#3a1028', 55, 12]]) { g.fillStyle = colour; for (let x = -10; x < 190; x += 22) { const y = base + Math.sin(x * 1.7) * 5; g.beginPath(); g.moveTo(x - 14, 66); g.lineTo(x - 7, y); g.lineTo(x + 9, y - size * 0.3); g.lineTo(x + 18, 66); g.fill(); } }
});

export class Garage {
  /** How much of the light is on, from 0 to 1. */
  dim(k) {
    this.lamps ??= this.scene.children.filter((o) => o.isLight && o !== this.weld).map((o) => [o, o.intensity]);
    for (const [light, full] of this.lamps) light.intensity = full * k;
    this.room.material.userData.pulse.value = k * k; this.sky.material.color.set('#d8c8d8').multiplyScalar(k * k);
  }
  /** play: makes a sound by name. */
  constructor(tiles, gunSheet, play) {
    this.play = play;
    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color('#120a18');
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    const key = new THREE.DirectionalLight('#ffe2c4', 2.6), rim = new THREE.PointLight('#ff4fc0', 22, 9), leaves = new THREE.PointLight('#8dff5a', 12, 8);
    key.position.set(2.5, 4, 4.5); rim.position.set(-2, 2.9, -1.2); leaves.position.set(2.2, 1, -1.4);
    this.weld = new THREE.PointLight('#9fe4ff', 0, 5);
    scene.add(new THREE.HemisphereLight('#b9a8ff', '#ff8a50', 1.5), key, rim, leaves, this.weld);
    scene.add(tiled(tiles, 'plates', 13, 0.2, 9, 0, -0.1, 0), tiled(tiles, 'panel', 13, 1.1, 0.3, 0, 0.45, -4), tiled(tiles, 'brick', 2.2, 5, 0.3, -5.7, 2.4, -4), tiled(tiles, 'brick', 2.2, 5, 0.3, 5.7, 2.4, -4));
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 3.5), new THREE.MeshBasicMaterial({ map: outside(), color: '#d8c8d8' }));
    sky.position.set(0, 2.65, -4.02); scene.add(sky); this.sky = sky;
    this.room = scenery(); scene.add(this.room.root);
    this.arms = [-1, 1].map((side) => { const a = robotArm(); a.root.position.set(side * 1.45, 0, -0.75); scene.add(a.root); return { ...a, side, tip: new THREE.Vector3() }; });
    // Your character
    this.figure = new PlayerFigure(gunSheet); this.outfit = new Outfit(this.figure, 0);
    scene.add(this.figure.root);
    this.body = createPlayer({ x: 0, y: TABLE, z: 0 });
    this.floats = new GadgetView(scene);
    this.gunSheet = gunSheet;
    this.crate = tiled(tiles, 'panel', 0.9, BESIDE[2][1], 0.9, 0, BESIDE[2][1] / 2, BESIDE[2][2]); this.crate.visible = false; scene.add(this.crate);
    this.selves = new Map([[0, { figure: this.figure, outfit: this.outfit }]]); // you, in every colour you have been
    this.known = new Map(); this.mates = []; // friends, by number, and those who are here now
    // Sparks, and little lights drifting about
    this.sparks = Array.from({ length: 90 }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }));
    this.sparkMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.022, 0.022), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 90);
    this.sparkMesh.frustumCulled = false; this.nextSpark = 0;
    this.motes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.02, 0.02), new THREE.MeshBasicMaterial({ color: '#e8ff9a' }), 40);
    this.motes.frustumCulled = false;
    scene.add(this.sparkMesh, this.motes);
    this.matrix = new THREE.Matrix4(); this.v = new THREE.Vector3(); this.target = new THREE.Vector3(); this.look = new THREE.Vector3(0, 1.2, 0); this.far = 1;
    this.ray = new THREE.Raycaster();
    this.window = { x: 0, y: 0, w: 1, h: 1 };
    this.time = 0; this.levels = {}; this.loadout = START; this.reset();
  }
  reset() { this.turn = -2.2; this.spin = 0; this.hands = 0; this.chosen = null; this.job = null; this.gun = 0; this.hop = 0; this.armed = 0; this.fast = 1; this.far = 1.25; this.aside = 0; this.look.set(0, 1.2, 0); }
  /** What you look like: your number in the room, or 0 when you play alone. */
  wear(n) {
    this.figure.root.visible = false;
    if (!this.selves.has(n)) { const figure = teamFigure(this.gunSheet, n); this.scene.add(figure.root); this.selves.set(n, { figure, outfit: new Outfit(figure, 0) }); }
    Object.assign(this, this.selves.get(n));
    this.figure.root.visible = true;
  }
  /** own: the colour of your scarf when you play with friends. */
  open(levels, loadout, you = 0, style = undefined, own = undefined) { this.wear(you); this.figure.dress(style, own); this.hat = style && style.hat !== 'none' ? 0.13 : 0; // room for it in the window
    this.setMates([], true); this.levels = { ...levels }; this.loadout = [...loadout]; this.reset(); this.outfit.set(this.levels, this.loadout); }
  /** The loadout with a new weapon in its slot. */
  withWeapon(id) { return this.loadout.map((old, slot) => (slot === weapon[id].slot ? id : old)); }

  /** what: { kind: 'body' | 'equipment' | 'weapon' | 'swap', id } or null. Shows it on the character, not yet fitted. */
  choose(what) {
    if (this.job) return;
    if (this.chosen) this.outfit.flash(this.chosen.id, 0);
    this.chosen = what; this.hands = 0;
    const swap = what?.kind === 'swap', shown = what && !swap ? { ...without(this.levels, what.id), [what.id]: (this.levels[what.id] ?? 0) + 1 } : this.levels;
    this.outfit.set(shown, swap ? this.withWeapon(what.id) : this.loadout); this.shown = shown;
    if (what?.kind === 'weapon') this.gun = MODS.find((m) => m.id === what.id).gun;
    if (holds(what) && swap) this.gun = weapon[what.id].slot;
  }
  /** Sends in the arms. Calls done() when the part is on. */
  install(done) {
    const what = this.chosen;
    this.outfit.set(this.levels, this.loadout); this.outfit.flash(what.id, 0); // off again until it is fitted
    this.shown = this.levels;
    this.job = { ...what, time: 0, done, fitted: false, welding: false };
    this.play('servo');
  }

  /** Where the part is, in the room. */
  placeOf(what, into, who = this) {
    if (holds(what)) return who.figure.joints.gun.localToWorld(into.set(0, 0, 0.45));
    if (what.kind === 'body' || onFist(what)) { const [joint, at] = onFist(what) ? FIST_SPOT[placeOn(what)] : SPOTS[what.id]; return who.figure.joints[joint].localToWorld(into.set(...at)); }
    if (what.id === 'perfume' || what.id === 'bee') { const count = Math.max(0, (who.shown?.[what.id] ?? 1) - 1), s = floatSpot(what.id === 'bee' ? 'bee' : 'bottle', Math.min(2, count), this.time, who.body, who.facing, CLOSE); return into.set(s.x, s.y, s.z); }
    if (what.id === 'cloud') { const s = floatSpot('cloud', 0, this.time, who.body, who.facing, CLOSE); return into.set(s.x, s.y, s.z); }
    if (what.id === 'whatsapp') { const s = floatSpot('chat', 0, this.time, who.body, who.facing, CLOSE); return into.set(s.x, s.y, s.z); }
    if (what.id === 'petals') return into.set(who.body.x, who.body.y + 0.35, who.body.z + 0.8);
    const [m] = who.outfit.latest(what.id, 1);
    return m ? m.children[0].getWorldPosition(into) : into.set(who.body.x, who.body.y + 1, who.body.z);
  }

  // ---------- Friends ----------
  /** list: the friends who are in here too, as { id, build, style, ready }. A build is never changed, only replaced, so what is new about it goes on in front of you. */
  setMates(list, afresh = false) {
    if (afresh) for (const m of this.known.values()) m.here = false;
    for (const { id, build, style, ready, own, petal } of list) {
      let m = this.known.get(id);
      if (!m) {
        const figure = teamFigure(this.gunSheet, id);
        this.scene.add(figure.root);
        this.known.set(id, m = { id, here: false, figure, outfit: new Outfit(figure, 0), floats: new GadgetView(this.scene), body: createPlayer({ x: 0, y: 0, z: 0 }), facing: Math.PI });
      }
      if (!m.here) { // just came in
        const taken = this.mates.filter((o) => o !== m && o.here).map((o) => o.place);
        Object.assign(m, { here: true, build, place: [0, 1, 2].find((n) => !taken.includes(n)), shown: { ...build.levels }, loadout: [...build.loadout], jobs: [], hop: 0, armed: 0, gun: 0 });
        const [x, y, z] = BESIDE[m.place];
        Object.assign(m.body, { x, y, z }); m.floor = y; m.facing = Math.PI - Math.sign(x) * 0.25;
        m.outfit.set(m.shown, m.loadout);
        this.mates = [...this.mates.filter((o) => o !== m), m];
      } else if (m.build !== build) { m.jobs.push(...news(m.build, build)); m.build = build; }
      m.figure.dress(style, own ?? COLOURS[id], petal); // cheap when nothing changed
      m.ready = ready;
    }
    for (const m of this.mates) if (!list.some((o) => o.id === m.id)) m.here = false;
    for (const m of this.known.values()) { m.figure.root.visible = m.here; if (!m.here) m.floats.clear(); }
    this.mates = this.mates.filter((m) => m.here);
    this.crate.visible = this.mates.some((m) => m.floor > 0);
  }
  /** Where the mark over a friend's head goes, 0 to 1 across the whole screen. */
  above(m) { this.v.set(m.body.x, m.floor + 2.02, m.body.z).project(this.camera); return { x: (this.v.x + 1) / 2, y: (1 - this.v.y) / 2 }; }
  stepMate(m, dt) {
    const { time } = this, job = m.jobs[0], count = (id) => Math.min(3, m.shown[id] ?? 0);
    m.hop = Math.max(0, m.hop - dt);
    const up = m.hop > 0 ? Math.sin((1 - m.hop / 0.42) * Math.PI) : 0;
    m.body.y = m.floor + up * 0.2; m.body.grounded = up < 0.15;
    m.armed = Math.max(0, Math.min(1, m.armed + (holds(job) ? dt : -dt) * 4));
    if (holds(job)) m.gun = job.slot;
    m.figure.update(m.body, { yaw: m.facing + Math.sin(time * 0.4 + m.id * 2) * 0.12, pitch: up * 0.25, gun: m.gun, armed: smooth(m.armed) }, dt, time + m.id * 1.7);
    m.floats.update(dt, { time: time + m.id, bottles: Array(count('perfume')).fill(1), stings: Array(count('bee')).fill(0), petals: +(count('petals') > 0), mail: +(count('whatsapp') > 0), cloud: +(count('cloud') > 0) }, m.body, m.facing, CLOSE);
    m.figure.root.updateWorldMatrix(true, true);
    m.working = 0;
    if (!job) return;
    job.time += dt;
    const at = this.placeOf(job, m.at ??= new THREE.Vector3(), m), hot = job.time > INSTALL.reach && job.time < INSTALL.fit;
    m.working = smooth(job.time / INSTALL.reach) * (1 - smooth((job.time - INSTALL.fit - 0.1) / 0.4));
    if (hot && !job.welding) { job.welding = true; this.play('weld', QUIET); }
    if (hot && Math.random() < dt * 45) this.spark(at, 4, 1.6);
    if (hot && !this.job) { this.weld.position.copy(at); this.weld.position.z += 0.35; this.weld.intensity = 2 + Math.random() * 5; }
    if (!job.fitted && job.time > INSTALL.fit) {
      job.fitted = true;
      if (job.kind === 'swap') { m.loadout[job.slot] = job.id; m.outfit.set(m.shown, m.loadout); job.fresh = [m.figure.rack.in(job.slot).model]; } else {
        m.shown = { ...without(m.shown, job.id), [job.id]: job.level }; m.outfit.set(m.shown);
        job.fresh = m.outfit.latest(job.id, job.level);
      }
      m.hop = 0.42;
      this.spark(at, 30, 3); this.floats.boom(at, 1.1, 'sonic'); this.play('fitted', QUIET);
    }
    if (!job.fitted) return;
    const k = (job.time - INSTALL.fit) / (INSTALL.done - INSTALL.fit);
    for (const part of job.fresh) part.scale.setScalar(spring(k));
    if (job.kind !== 'swap') m.outfit.flash(job.id, Math.max(0, 1 - k * 1.6));
    if (k >= 1) m.jobs.shift();
  }
  viewOf(what) {
    if (!what) return null;
    if (holds(what)) return VIEW.gun;
    if (what.kind === 'body' || onFist(what)) return VIEW[onFist(what) ? placeOn(what) : what.id];
    return FLOATS.has(what.id) ? VIEW.float : [WORN_TURN[what.id] ?? 0, VIEW.worn[1]];
  }
  /** Turns the character by hand. */
  drag(dx) { this.turn += dx * 0.01; this.spin = dx * 0.6; this.hands = 2.5; }

  /** The body part under a spot in the window (0 to 1 across the whole screen), or null. */
  pick(x, y) {
    this.ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), this.camera);
    const seen = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    const hit = this.ray.intersectObject(this.figure.root, true).find((h) => seen(h.object));
    if (!hit) return null;
    const names = new Map(Object.entries(this.figure.joints).map(([name, o]) => [o, name]));
    let o = hit.object;
    while (o && !names.has(o)) o = o.parent;
    const name = names.get(o) ?? '';
    if (name === 'gun') return 'gun';
    if (/^(head|hat|spin)/.test(name)) return 'head';
    if (/^arm/.test(name)) return 'shoulders';
    if (/^fore/.test(name)) return 'arms';
    if (/^foot/.test(name)) return 'feet';
    if (/^(thigh|shin|hips)/.test(name)) return 'legs';
    return /^scarf/.test(name) || o.worldToLocal(this.v.copy(hit.point)).z < -0.03 ? 'back' : 'torso';
  }
  /** Where a body part's marker goes, 0 to 1 across the whole screen, and whether it faces you. */
  marker(id) {
    this.placeOf({ kind: 'body', id }, this.v);
    const front = id !== 'back' ? 1 : Math.cos(this.facing); // yaw 0 looks away from the camera
    this.v.project(this.camera);
    return { x: (this.v.x + 1) / 2, y: (1 - this.v.y) / 2, front: front > -0.2 };
  }
  get facing() { return Math.PI + this.turn; }

  spark(at, count, speed) {
    for (let i = 0; i < count; i++) {
      const s = this.sparks[this.nextSpark]; this.nextSpark = (this.nextSpark + 1) % this.sparks.length;
      s.life = 0.25 + Math.random() * 0.5; s.p.copy(at);
      s.v.randomDirection().multiplyScalar(speed * (0.3 + Math.random())); s.v.y += speed * 0.5; s.v.z += speed * 0.3;
    }
  }
  update(dt) {
    this.time += dt;
    const { time, figure, body, job } = this, ease = (rate) => 1 - Math.exp(-rate * dt), what = job ?? this.chosen, view = this.viewOf(what);

    // The turntable: shows what you picked, otherwise turns slowly.
    this.hands -= dt;
    if (this.hands > 0) { this.turn += this.spin * dt; this.spin *= Math.exp(-4 * dt); }
    else if (view) { const goal = view[0] + Math.sin(time * 0.9) * (job ? 0.04 : 0.22); this.turn += Math.atan2(Math.sin(goal - this.turn), Math.cos(goal - this.turn)) * ease(6); }
    else { this.fast *= Math.exp(-2.2 * dt); this.turn += dt * (0.45 + this.fast * 5); }
    this.room.joints.table.rotation.y = this.turn;

    // The hop when something is fitted.
    this.hop = Math.max(0, this.hop - dt);
    const up = this.hop > 0 ? Math.sin((1 - this.hop / 0.42) * Math.PI) : 0;
    body.y = TABLE + up * 0.2; body.grounded = up < 0.15;
    this.armed = Math.max(0, Math.min(1, this.armed + (holds(what) ? dt : -dt) * 4)); // only takes a gun out when that is what you're looking at
    figure.update(body, { yaw: this.facing, pitch: up * 0.25, gun: this.gun, armed: smooth(this.armed) }, dt, time);

    const shown = this.shown ?? this.levels, count = (id) => Math.min(3, shown[id] ?? 0);
    const pulse = 0.16 + 0.16 * Math.sin(time * 7);
    if (this.chosen && !job) this.outfit.flash(this.chosen.id, pulse);
    this.floats.update(dt, { time, bottles: Array(count('perfume')).fill(1), stings: Array(count('bee')).fill(0), petals: +(count('petals') > 0), mail: +(count('whatsapp') > 0), cloud: +(count('cloud') > 0) }, body, this.facing, CLOSE);
    figure.root.updateWorldMatrix(true, true);
    for (const m of this.mates) this.stepMate(m, dt);

    // Fitting something.
    let working = 0, close = 0;
    if (job) {
      job.time += dt;
      this.placeOf(job, this.target);
      working = smooth(job.time / INSTALL.reach) * (1 - smooth((job.time - INSTALL.fit - 0.1) / 0.4));
      close = 1;
      if (job.time > INSTALL.reach && !job.welding) { job.welding = true; this.play('weld'); }
      const hot = job.time > INSTALL.reach && job.time < INSTALL.fit;
      if (hot && Math.random() < dt * 45) this.spark(this.target, 4, 1.6);
      this.weld.position.copy(this.target); this.weld.position.z += 0.35;
      this.weld.intensity = hot ? 2 + Math.random() * 5 : this.weld.intensity * Math.exp(-9 * dt);
      if (!job.fitted && job.time > INSTALL.fit) {
        job.fitted = true;
        if (job.kind === 'swap') {
          this.outfit.set(this.levels, this.loadout = this.withWeapon(job.id));
          job.fresh = [this.figure.rack.in(weapon[job.id].slot).model];
        } else {
          const level = (this.levels[job.id] ?? 0) + 1;
          this.levels = { ...without(this.levels, job.id), [job.id]: level };
          this.shown = this.levels; this.outfit.set(this.levels);
          job.fresh = this.outfit.latest(job.id, level);
        }
        this.weld.intensity = 12; this.hop = 0.42;
        this.spark(this.target, 45, 3);
        this.floats.boom(this.target, 1.1, 'sonic');
        this.play('fitted');
      }
      if (job.fitted) {
        const k = (job.time - INSTALL.fit) / (INSTALL.done - INSTALL.fit);
        for (const m of job.fresh) m.scale.setScalar(spring(k));
        this.outfit.flash(job.id, Math.max(0, 1 - k * 1.6));
        if (k >= 1) { this.outfit.flash(job.id, 0); this.job = null; this.chosen = null; job.done(); }
      }
    } else this.weld.intensity *= Math.exp(-9 * dt);
    for (const { root, joints, side, tip } of this.arms) {
      const idle = this.v.set(side * 1.25, 2.25 + Math.sin(time * 1.1 + side) * 0.09, 0.05 + Math.sin(time * 0.8 + side * 2) * 0.08);
      const mate = job ? null : this.mates.find((m) => m.working > 0 && Math.sign(m.body.x) === side), reaching = mate?.working ?? working, to = mate?.at ?? this.target;
      const goal = reaching > 0 ? idle.lerp(this.v.clone().copy(to).add({ x: side * 0.1, y: 0.05, z: 0.06 }), reaching) : idle;
      if ((job && !job.fitted && job.welding) || mate?.jobs[0]?.welding) goal.x += (Math.random() - 0.5) * 0.03;
      tip.copy(goal); root.updateWorldMatrix(true, false);
      reach(joints.upper, joints.fore, ARM, root.worldToLocal(goal.clone()), ELBOW);
    }

    // Small things in the air.
    this.sparks.forEach((s, i) => {
      if (s.life > 0) { s.life -= dt; s.v.y -= 7 * dt; s.p.addScaledVector(s.v, dt); }
      const k = s.life > 0 ? Math.min(1.4, s.life * 4) : 0;
      this.sparkMesh.setMatrixAt(i, this.matrix.makeScale(k, k, k).setPosition(s.p));
    });
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    this.sparkMesh.material.color.set(job && !job.fitted ? '#bff0ff' : '#ffd23f');
    for (let i = 0; i < 40; i++) this.motes.setMatrixAt(i, this.matrix.makeScale(1, 1, 1).setPosition(Math.sin(i * 12.9 + time * 0.13) * 3.2, 0.4 + ((i * 0.37 + time * 0.09) % 3), Math.cos(i * 7.7 + time * 0.11) * 2.2 - 0.8));
    this.motes.instanceMatrix.needsUpdate = true;

    // The camera, aimed so that the character stands in the middle of the window.
    const { x, y, w, h } = this.window, wide = w * this.aspect, cam = this.camera;
    const zoom = (view ? 1 : 1 + (this.hat ?? 0) * 0.8) * (view ? view[1] * (close && what.kind !== 'equipment' ? 0.92 : 1) : this.mates.length ? ROOM : 1);
    this.far += (zoom - this.far) * ease(5);
    if (view) this.placeOf(what, this.target); else this.target.set(0, 1.17, 0);
    const tall = view ? 0 : this.hat ?? 0;
    const keep = view ? Math.max(0, Math.min(1, (1 - zoom) * 2.2)) : 0;
    this.look.x += (this.target.x * keep * 0.6 - this.look.x) * ease(5);
    this.look.y += (1.17 + tall + (this.target.y - 1.17) * keep - this.look.y) * ease(5);
    const tan = Math.tan((cam.fov * Math.PI) / 360), distance = Math.max(2.5 / (2 * tan * h), 2.7 / (2 * tan * wide)) * this.far;
    cam.position.set(this.look.x + Math.sin(time * 0.35) * 0.12, this.look.y + 0.18 + Math.sin(time * 0.5) * 0.04, distance);
    cam.lookAt(this.look);
    cam.aspect = this.aspect;
    this.aside += (+(what?.kind === 'body') - this.aside) * ease(5); // the card with the words is on the left, so it goes to the right
    cam.setViewOffset(1000, 1000, (0.5 - (x + w * (0.5 + 0.21 * this.aside))) * 1000, (0.5 - (y + h * (0.5 - 0.1 * this.aside))) * 1000, 1000, 1000);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
}
