// The kit every character is made with. A Sculpt is a set of joints with angular, tapered
// parts on them; each joint ends up as one mesh, so a detailed figure stays cheap to draw.
// Surfaces are painted with a small pixel texture made here, and every panel gets a worn
// bright edge and a dark one, like the tiles in assets/tiles.png.
import * as THREE from 'three';
import { makeRng } from './rng.js';

const CELL = 64;
const CELLS = ['armour', 'ribbed', 'sinew', 'bone', 'plain', 'hazard', 'cloth', 'scorched'];
const noShade = [1, 1];

// ---------- Paint ----------
let atlas = null;
/** One strip of 64x64 greyscale paints. Alpha says where a lava-born body cracks open. */
function paint() {
  if (atlas) return atlas;
  const w = CELL * CELLS.length, data = new Uint8Array(w * CELL * 4), rng = makeRng('paint');
  const random = () => rng.next();
  const cracks = Array.from({ length: 13 }, () => [random() * CELL, random() * CELL]);
  const wrap = (d) => Math.min(Math.abs(d), CELL - Math.abs(d));
  const strands = Array.from({ length: CELL }, () => random());
  const marks = { armour: [], bone: [], scorched: [] };
  for (const [name, count] of [['armour', 9], ['bone', 7], ['scorched', 26]]) {
    for (let i = 0; i < count; i++) marks[name].push([random() * CELL, random() * CELL, 2 + random() * 7, random() < 0.5 ? 1 : -1]);
  }
  const scratch = (name, x, y) => marks[name].some(([mx, my, len, lean]) => x - mx >= 0 && x - mx < len && Math.floor(y - my) === Math.floor((x - mx) * 0.5) * lean);
  const looks = {
    armour(x, y) {
      let v = 0.8 + (random() - 0.5) * 0.07 + (random() < 0.02 ? -0.12 : 0);
      if (y % 21 === 0 || (x % 27 === 0 && y % 42 < 21)) v = 0.42;       // panel gaps
      else if (y % 21 === 20 || (x % 27 === 1 && y % 42 < 21)) v = 0.95; // and their lit lips
      if (x % 27 === 4 && y % 21 === 4) v = 0.4;                         // rivets
      return scratch('armour', x, y) ? 1 : v;
    },
    ribbed: (x, y) => [0.34, 0.72, 0.9, 0.6][y % 4] + (random() - 0.5) * 0.08 - (x % 16 === 0 ? 0.2 : 0),
    sinew: (x, y) => 0.45 + 0.5 * strands[(x + Math.round(Math.sin(y * 0.16) * 1.6) + CELL) % CELL] + (random() - 0.5) * 0.12,
    bone(x, y) {
      const v = 0.88 + (random() - 0.5) * 0.08 - (random() < 0.03 ? 0.14 : 0);
      return scratch('bone', x, y) ? 0.6 : v;
    },
    plain: () => 0.92 + (random() - 0.5) * 0.08,
    hazard: (x, y) => ((x + y) % 16 < 8 ? 0.98 : 0.13) + (random() - 0.5) * 0.06,
    cloth: (x, y) => 0.74 + ((x + y) % 2 ? 0.08 : -0.05) - (strands[x] > 0.8 ? 0.2 : 0) + (random() - 0.5) * 0.08,
    scorched(x, y) {
      const v = 0.7 + (random() - 0.5) * 0.2 - (Math.sin(x * 0.31) * Math.sin(y * 0.23) > 0.45 ? 0.24 : 0);
      return scratch('scorched', x, y) ? 1 : y % 21 === 0 ? 0.36 : v;
    },
  };
  CELLS.forEach((name, n) => {
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
      const i = (y * w + n * CELL + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = Math.max(0, Math.min(1, looks[name](x, y))) * 255;
      const near = cracks.map(([cx, cy]) => Math.hypot(wrap(cx - x), wrap(cy - y))).sort((a, b) => a - b);
      data[i + 3] = near[1] - near[0] < 1.3 ? 255 : 0;
    }
  });
  atlas = new THREE.DataTexture(data, w, CELL);
  atlas.magFilter = atlas.minFilter = THREE.NearestFilter;
  atlas.needsUpdate = true;
  return atlas;
}

/**
 * The paint for one figure. Set userData.flash (0 to 1) to make it light up when hit.
 * clear: parts closer to your eyes than this many metres dissolve, so nobody can blind you.
 * lava: cracked open, with light coming out. crack: its colour. burnt: how black that turns the rest. whole: how much of it never cracked. lit: how well it can be seen in the dark.
 */
