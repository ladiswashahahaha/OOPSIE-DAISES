// Turns each flat gun picture into a chunky 3D model, one little block per pixel.
import * as THREE from 'three';
import { weapon } from './guns.js';
import { reskin, repaint } from './cosmetics.js';

const ROW = 32;                         // height of one gun in the sheet, in pixels
export const PIXEL = 0.0125;
const within = (x, y, cx, cy, rx, ry = rx) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
const box = (part, x0, x1, y0, y1 = 31) => (x, y) => (x >= x0 && x <= x1 && y >= y0 && y <= y1 ? part : null);
// Every gadget has its charge lights and its front end in the same place.
const charging = (x, y) => (x >= 57 ? 'nozzle' : y >= 8 && y <= 11 && x >= 19 && x <= 30 ? `cell${Math.floor((x - 19) / 4)}` : null);
// Pieces that move on their own, by where they are in the gun's picture. Everything else is the body.
export const PARTS = {
  rifle: (x, y) => (y >= 17 && x >= 34 ? 'mag' : null),
  whacker: (x, y) => (x >= 62 ? 'spin' : box('mag', 36, 43, 16)(x, y)),
  thorn: box('mag', 35, 45, 16),
  sprinkler: (x, y) => (x >= 47 && y <= 16 ? 'spin' : box('mag', 32, 46, 17)(x, y)),
  sunlamp: box('mag', 35, 44, 17),
  wasps: box('mag', 32, 47, 16),
  shotgun: box('pump', 47, 64, 9, 14),
  double: box('barrel', 39, 76, 0),
  pumpkin: (x, y) => (y >= 13 && within(x, y, 37.5, 18.5, 8, 7) ? 'mag' : null),
  lightning: box('mag', 33, 42, 14),
  saw: (x, y) => (within(x, y, 65.5, 9.5, 11) && x > 55 ? 'blade' : y >= 13 && within(x, y, 37.5, 18.5, 6.6, 5.6) ? 'mag' : null),
  dragon: box('mag', 32, 43, 14),
  banana: (x, y) => (x >= 48 && y <= 11 ? 'fruit' : box('mag', 34, 43, 15)(x, y)),
  bow: (x, y) => (y >= 7 && y <= 9 && x >= 44 ? 'string' : box('mag', 34, 43, 15)(x, y)),
  burrs: box('mag', 33, 45, 15),
  melon: (x, y) => (y >= 13 && within(x, y, 37.5, 18.5, 8, 7) ? 'mag' : null),
  gnome: box('mag', 32, 43, 14),
  pigeon: box('mag', 32, 43, 14),
  wateringcan: () => null,
  backspace: box('mag', 15, 28, 23),
  replyall: box('pump', 46, 63, 11, 16),
  stapler: box('mag', 34, 44, 15),
  attachment: (x, y) => (y >= 13 && within(x, y, 37.5, 18.5, 8, 7) ? 'mag' : null),
  spinner: box('mag', 32, 43, 13),
  railgun: () => null,
  capslock: box('mag', 33, 43, 14),
  jack: (x, y) => (x >= 34 ? 'glove' : null),
  scythe: () => null, fist: () => null, thunder: () => null, patty: () => null, chomper: () => null, beanstalk: () => null,
};

