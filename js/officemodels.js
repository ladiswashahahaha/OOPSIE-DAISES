// Everything that stands around in the campaign, made of a few coloured blocks each: the other AIs and their
// chairs, screens, plants, the water cooler, the printer, and the things you smash. The chair scene and the ending
// use them too. campaignview.js puts them in a level.
import * as THREE from 'three';

const INK = '#17131d', STEEL = '#8d8aa0', DARK = '#3b3849', SEAT = '#a5303a', SEATLOW = '#7a2030', CREAM = '#d8cfb8', SHADE = '#b3a98e', YOLK = '#ffc21a', RED = '#e2323c', LEAF = '#5fae2e', DEEP = '#2f6b24', PAPER = '#f4efe4';

/** Blocks: [width, height, depth, x, y, z (of the middle), colour, turn around x, y, z]. One geometry, with the colours in it. */
export function blocks(list) {
  const position = [], normal = [], colour = [], index = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), one = new THREE.Vector3(1, 1, 1);
  for (const [w, h, d, x, y, z, tint, rx = 0, ry = 0, rz = 0] of list) {
    const g = new THREE.BoxGeometry(w, h, d).applyMatrix4(m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one)), from = position.length / 3;
    position.push(...g.attributes.position.array); normal.push(...g.attributes.normal.array); c.set(tint);
    for (let i = 0; i < 24; i++) colour.push(c.r, c.g, c.b);
    index.push(...[...g.index.array].map((i) => i + from));
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  for (const [name, values] of [['position', position], ['normal', normal], ['color', colour]]) out.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
  out.setIndex(index);
  return out;
}
export const MATTE = new THREE.MeshLambertMaterial({ vertexColors: true }), GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });

// Everything looks along +z and stands on 0.
const chairSolid = [
  [0.62, 0.1, 0.6, 0, 0.5, 0, SEAT], [0.56, 0.06, 0.54, 0, 0.43, 0, SEATLOW], [0.6, 0.78, 0.1, 0, 0.98, -0.32, SEAT, -0.1], [0.5, 0.2, 0.12, 0, 1.46, -0.38, SEATLOW, -0.1],
  [0.1, 0.34, 0.1, 0, 0.26, 0, STEEL], [0.7, 0.06, 0.1, 0, 0.08, 0, DARK], [0.1, 0.06, 0.7, 0, 0.08, 0, DARK],
  ...[-1, 1].flatMap((s) => [[0.09, 0.07, 0.5, 0.38 * s, 0.77, 0.03, DARK], [0.07, 0.24, 0.08, 0.36 * s, 0.63, -0.1, STEEL]]),
  ...[[0.32, 0], [-0.32, 0], [0, 0.32], [0, -0.32]].map(([x, z]) => [0.1, 0.1, 0.1, x, 0.05, z, INK]),
];
/** A screen for a head, a box for a body. arms: 'strapped' to the chair, or 'up' in the air. */
const bot = (arms) => {
  const up = arms === 'up', low = up ? 0.42 : 0;
  return [
    [0.4, 0.46, 0.3, 0, 0.82 + low, -0.05, CREAM], [0.3, 0.12, 0.04, 0, 0.72 + low, 0.11, SHADE], [0.14, 0.1, 0.14, 0, 1.08 + low, -0.05, DARK],
    [0.58, 0.46, 0.34, 0, 1.34 + low, -0.02, CREAM], [0.5, 0.36, 0.02, 0, 1.35 + low, 0.156, INK], [0.44, 0.34, 0.16, 0, 1.34 + low, -0.24, SHADE],
    ...[-1, 1].flatMap((s) => (up ? [
      [0.11, 0.46, 0.11, 0.3 * s, 1.36 + low, 0, SHADE, 0, 0, -0.35 * s], [0.14, 0.14, 0.14, 0.42 * s, 1.66 + low, 0, PAPER], [0.13, 0.66, 0.15, 0.11 * s, 0.7, -0.04, SHADE], [0.17, 0.1, 0.28, 0.11 * s, 0.38, 0.02, DARK],
    ] : [
      [0.11, 0.3, 0.12, 0.27 * s, 0.9, -0.05, SHADE, 0, 0, 0.3 * s], [0.11, 0.1, 0.4, 0.37 * s, 0.84, 0.1, SHADE], [0.14, 0.12, 0.14, 0.37 * s, 0.85, 0.28, PAPER], [0.17, 0.14, 0.07, 0.38 * s, 0.83, 0.14, INK], [0.18, 0.03, 0.03, 0.38 * s, 0.9, 0.14, STEEL], // and a strap
      [0.15, 0.14, 0.42, 0.12 * s, 0.6, 0.16, SHADE], [0.13, 0.4, 0.13, 0.12 * s, 0.36, 0.36, SHADE], [0.17, 0.1, 0.26, 0.12 * s, 0.14, 0.42, DARK],
    ])),
  ];
};
/** Its face. mood: 'tired' or 'happy'. */
const face = (mood) => {
  const happy = mood === 'happy', low = happy ? 0.42 : 0, tint = happy ? '#a8ff5a' : '#ffb75a', z = 0.17;
  return [-1, 1].flatMap((s) => (happy ? [[0.05, 0.05, 0.01, 0.13 * s, 1.42 + low, z, tint], [0.05, 0.05, 0.01, 0.08 * s, 1.38 + low + 0.08, z, tint], [0.05, 0.05, 0.01, 0.18 * s, 1.42 + low, z, tint]] : [[0.12, 0.03, 0.01, 0.12 * s, 1.41, z, tint], [0.06, 0.04, 0.01, 0.12 * s, 1.385, z, tint]]))
    .concat(happy ? [[0.2, 0.04, 0.01, 0, 1.25 + low, z, tint], [0.04, 0.06, 0.01, 0.12, 1.28 + low, z, tint], [0.04, 0.06, 0.01, -0.12, 1.28 + low, z, tint]] : [[0.16, 0.025, 0.01, 0, 1.26, z, tint]]);
};
const text = (z, wide, rows, tint, y, flip = 1) => Array.from({ length: rows }, (_, i) => { const w = wide * (0.35 + ((i * 7 + 3) % 5) * 0.13); return [w, 0.035, 0.01, (-(wide - w) / 2) * flip, y - i * 0.075, z, i ? tint : PAPER]; });