export function skin({ lava = false, rim = '#6a5a90', clear = 1, crack = '#ff7e24', burnt = 1, whole = 0, lit = 0 } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  const own = { paint: { value: paint() }, flash: { value: 0 }, lava: { value: +lava }, rim: { value: new THREE.Color(lava && rim === '#6a5a90' ? '#7a1804' : rim) }, crack: { value: new THREE.Color(crack) }, pulse: { value: 1 }, solid: { value: 1 }, bleach: { value: 0 }, burnt: { value: burnt }, whole: { value: whole }, clear: { value: clear }, lit: { value: lit } };
  m.userData = { flash: own.flash, pulse: own.pulse, solid: own.solid, bleach: own.bleach }; // solid: 1 is all there, near 0 almost see-through
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 px; attribute vec4 cell; attribute float glow; varying vec2 vPx; varying vec4 vCell; varying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPx = px; vCell = cell; vGlow = glow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D paint; uniform float flash, lava, pulse, solid, clear, burnt, whole, bleach, lit; uniform vec3 rim, crack; varying vec2 vPx; varying vec4 vCell; varying float vGlow; float cracked;')
      .replace('#include <color_fragment>', `
        if (vViewPosition.z < clear) { // a checkerboard of holes, denser the closer it is
          vec2 q = mod(gl_FragCoord.xy, 2.);
          float order = floor(q.x) * 2. + floor(q.y) * 3. - floor(q.x) * floor(q.y) * 4.;
          if ((order + 1.) / 4. > (vViewPosition.z / clear - .35) * 1.7) discard;
        }
        if (solid < 1. && fract(floor(gl_FragCoord.x) * .3125 + floor(gl_FragCoord.y) * .1875) + vGlow >= solid + vGlow * 2. * step(.01, vGlow)) discard; // what glows stays
        vec2 spot = floor(vPx), size = floor(abs(vCell.xy) + .5);
        vec4 t = texture2D(paint, (mod(floor(vCell.zw + .5) + spot, ${CELL}.) + vec2(floor((vCell.z + .1) / ${CELL}.) * ${CELL}., 0.) + .5) / vec2(${CELL * CELLS.length}., ${CELL}.));
        float worn = t.r;
        if (vCell.x > 5. && vCell.y > 5. && vGlow < .01) { // a lit edge at the top, a dark one at the bottom
          if (spot.y >= size.y - 1.) worn = min(1.25, worn + .4); else if (spot.y < 1.) worn *= .5;
          else if (spot.x < 1.) worn = min(1.1, worn + .16); else if (spot.x >= size.x - 1.) worn *= .72;
        }
        cracked = lava * step(.5, t.a) * step(vGlow, .01) * step(whole, fract(sin(dot(floor((spot + vCell.zw) / 11.), vec2(12.99, 78.23))) * 437.58));
        diffuseColor.rgb *= vColor.rgb * worn * worn;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .7, .52) * (.12 + 1.5 * dot(diffuseColor.rgb, vec3(.4, .5, .3))), bleach);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.4, .26, .26) + vec3(.012, .004, .004), lava * burnt * step(vGlow, .01));`)
      .replace('#include <emissivemap_fragment>', `
        float facing = 1. - abs(dot(normal, normalize(vViewPosition)));
        totalEmissiveRadiance += rim * facing * facing * facing * .5 + diffuseColor.rgb * lit;
        totalEmissiveRadiance += mix(mix(vColor.rgb, crack, lava), vec3(.27, .8, 1.), bleach) * vGlow * pulse * (.8 + .3 * worn);
        totalEmissiveRadiance += crack * cracked * 1.1 + vec3(flash);`);
  };
  m.customProgramCacheKey = () => 'sculpt';
  return m;
}

// ---------- Shapes ----------
/** Cross-sections to stretch along a part, from -1 to 1. Front is +z. */
export const SECTION = {
  slabbed: [[1, 0.55], [0.55, 1], [-0.55, 1], [-1, 0.55], [-1, -0.55], [-0.55, -1], [0.55, -1], [1, -0.55]],
  round: Array.from({ length: 7 }, (_, i) => [Math.sin((i / 7) * Math.PI * 2), Math.cos((i / 7) * Math.PI * 2)]),
  square: [[1, 1], [-1, 1], [-1, -1], [1, -1]],
  keel: [[0, 1], [-0.75, 0.45], [-1, -0.35], [-0.5, -1], [0.5, -1], [1, -0.35], [0.75, 0.45]], // comes to a point in front
  edge: [[0, 1], [-1, 0], [0, -1], [1, 0]],                                                   // a blade
};
const turned = (outline) => { // always the same way round, whichever way it was written
  let area = 0;
  outline.forEach(([x, z], i) => { const [a, b] = outline[(i + 1) % outline.length]; area += x * b - a * z; });
  return area < 0 ? outline : outline.slice().reverse();
};
const UP = new THREE.Vector3(0, 1, 0);