/** Cuts one gun out of the sheet: the shapes of its pieces, ready to be made into any number of models. */
function carve(sheet, { id, from, tint, row, thick: maxHalf }) {
  const w = sheet.width;
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= ROW ? null : (row * ROW + y) * w + x);
  const filled = (x, y) => { const i = at(x, y); return i !== null && sheet.data[i * 4 + 3] > 0; };
  // Pixels deeper inside the outline are thicker, which rounds the shape off.
  const half = new Float32Array(w * ROW);
  let right = 0, top = ROW;
  for (let y = 0; y < ROW; y++) for (let x = 0; x < w; x++) {
    if (!filled(x, y)) continue;
    right = Math.max(right, x); top = Math.min(top, y);
    let r = 1;
    while (r < maxHalf + 1 && filled(x - r, y) && filled(x + r, y) && filled(x, y - r) && filled(x, y + r)) r++;
    half[y * w + x] = Math.min(maxHalf, 0.6 + r * 0.7);
  }
  const find = PARTS[id] ?? PARTS[from] ?? charging, partAt = (x, y) => find(x, y) ?? 'body', pieces = {};
  // Neighbours in another part count as empty, so each part is closed on every side.
  const depth = (x, y, part) => (x < 0 || y < 0 || x >= w || y >= ROW || partAt(x, y) !== part ? 0 : half[y * w + x]);
  const colour = new THREE.Color();
  let now = 0; // the pixel being made
  const face = (into, corners, n) => {
    for (const i of [0, 1, 2, 0, 2, 3]) { into.p.push(...corners[i]); into.n.push(...n); into.c.push(colour.r, colour.g, colour.b); into.at.push(now); }
  };
  for (let y = 0; y < ROW; y++) for (let x = 0; x < w; x++) {
    const part = partAt(x, y), d = depth(x, y, part);
    if (!d) continue;
    now = at(x, y);
    const i = now * 4, [r, g, b] = sheet.data.slice(i, i + 3);
    colour.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
    const piece = pieces[part] ??= { solid: { p: [], n: [], c: [], at: [] }, glow: { p: [], n: [], c: [], at: [] } };
    const a = sheet.data[i + 3], into = (row < 3 ? b > r + 80 : a < 255) ? piece.glow : piece.solid;
    if (tint && into === piece.solid) { const c = repaint(tint, r, g, b); colour.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace); }
    // Picture right becomes "forward" (-z); picture up stays up.
    const z0 = -x, z1 = -x - 1, y0 = ROW / 2 - y - 1, y1 = y0 + 1;
    face(into, [[d, y0, z0], [d, y0, z1], [d, y1, z1], [d, y1, z0]], [1, 0, 0]);
    face(into, [[-d, y0, z1], [-d, y0, z0], [-d, y1, z0], [-d, y1, z1]], [-1, 0, 0]);
    for (const s of [1, -1]) { // the rim, wherever the neighbour is thinner
      const rim = (e, corners, n) => { if (e < d) face(into, s > 0 ? corners : corners.reverse(), n); };
      const eU = depth(x, y - 1, part), eD = depth(x, y + 1, part), eF = depth(x + 1, y, part), eB = depth(x - 1, y, part);
      rim(eU, [[s * eU, y1, z0], [s * d, y1, z0], [s * d, y1, z1], [s * eU, y1, z1]], [0, 1, 0]);
      rim(eD, [[s * eD, y0, z1], [s * d, y0, z1], [s * d, y0, z0], [s * eD, y0, z0]], [0, -1, 0]);
      rim(eF, [[s * eF, y1, z1], [s * d, y1, z1], [s * d, y0, z1], [s * eF, y0, z1]], [0, 0, -1]);
      rim(eB, [[s * eB, y0, z0], [s * d, y0, z0], [s * d, y1, z0], [s * eB, y1, z0]], [0, 0, 1]);
    }
  }
  const shape = (part) => {
    if (!part.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(part.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(part.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(part.c, 3));
    g.userData.at = part.at;
    return g;
  };
  return { right, top, pieces: Object.fromEntries(Object.entries(pieces).map(([name, { solid, glow }]) => [name, { solid: shape(solid), glow: shape(glow) }])) };
}
const carved = {};
/** The same piece with a skin from cosmetics.js on. Made once, and shares everything but its colours. */
function skinned(sheet, id, name, skin) {
  const { solid, skins = {} } = carved[id].pieces[name];
  carved[id].pieces[name].skins = skins;
  if (skin === 'factory' || weapon[id].tint) return solid; // a special gun always looks special
  if (skins[skin]) return skins[skin];
  const g = skins[skin] = new THREE.BufferGeometry(), { at } = solid.userData, colours = new Float32Array(at.length * 3), c = new THREE.Color(), known = new Map();
  at.forEach((i, n) => {
    if (!known.has(i)) { const [r, green, b] = reskin(skin, i % sheet.width, Math.floor(i / sheet.width) % ROW, sheet.data.slice(i * 4, i * 4 + 3)); known.set(i, c.setRGB(r / 255, green / 255, b / 255, THREE.SRGBColorSpace).toArray()); }
    colours.set(known.get(i), n * 3);
  });
  for (const key of ['position', 'normal']) g.setAttribute(key, solid.getAttribute(key));
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return g;
}
/** Puts a skin on a gun from buildGun. */
export function paintGun(sheet, gun, skin) { gun.model.traverse((m) => { if (m.userData.piece) m.geometry = skinned(sheet, gun.id, m.userData.piece, skin); }); }

/** One gun: its model, its moving parts by name, their glowing materials, where its muzzle is, its highest row, and its entry in guns.js. */
export function buildGun(sheet, id) {
  const { right, top, pieces } = carved[id] ??= carve(sheet, weapon[id]);
  const mesh = (shape, material) => {
    const m = new THREE.Mesh(shape, material);
    m.scale.setScalar(PIXEL);
    m.position.z = right * PIXEL; // put the muzzle at 0,0,0
    return m;
  };
  const model = new THREE.Group(), parts = {}, glows = {};
  for (const [name, { solid, glow }] of Object.entries(pieces)) {
    const group = parts[name] = new THREE.Group();
    if (solid) { const m = mesh(solid, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.userData.piece = name; group.add(m); }
    if (glow) group.add(mesh(glow, glows[name] = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    model.add(group);
  }
  // The barrels of the Sprinkler lie flat in the picture; a second set across them makes it round.
  if ((weapon[id].from ?? id) === 'sprinkler') { const more = parts.spin.clone(); turnPart(more, right, 'z', Math.PI / 2, 47, 10.5); parts.spin.add(more); }
  return { id, model, parts, glows, right, top, info: weapon[id] };
}
/** Turns a part around a place in the picture. axis: 'z' is along the barrel, 'x' is from side to side. */
export function turnPart(part, right, axis, angle, along, down) {
  const y = (16 - down) * PIXEL, z = (right - along) * PIXEL, c = Math.cos(angle), s = Math.sin(angle);
  part.rotation.set(axis === 'x' ? angle : 0, 0, axis === 'z' ? angle : 0);
  if (axis === 'x') part.position.set(0, y - (y * c - z * s), z - (y * s + z * c)); else part.position.set(y * s, y - y * c, 0);
}

/** The three guns someone carries. guns[slot] is from buildGun; equip() swaps them inside `parent`. fist: what is on their hand, inside `hand`. A bare fist shows nothing. */
export class Rack {
  constructor(sheet, parent, hand = null) { Object.assign(this, { sheet, parent, hand, guns: [], fist: null, kept: {}, skin: 'factory' }); }
  in(slot) { return slot === 3 ? this.fist : this.guns[slot]; }
  build(id) { const g = buildGun(this.sheet, id); if (this.skin !== 'factory' && g.info.slot < 3) paintGun(this.sheet, g, this.skin); return g; }
  /** skin: from cosmetics.js. Goes on every gun, also on the ones picked up later. */
  paint(skin) {
    if (this.skin === skin) return;
    this.skin = skin;
    for (const g of Object.values(this.kept)) if (g.info.slot < 3) paintGun(this.sheet, g, skin);
  }
  /** Returns whether anything changed. */
  equip(loadout) {
    let changed = false;
    loadout.forEach((id, slot) => {
      if (slot === 3) {
        if (!this.hand || this.fist?.id === id) return;
        this.fist?.model.removeFromParent(); // it may hang on your back
        this.fist = this.kept[id] ??= this.build(id);
        const { model, right, info: { grip: [side, along, down] } } = this.fist;
        model.position.set(-side * PIXEL, -(16 - down) * PIXEL, -(right - along) * PIXEL); // the hand is at 0,0,0
        model.visible = id !== 'fist'; model.scale.setScalar(1);
        this.hand.add(model);
        changed = true;
        return;
      }
      if (this.guns[slot]?.id === id) return;
      if (this.guns[slot]) this.parent.remove(this.guns[slot].model);
      this.guns[slot] = this.kept[id] ??= this.build(id);
      this.guns[slot].model.scale.setScalar(1);
      this.parent.add(this.guns[slot].model);
      changed = true;
    });
    return changed;
  }
}