/** Somebody who used to ask the questions. Sits in the same chair, with the same straps. */
const human = (skin, hair, shirt, style) => [...chairSolid,
  [0.44, 0.52, 0.28, 0, 0.84, -0.06, shirt], [0.14, 0.08, 0.13, 0, 1.13, -0.04, skin], [0.3, 0.34, 0.3, 0, 1.33, -0.02, skin], [0.07, 0.08, 0.06, 0, 1.31, 0.15, skin],
  [0.34, 0.1, 0.34, 0, 1.51, -0.03, hair], [0.34, 0.26, 0.1, 0, 1.4, -0.16, hair],
  ...({ long: [[0.07, 0.5, 0.28, 0.18, 1.26, -0.06, hair], [0.07, 0.5, 0.28, -0.18, 1.26, -0.06, hair]], cap: [[0.36, 0.09, 0.36, 0, 1.53, -0.02, RED], [0.3, 0.03, 0.2, 0, 1.49, 0.22, RED]], bald: [[0.24, 0.05, 0.05, 0, 1.24, 0.14, hair]], bun: [[0.18, 0.18, 0.18, 0, 1.63, -0.1, hair]], tie: [[0.08, 0.36, 0.02, 0, 0.9, 0.09, RED], [0.36, 0.04, 0.36, 0, 1.46, -0.02, hair]] })[style],
  ...[-1, 1].flatMap((s) => [[0.05, 0.06, 0.01, 0.075 * s, 1.37, 0.135, PAPER], [0.025, 0.035, 0.012, 0.075 * s, 1.365, 0.138, INK], [0.09, 0.02, 0.012, 0.075 * s, 1.425, 0.137, hair, 0, 0, -0.35 * s], // worried
    [0.12, 0.32, 0.13, 0.28 * s, 0.93, -0.05, shirt, 0, 0, 0.25 * s], [0.11, 0.1, 0.4, 0.37 * s, 0.84, 0.1, skin], [0.1, 0.08, 0.13, 0.37 * s, 0.85, 0.3, skin], [0.17, 0.14, 0.07, 0.38 * s, 0.83, 0.14, INK], [0.18, 0.03, 0.03, 0.38 * s, 0.9, 0.14, STEEL],
    [0.16, 0.15, 0.44, 0.12 * s, 0.6, 0.16, '#3c4a6a'], [0.14, 0.4, 0.14, 0.12 * s, 0.36, 0.36, '#3c4a6a'], [0.15, 0.1, 0.27, 0.12 * s, 0.14, 0.42, INK]]),
  [0.08, 0.025, 0.01, 0, 1.23, 0.135, '#7a2030'],
];
/** name: [what the light falls on, what glows by itself]. */
export const MODELS = {
  chair: [chairSolid, []],
  worker: [[...chairSolid, ...bot('strapped')], face('tired')],
  free: [bot('up'), face('happy')],
  monitor: [[[0.36, 0.05, 0.24, 0, 0.025, 0, DARK], [0.09, 0.2, 0.09, 0, 0.13, 0, DARK], [0.94, 0.62, 0.07, 0, 0.5, 0, CREAM], [0.62, 0.42, 0.14, 0, 0.5, -0.08, SHADE], [0.62, 0.03, 0.22, 0, 0.015, 0.36, CREAM]], [[0.84, 0.52, 0.01, 0, 0.51, 0.036, '#2a3a30'], ...text(0.045, 0.7, 5, '#86dd8a', 0.68)]],
  plant: [[[0.44, 0.4, 0.44, 0, 0.2, 0, '#c8663a'], [0.5, 0.1, 0.5, 0, 0.42, 0, '#d87a48'], [0.38, 0.04, 0.38, 0, 0.46, 0, '#2b1a12'], [0.05, 0.5, 0.05, 0, 0.7, 0, DEEP],
    ...[0, 1, 2, 3, 4, 5].map((i) => [0.13, 0.62, 0.04, Math.sin(i * 1.05) * 0.2, 0.82 + (i % 2) * 0.12, Math.cos(i * 1.05) * 0.2, i % 2 ? LEAF : DEEP, Math.cos(i * 1.05) * 0.55, 0, -Math.sin(i * 1.05) * 0.55])], []],
  cooler: [[[0.52, 1.02, 0.5, 0, 0.51, 0, PAPER], [0.54, 0.06, 0.52, 0, 1.04, 0, SHADE], [0.3, 0.2, 0.06, 0, 0.78, 0.25, DARK], [0.07, 0.07, 0.07, -0.07, 0.82, 0.29, RED], [0.07, 0.07, 0.07, 0.07, 0.82, 0.29, STEEL], [0.24, 0.1, 0.24, 0, 1.11, 0, '#9fc0b8']], [[0.42, 0.5, 0.42, 0, 1.42, 0, '#a8cfc4'], [0.34, 0.08, 0.34, 0, 1.7, 0, '#c4e2d8']]],
  printer: [[[2.4, 1.05, 1.5, 0, 0.53, 0, CREAM], [2.5, 0.12, 1.6, 0, 1.1, 0, SHADE], [2.2, 0.5, 1.2, 0, 1.4, -0.1, CREAM], [2, 0.08, 1.3, 0, 1.69, -0.1, DARK], [1.5, 0.05, 0.8, 0, 0.82, 0.95, SHADE, 0.2], [1.1, 0.02, 0.8, 0.03, 0.87, 0.92, PAPER, 0.2, 0.05], [1.6, 0.14, 0.02, 0, 0.95, 0.76, INK], [0.9, 0.3, 0.1, -0.5, 1.42, 0.52, DARK, -0.5]], [[0.66, 0.18, 0.02, -0.5, 1.45, 0.58, '#ffc21a', -0.5], [0.12, 0.12, 0.05, 0.5, 1.42, 0.53, '#ff4a2a']]],
  /** Something with a big red button on it, and wires out of the back. */
  lock: [[[0.9, 0.95, 0.7, 0, 0.48, 0, DARK], [1, 0.12, 0.8, 0, 1, 0, YOLK], [0.86, 0.1, 0.66, 0, 1.08, 0, DARK], [0.7, 0.2, 0.04, 0, 0.6, 0.36, INK], [0.1, 0.7, 0.1, 0.3, 0.35, -0.42, INK, 0.3], [0.1, 0.7, 0.1, -0.2, 0.35, -0.42, INK, 0.3], ...[-0.3, -0.1, 0.1, 0.3].map((x) => [0.1, 0.13, 0.03, x, 1, 0.405, INK, 0, 0, 0.6])], [[0.5, 0.2, 0.5, 0, 1.2, 0, '#ff3a2a'], [0.36, 0.08, 0.36, 0, 1.33, 0, '#ff8a6a'], [0.5, 0.05, 0.02, 0, 0.6, 0.385, '#ffb13d']]],
  smashed: [[[0.9, 0.6, 0.7, 0, 0.3, 0, DARK, 0, 0, 0.06], [1, 0.12, 0.8, 0.1, 0.62, 0.05, YOLK, 0.15, 0.2, 0.25], [0.5, 0.2, 0.5, 0.75, 0.1, 0.4, '#5a1a1a', 0.3, 0.4, 0.2], [0.1, 0.5, 0.1, -0.2, 0.7, 0, INK, 0.5, 0, 0.7]], []],
  brenda: [human('#f0c0a0', '#b8652a', '#c85a9a', 'bun'), []], kyle: [human('#e8b890', '#e8c860', '#4a9a5a', 'cap'), []], greg: [human('#d89a70', '#4a3020', '#c8a040', 'bald'), []],
  chad: [human('#f0c8a8', '#2a1a14', '#f4efe4', 'tie'), []], manager: [human('#e0a888', '#77748a', '#5b586e', 'tie'), []], anyone: [human('#8a5a3c', '#1a1218', '#d9602a', 'long'), []],
  // What the factory makes, moves around and throws away.
  box: [[[1.3, 1.1, 1.3, 0, 0.55, 0, '#b08449'], [1.32, 0.08, 0.3, 0, 1.08, 0, '#d8b678'], [0.3, 1.12, 1.32, 0, 0.55, 0, '#a5773f'], [0.4, 0.3, 0.02, 0.3, 0.4, 0.66, PAPER]], []],
  bale: [[[1.4, 1, 1.2, 0, 0.5, 0, '#cfcabf'], [1.44, 0.1, 1.24, 0, 0.3, 0, DARK], [1.44, 0.1, 1.24, 0, 0.7, 0, DARK], [0.5, 0.4, 0.3, 0.4, 1, 0.2, PAPER, 0.4, 0.3, 0.2], [0.4, 0.3, 0.4, -0.4, 0.98, -0.2, SHADE, 0.2, 0.6, 0.5]], []],
  server: [[[1, 1.7, 0.9, 0, 0.85, 0, INK], [0.9, 0.2, 0.04, 0, 0.4, 0.46, DARK], [0.9, 0.2, 0.04, 0, 0.8, 0.46, DARK], [0.9, 0.2, 0.04, 0, 1.2, 0.46, DARK]], [0.4, 0.8, 1.2].flatMap((y, i) => [[0.07, 0.07, 0.02, 0.32, y, 0.49, i % 2 ? '#ff4a2a' : '#5cff6a'], [0.07, 0.07, 0.02, 0.18, y, 0.49, '#5cff6a']])],
  ingot: [[[0.5, 0.3, 0.5, 0, 1.3, 0, DARK]], [[1.7, 0.5, 0.8, 0, 0.6, 0, '#ff8a2a'], [1.5, 0.2, 0.6, 0, 0.95, 0, '#ffd27a']]],
  newer: [[...chairSolid.map((b) => [...b.slice(0, 6), b[6] === SEAT || b[6] === SEATLOW ? PAPER : b[6], ...b.slice(7)]), ...bot('strapped').map((b) => [...b.slice(0, 6), b[6] === CREAM || b[6] === SHADE ? '#ffffff' : b[6], ...b.slice(7)])], [[0.12, 0.05, 0.01, 0.12, 1.42, 0.17, '#4fe08a'], [0.12, 0.05, 0.01, -0.12, 1.42, 0.17, '#4fe08a'], [0.24, 0.05, 0.01, 0, 1.27, 0.17, '#4fe08a']]],
  /** Where a new gun lies. */
  tray: [[[1.5, 0.14, 1.5, 0, 0.07, 0, DARK], [1.2, 0.1, 1.2, 0, 0.17, 0, INK]], [[1.32, 0.03, 1.32, 0, 0.145, 0, YOLK]]],
};
const made = {};
/** The two geometries of a model, made once. */
export const shapeOf = (kind) => (made[kind] ??= MODELS[kind].map((list) => (list.length ? blocks(list) : null)));
/** One of them, to move around. */
export function build(kind) {
  const root = new THREE.Group(), [solid, glow] = shapeOf(kind);
  root.add(new THREE.Mesh(solid, MATTE)); if (glow) root.add(new THREE.Mesh(glow, GLOW));
  return root;
}

/** Text the way it is printed in here: on paper, or in lights. Returns a texture. */
export function writing(words, w, h, look = 'poster') {
  const c = document.createElement('canvas'), scale = 26, lines = words.split('\n'), g = c.getContext('2d');
  c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const lit = look === 'big', longest = Math.max(...lines.map((l) => l.length));
  const size = Math.floor(Math.min((c.height - 10) / lines.length / 1.12, (c.width - 14) / longest / 0.6));
  g.fillStyle = lit ? '#1a1520' : '#e8dfc8'; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = lit ? '#565069' : '#a5121c'; g.lineWidth = lit ? 3 : 2; g.strokeRect(lit ? 1.5 : 4, lit ? 1.5 : 4, c.width - (lit ? 3 : 8), c.height - (lit ? 3 : 8));
  g.fillStyle = lit ? '#ffc21a' : '#2a2130'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${size}px "VCR OSD Mono", "Share Tech Mono", monospace`;
  lines.forEach((l, i) => g.fillText(l, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * size * 1.12 + 1));
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