export class Sculpt {
  /** density: texture pixels per metre */
  constructor(density = 40) { this.density = density; this.joints = []; this.flip = 1; this.rng = makeRng('sculpt'); }
  /** Parts added from here on belong to this joint. rest: its turn when nothing moves it. */
  joint(name, parent, at, rest = [0, 0, 0]) {
    this.now = { name, parent, at, rest, px: [], position: [], normal: [], color: [], cell: [], glow: [] };
    this.joints.push(this.now);
    return this;
  }
  /** Does the same for both sides. side is 1 or -1, and everything made for -1 is mirrored. */
  both(make) { for (const side of [1, -1]) { this.flip = side; make(side, side > 0 ? 'L' : 'R'); } this.flip = 1; return this; }

  /**
   * Skins a row of cross-sections. rings: [[along, width, depth, shift x, shift z], ...]
   * how: { at, turn, section, tint, cell, glow, shade: [low end, high end], cap }
   */
  loft(rings, how = {}) {
    const outline = turned(how.section ?? SECTION.slabbed);
    if (rings[0][0] > rings.at(-1)[0]) rings = rings.slice().reverse();
    this.skinned(rings.map(([y, w, d, x = 0, z = 0]) => outline.map(([a, b]) => new THREE.Vector3(x + (a * w) / 2, y, z + (b * d) / 2))), how, how.matrix);
    return this;
  }
  /** A loft from one point to another. rings run from 0 to 1. */
  limb(from, to, rings, how = {}) {
    const a = new THREE.Vector3(...from), dir = new THREE.Vector3(...to).sub(a), length = dir.length();
    const y = dir.normalize(), front = Math.abs(y.z) > 0.95 ? new THREE.Vector3(0, y.z > 0 ? 1 : -1, 0) : new THREE.Vector3(0, 0, 1);
    const x = new THREE.Vector3().crossVectors(y, front).normalize(), z = new THREE.Vector3().crossVectors(x, y);
    const matrix = new THREE.Matrix4().makeBasis(x, y, z).setPosition(a);
    return this.loft(rings.map(([t, ...rest]) => [t * length, ...rest]), { ...how, matrix });
  }
  /** A thick plate cut to an outline of [x, y], facing +z. bevel: how far the face steps in; peak: how far it bulges. */
  slab(outline, thick, how = {}) {
    const { bevel = 0.12, peak = 0, bend = 0 } = how;
    const cx = outline.reduce((s, p) => s + p[0], 0) / outline.length, cy = outline.reduce((s, p) => s + p[1], 0) / outline.length;
    const ring = (z, k) => turned(outline.map(([x, y]) => [cx + (x - cx) * k, -(cy + (y - cy) * k)])).map(([x, y]) => new THREE.Vector3(x, z - bend * x * x, y));
    const matrix = this.placed(how).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
    this.skinned([ring(-thick / 2, 1 - bevel * 0.5), ring(thick / 6, 1), ring(thick / 2, 1 - bevel)], how, matrix, peak);
    return this;
  }
  box(size, how = {}) { return this.loft([[-size[1] / 2, size[0], size[2]], [size[1] / 2, size[0], size[2]]], { section: SECTION.square, ...how }); }

  /** tip: an extra turn about x before the others. */
  placed({ at = [0, 0, 0], turn = [0, 0, 0], tip = 0 }) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1));
    return tip ? m.multiply(new THREE.Matrix4().makeRotationX(tip)) : m;
  }
  skinned(rings, how, matrix = this.placed(how), peak = 0) {
    const { shade = noShade, cap = true } = how, last = rings.length - 1, n = rings[0].length;
    for (const ring of rings) for (const p of ring) p.applyMatrix4(matrix);
    const light = (r) => shade[0] + (shade[1] - shade[0]) * (r / last);
    for (let r = 0; r < last; r++) for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      this.face([rings[r][i], rings[r][k], rings[r + 1][k], rings[r + 1][i]], how, [light(r), light(r), light(r + 1), light(r + 1)], true);
    }
    if (!cap) return;
    const out = UP.clone().transformDirection(matrix);
    for (const [r, dir] of [[0, -1], [last, 1]]) {
      const ring = rings[r], middle = ring.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / n).addScaledVector(out, dir > 0 ? peak : 0);
      for (let i = 0; i < n; i++) {
        const a = ring[i], b = ring[(i + 1) % n];
        this.face(dir > 0 ? [a, b, middle] : [b, a, middle], how, [light(r), light(r), light(r)], false);
      }
    }
  }
  /** corners run anticlockwise seen from outside; the first two are the bottom edge. */
  face(corners, { tint = '#fff', cell = 'armour', glow = 0 }, light, edged) {
    const normal = new THREE.Vector3().crossVectors(corners[1].clone().sub(corners[0]), corners.at(-1).clone().sub(corners[0]));
    if (corners.length === 4) normal.add(new THREE.Vector3().crossVectors(corners[3].clone().sub(corners[2]), corners[1].clone().sub(corners[2])));
    if (normal.lengthSq() < 1e-12) return;
    normal.normalize();
    const j = this.now, D = this.density, colour = new THREE.Color(tint);
    const wide = Math.max(corners[0].distanceTo(corners[1]), corners[3]?.distanceTo(corners[2]) ?? 0) * D;
    const across = corners[1].clone().sub(corners[0]).normalize(), up = new THREE.Vector3().crossVectors(normal, across);
    const tall = (corners.length === 4 ? (corners[0].distanceTo(corners[3]) + corners[1].distanceTo(corners[2])) / 2 : corners[2].clone().sub(corners[0]).dot(up)) * D;
    const px = corners.length === 4 ? [[0, 0], [wide, 0], [wide, tall], [0, tall]] : corners.map((p) => { const v = p.clone().sub(corners[0]); return [v.dot(across) * D, v.dot(up) * D]; });
    const from = [CELLS.indexOf(cell) * CELL + Math.floor(this.rng.next() * CELL), Math.floor(this.rng.next() * CELL)];
    const under = 0.82 + 0.18 * normal.y; // a little darkness baked in underneath
    const order = corners.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2];
    if (this.flip < 0) order.reverse();
    for (const i of order) {
      const p = corners[i], l = light[i] * (glow ? 1 : under);
      j.position.push(p.x * this.flip, p.y, p.z);
      j.normal.push(normal.x * this.flip, normal.y, normal.z);
      j.color.push(colour.r * l, colour.g * l, colour.b * l);
      j.px.push(...px[i]);
      j.cell.push(edged ? Math.max(1, wide) : 0, edged ? Math.max(1, tall) : 0, ...from);
      j.glow.push(glow);
    }
  }
  /** Finishes the figure. Call the result to get a copy: { root, joints: { name: Group } }. */
  finish() {
    const parts = this.joints.map(({ name, parent, at, rest, ...data }) => {
      let geometry = null;
      if (data.position.length) {
        geometry = new THREE.BufferGeometry();
        for (const [key, size] of [['position', 3], ['normal', 3], ['color', 3], ['px', 2], ['cell', 4], ['glow', 1]]) geometry.setAttribute(key, new THREE.Float32BufferAttribute(data[key], size));
      }
      return { name, parent, at, rest, geometry };
    });
    return (material) => {
      const root = new THREE.Group(), joints = {};
      for (const { name, parent, at, rest, geometry } of parts) {
        const g = joints[name] = geometry ? new THREE.Mesh(geometry, material) : new THREE.Group();
        g.position.set(...at); g.rotation.set(...rest);
        g.userData.rest = rest; g.userData.at = at;
        (joints[parent] ?? root).add(g);
      }
      return { root, joints, material };
    };
  }
}

// ---------- Moving ----------
/** Turns a joint away from its rest pose. */
export function bend(joint, x = 0, y = 0, z = 0) { const r = joint.userData.rest; joint.rotation.set(r[0] + x, r[1] + y, r[2] + z); }

const DOWN = new THREE.Vector3(0, -1, 0);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion();
/**
 * Bends a two-part limb so its end reaches `target` (in the space of the upper part's parent).
 * Both parts must hang straight down (-y) from their joints. pole: which way the elbow points.
 */
export function reach(upper, lower, lengths, target, pole) {
  const [a, b] = lengths;
  const to = v1.copy(target).sub(upper.position), far = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, to.length()));
  to.normalize();
  const side = v2.copy(pole).addScaledVector(to, -v2.copy(pole).dot(to)).normalize();
  const c = (a * a + far * far - b * b) / (2 * a * far), s = Math.sqrt(Math.max(0, 1 - c * c));
  const elbow = v3.copy(to).multiplyScalar(c).addScaledVector(side, s); // direction of the upper part
  upper.quaternion.setFromUnitVectors(DOWN, elbow);
  const rest = to.multiplyScalar(far).addScaledVector(elbow, -a).normalize();
  lower.quaternion.setFromUnitVectors(DOWN, rest.applyQuaternion(q1.copy(upper.quaternion).invert()));
}
