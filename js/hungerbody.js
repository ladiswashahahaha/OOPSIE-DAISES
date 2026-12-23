// The Hunger's body: skin over ribs, a mouth that never stopped tearing, and everything that ought to be inside him
// hanging out where legs should be. It isn't put together from plates like the others but one smooth, wet skin, with a
// light of its own that falls on it from above and is gone a few metres further down. Looks only: see hunger.js.
import * as THREE from 'three';
import { reach } from './sculpt.js';

export const ARM = [3.2, 4];                      // shoulder to elbow, elbow to wrist
export const SHOULDER = [1.12, 3.05, -0.05];
const ROWS = 170, ROUND = 120, TOP = 6.5, LOW = -0.75, NAPE = new THREE.Vector3(0, 3.75, -0.12); // where his head turns
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const bump = (x, y, w, h) => Math.exp(-((x / w) ** 2) - (y / h) ** 2);
/** A number from a row of [at, value] pairs, eased in between. */
const along = (row, y) => { for (let i = 1; i < row.length; i++) if (y <= row[i][0]) return mix(row[i - 1][1], row[i][1], smooth(row[i - 1][0], row[i][0], y)); return row.at(-1)[1]; };
const noise = (x, y) => Math.sin(x * 3.1 + Math.sin(y * 2.3) * 1.7) * Math.sin(y * 2.7 + Math.sin(x * 1.9) * 1.3);

const WIDE = [[-0.75, 0.3], [-0.2, 0.5], [0.25, 0.86], [0.9, 0.98], [1.9, 1.06], [2.6, 1.14], [3.05, 1.12], [3.4, 0.74], [3.8, 0.47], [4.1, 0.6], [4.45, 0.82], [4.9, 0.8], [5.3, 0.77], [5.65, 0.86], [5.95, 0.82], [6.2, 0.64], [6.38, 0.4], [6.46, 0.22], [6.5, 0]];
const DEEP = [[-0.75, 0.26], [-0.2, 0.36], [0.25, 0.56], [1.2, 0.68], [2.4, 0.66], [3.05, 0.5], [3.4, 0.46], [3.8, 0.42], [4.2, 0.62], [4.8, 0.8], [5.4, 0.9], [5.8, 0.94], [6.1, 0.76], [6.34, 0.46], [6.45, 0.24], [6.5, 0]];
/** Half as wide as the tear at height y: the mouth on top, and then on down his neck and chest. open: 0 as it hangs, 1 torn all the way. */
function tear(y, open) {
  const top = 5.12 + 0.1 * open;
  if (y > top) return 0;
  const arch = Math.sqrt(Math.min(1, (top - y) / 0.5));
  return arch * mix(along([[-0.75, 0.26], [0.2, 0.2], [1.4, 0.12], [2.8, 0.085], [3.5, 0.13], [3.95, 0.24], [4.45, 0.66], [4.8, 0.74]], y), along([[-0.75, 0.3], [0.2, 0.5], [1.4, 0.72], [2.6, 0.66], [3.3, 0.45], [3.8, 0.42], [4.4, 0.74], [4.8, 0.78]], y), open);
}
const SKIN = [0.86, 0.66, 0.47], RAW = [0.6, 0.13, 0.085], MEAT = [0.3, 0.022, 0.018], INSIDE = [0.05, 0.004, 0.005];
const blend = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
/** One spot of him. a: the angle round his middle, 0 in front. Returns [x, z, colour, how wet]. */
function flesh(a, y, open) {
  const s = Math.sin(a), c = Math.cos(a), w = along(WIDE, y), d = along(DEEP, y), front = smooth(-0.1, 0.35, c);
  let x = s * w, z = c * d, out = 0;
  const ax = Math.abs(x), half = tear(y, open), lip = half > 0 ? ax - half : 9, chest = smooth(0.2, 0.7, y) * smooth(3.05, 2.6, y), head = smooth(4.1, 4.6, y);
  // Ribs, sloping down to the sides, with nothing between them.
  const turn = (y + ax * 0.42) / 0.4, ridge = 0.5 + 0.5 * Math.cos(turn * Math.PI * 2), rib = chest * smooth(0.02, 0.24, lip) * (0.35 + 0.65 * front);
  out += rib * (ridge ** 0.7 * 0.15 - 0.09);
  out += 0.09 * bump(ax - 0.62, y - 3.16, 0.4, 0.09) * front;                                             // collarbones
  out -= 0.15 * bump(ax - 0.3, y - 3.4, 0.2, 0.16) * front;
  const back = smooth(-0.1, -0.6, c), knuckle = 0.45 + 0.55 * Math.cos(y * 15);
  out += back * smooth(4.7, 4, y) * (0.15 * knuckle * bump(x, 0, 0.13, 1) - 0.07 * bump(ax - 0.27, 0, 0.13, 1)); // a spine
  out += back * 0.16 * bump(ax - 0.62 - (y - 2.5) * 0.18, y - 2.45, 0.24, 0.55);                                    // and shoulder blades that want out
  out += 0.05 * smooth(3.5, 3.7, y) * smooth(4.35, 4, y) * Math.cos(a * 9);                                         // cords in his neck
  // A face, if you want to call it that: smooth where eyes should be, and two holes.
  const nose = bump(ax - 0.15, y - 5.5, 0.07, 0.095) * front;
  const socket = head * front * bump(ax - 0.37, y - 5.6, 0.2, 0.17), cheek = head * smooth(-0.3, 0.3, c) * bump(ax - 0.72, y - 4.88, 0.22, 0.3);
  out += head * front * (0.05 * bump(x, y - 5.75, 0.3, 0.2) - 0.3 * nose + 0.09 * bump(ax - 0.4, y - 5.86, 0.24, 0.08) + 0.12 * bump(ax - 0.66, y - 5.3, 0.17, 0.1)) - 0.2 * socket - 0.17 * cheek;
  out += head * 0.03 * smooth(0.12, 0.02, Math.abs(noise(x * 1.1 + 4, y * 0.9 + z))) * smooth(5.4, 5.8, y); // the seams of a skull
  out += 0.13 * bump(lip - 0.1, 0, 0.1, 1) * front * smooth(-0.4, 0.4, y) * (0.55 + 0.45 * head) + 0.02 * noise(x * 2, y * 1.6) * (1 - head * 0.7);
  const hole = front * smooth(0.05, -0.07, lip) * smooth(-0.7, 0.3, y);
  x += s * out; z = mix(z + c * out, -0.1 - 0.16 * head, hole);
  // What colour that is.
  let colour = blend(SKIN, RAW, clamp(0.16 + 0.22 * noise(x * 1.4 + 2, y * 1.1) + 0.5 * smooth(1.7, -0.2, y) + 0.34 * smooth(4.7, 3.6, y) * front, 0, 0.86));
  colour = blend(colour, RAW, clamp(rib * (1 - ridge) * 0.95, 0, 1));
  const vein = smooth(0.07, 0.015, Math.abs(noise(x * 0.9 + z * 0.7 + 7, y * 0.75 + 2))) * smooth(-0.4, 0.6, y);
  colour = blend(colour, [0.3, 0.12, 0.16], 0.5 * vein); colour = blend(colour, [0.24, 0.07, 0.06], 0.85 * socket + 0.5 * cheek);
  colour = blend(colour, RAW, front * 0.95 * bump(lip - 0.05, 0, 0.16, 1) * smooth(-0.6, 0.2, y));
  colour = blend(colour, MEAT, smooth(0.07, -0.02, lip) * front);
  colour = blend(colour, INSIDE, Math.max(hole * smooth(0.02, -0.16, lip), clamp(nose * 1.7, 0, 1) * head));
  return [x, z, colour, (1 - hole * 0.92) * (0.35 + 0.65 * Math.max(bump(lip, 0, 0.3, 1) * front, smooth(1.2, -0.2, y), rib * 0.6))];
}

/** One material for all of him. key: where his light hangs, in the world. */
function wetSkin() {
  const uniforms = { key: { value: new THREE.Vector3(0, 14, 8) }, far: { value: 9 }, lamp: { value: 1 }, flash: { value: 0 }, open: { value: 0 }, beat: { value: 0 }, breath: { value: 0 }, turn: { value: new THREE.Matrix3() }, nape: { value: NAPE } };
  const vertex = (morphs) => `attribute vec3 tint; attribute float wet; ${morphs ? 'attribute vec3 to; attribute vec3 toNormal; attribute vec3 toTint; uniform float open, breath; uniform mat3 turn; uniform vec3 nape;' : ''}
    uniform float beat; varying vec3 vTint, vAt, vNormalW; varying float vWet;
    void main(){ vec3 p = position, n = normal; vTint = tint; vWet = wet; ${morphs ? 'p = mix(p, to, open); n = normalize(mix(n, toNormal, open)); vTint = mix(tint, toTint, open); p.xz *= 1. + breath * .07 * exp(-pow((p.y - 1.9) / .9, 2.)); float head = smoothstep(3.3, 4.25, p.y); p = mix(p, nape + turn * (p - nape), head); n = normalize(mix(n, turn * n, head));' : ''}
      p += n * beat * (.02 + .03 * wet); vec4 w = modelMatrix * vec4(p, 1.); vAt = w.xyz; vNormalW = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * w; }`;
  const fragment = `uniform vec3 key; uniform float far, lamp, flash; varying vec3 vTint, vAt, vNormalW; varying float vWet;
    void main(){ vec3 n = normalize(vNormalW), l = key - vAt, e = normalize(cameraPosition - vAt); float d = length(l); l /= d;
      float lit = max(0., dot(n, l) * .85 + .15), near = exp(-pow(d / far, 2.6) * 1.15), edge = pow(1. - max(0., dot(n, e)), 3.);
      vec3 h = normalize(l + e); float shine = pow(max(0., dot(n, h)), 46.) * vWet * 1.5 + pow(max(0., dot(n, h)), 9.) * vWet * .05;
      vec3 c = vTint * (lit * near * 2.5 + .012) + vec3(1., .82, .66) * shine * near * smoothstep(.05, .32, vTint.r) + vTint * vec3(1., .2, .12) * edge * near * .5;
      gl_FragColor = vec4(c * lamp * (1. + flash * 5.) + vTint * vec3(1., .35, .25) * flash, 1.);
      #include <colorspace_fragment>
    }`;
  const make = (morphs) => new THREE.ShaderMaterial({ uniforms, vertexShader: vertex(morphs), fragmentShader: fragment, side: THREE.DoubleSide });
  return { uniforms, body: make(true), rest: make(false) };
}

function shape(open) {
  const p = [], colour = [], wet = [], index = [];
  for (let r = 0; r <= ROWS; r++) for (let i = 0; i <= ROUND; i++) {
    const k = (i / ROUND) * 2 - 1, a = Math.sign(k) * Math.abs(k) ** 1.45 * Math.PI, y = mix(LOW, TOP, r / ROWS), [x, z, c, w] = flesh(a, y, open);
    p.push(x, y, z); colour.push(...c); wet.push(w);
    if (r < ROWS && i < ROUND) { const n = r * (ROUND + 1) + i; index.push(n, n + 1, n + ROUND + 2, n, n + ROUND + 2, n + ROUND + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setIndex(index); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
  g.setAttribute('tint', new THREE.Float32BufferAttribute(colour, 3)); g.setAttribute('wet', new THREE.Float32BufferAttribute(wet, 1));
  return g;
}

/** Collects smooth tubes into one geometry. */
class Tubes {
  constructor() { this.p = []; this.n = []; this.c = []; this.w = []; this.i = []; }
  /** path: [[x, y, z, radius], ...]. colour(k, a): along it, and round it. lump(k, a): how much thicker it is there. */
  add(path, colour, wet = 0.4, sides = 9, lump = null) {
    const from = this.p.length / 3, pts = path.map(([x, y, z]) => new THREE.Vector3(x, y, z)), side = new THREE.Vector3(), up = new THREE.Vector3(), d = new THREE.Vector3(), ref = new THREE.Vector3(0, 0, 1);
    pts.forEach((at, r) => {
      d.subVectors(pts[Math.min(r + 1, pts.length - 1)], pts[Math.max(0, r - 1)]).normalize(); if (Math.abs(d.z) > 0.9) ref.set(0, 1, 0); side.crossVectors(ref, d).normalize(); up.crossVectors(d, side);
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * Math.PI * 2, x = side.x * Math.cos(a) + up.x * Math.sin(a), y = side.y * Math.cos(a) + up.y * Math.sin(a), z = side.z * Math.cos(a) + up.z * Math.sin(a), rad = path[r][3] * (lump ? lump(r / (pts.length - 1), a) : 1);
        this.p.push(at.x + x * rad, at.y + y * rad, at.z + z * rad); this.n.push(x, y, z); this.c.push(...colour(r / (pts.length - 1), a)); this.w.push(wet);
        if (r < pts.length - 1 && i < sides) { const n = from + r * (sides + 1) + i; this.i.push(n, n + 1, n + sides + 2, n, n + sides + 2, n + sides + 1); }
      }
    });
    return this;
  }
  done() { const g = new THREE.BufferGeometry(); g.setIndex(this.i); for (const [k, v, s] of [['position', this.p, 3], ['normal', this.n, 3], ['tint', this.c, 3], ['wet', this.w, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s)); return g; }
}
/** Bone, sinew and skin from the joint down: thin in the middle, and a knob at both ends. */
const boneOf = (long, thick, knob) => [[0, 0.17, 0, 0.005], [0, 0.11, 0, thick * 0.8], ...Array.from({ length: 27 }, (_, i) => { const k = i / 26; return [Math.sin(k * 9) * 0.015, -k * long, 0, thick * (1 - 0.25 * Math.sin(k * Math.PI)) + knob * (bump(k, 0, 0.09, 1) + bump(k - 1, 0, 0.08, 1))]; }), [0, -long - 0.1, 0, thick * 0.8], [0, -long - 0.16, 0, 0.005]];
const limbSkin = (red) => (k, a) => blend(SKIN, RAW, clamp(red + 0.25 * noise(a * 1.5, k * 9) + 0.22 * Math.cos(a * 2), 0, 1));

/** Two bones, the cords between them, and not much else. */
const stringy = (k, a) => 1 + (0.2 * Math.cos(a * 2 + k * 1.3) + 0.13 * Math.max(0, Math.cos(a * 5 + k * 2.2)) - 0.05) * Math.sin(Math.min(1, k * 1.15) * Math.PI);
const FINGERS = 5, GUTS = 11, RINGS = 34, SIDES = 9, DROOL = 6;
export class HungerBody {
  constructor() {
    this.root = new THREE.Group(); const { uniforms, body, rest } = wetSkin(); this.skin = uniforms; const put = (geo, to = this.root, m = rest) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; to.add(o); return o; };
    this.trunk = new THREE.Group(); this.root.add(this.trunk);
    const shut = shape(0), torn = shape(1); for (const [as, k] of [['to', 'position'], ['toNormal', 'normal'], ['toTint', 'tint']]) shut.setAttribute(as, torn.getAttribute(k)); put(shut, this.trunk, body);
    this.skull = new THREE.Group(); this.skull.position.copy(NAPE); this.trunk.add(this.skull); const face = new THREE.Group(); face.position.copy(NAPE).negate(); this.skull.add(face); // what has to turn along with his head
    // Teeth, small and even like yours, further down than teeth should be. And what is left of his lips, still holding on.
    const row = (n, wide, high, z, long, down) => { const t = new Tubes(); for (let i = 0; i < n; i++) { const k = (i / (n - 1)) * 2 - 1, a = k * 1.25, x = Math.sin(a) * wide, y = down * (Math.cos(a) - 1) * high, at = z + Math.cos(a) * 0.16; t.add([[x, y, at, 0.045], [x, y - down * long * 0.6, at + 0.015, 0.05], [x * 0.98, y - down * long, at + 0.02, 0.022]], () => [0.8, 0.7, 0.5], 1, 6); } return t.done(); };
    this.upper = put(row(15, 0.44, 0.36, 0.14, 0.15, 1), face); this.upper.position.set(0, 4.72, 0); this.lower = put(row(13, 0.33, 0.24, 0.14, 0.13, -1), face); this.lower.position.set(0, 4.06, 0);
    const threads = new Tubes(); for (let i = 0; i < 17; i++) { const k = (i / 16) * 2 - 1, x = k * 0.6, top = 5.06 - 0.42 * k * k; threads.add([[x, top, 0.62 - 0.2 * k * k, 0.03], [x * 0.93, top - 0.16, 0.5, 0.012], [x * 0.8, 4.66 - 0.2 * k * k, 0.34, 0.022]], () => [0.55, 0.12, 0.08], 1, 5); }
    this.threads = put(threads.done(), face);
    this.drool = Array.from({ length: DROOL }, (_, i) => { const x = (i / (DROOL - 1) - 0.5) * 0.95, o = put(new Tubes().add([[0, 0, 0, 0.03], [0, -0.45, 0, 0.011], [0, -0.92, 0, 0.026], [0, -1, 0, 0.004]], () => [0.62, 0.42, 0.34], 1, 5).done(), face); o.position.set(x, 4.56 - x * x * 0.7, 0.56 - x * x * 0.35); return o; });
    // Somebody small is in there too, holding the door. Hands at the edges of the tear, from the inside.
    this.small = [[1, 2.35], [-1, 1.95], [1, 1.05], [-1, 0.7]].map(([side, y], n) => {
      const g = new THREE.Group(), t = new Tubes(), tone = (k) => blend([0.5, 0.36, 0.3], RAW, 0.35 + 0.5 * (1 - k));
      t.add([[-0.3 * side, -0.3, -0.42, 0.075], [-0.16 * side, -0.12, -0.12, 0.07], [-0.05 * side, 0, 0.02, 0.1]], tone, 0.9, 7);
      for (let i = 0; i < 4; i++) { const h = (i - 1.5) * 0.075, far = 0.2 - Math.abs(i - 1.3) * 0.025; t.add([[-0.04 * side, h * 0.7, 0.04, 0.045], [0.07 * side, h, 0.1, 0.036], [(0.07 + far * 0.6) * side, h * 1.15, 0.03, 0.034], [(0.07 + far) * side, h * 1.2, -0.08, 0.014]], tone, 0.9, 6); }
      put(t.done(), g); this.trunk.add(g); return { g, side, y, n };
    });
    // Arms. They are as long as he is.
    this.arms = [1, -1].map((side) => {
      const upper = new THREE.Group(), lower = new THREE.Group(), hand = new THREE.Group(); upper.position.set(SHOULDER[0] * side, SHOULDER[1], SHOULDER[2]); lower.position.y = -ARM[0]; hand.position.y = -ARM[1]; this.trunk.add(upper); upper.add(lower); lower.add(hand);
      put(new Tubes().add([[-0.35 * side, 0.12, 0, 0.3], ...boneOf(ARM[0], 0.21, 0.08)], limbSkin(0.24), 0.45, 18, stringy).done(), upper); put(new Tubes().add(boneOf(ARM[1], 0.165, 0.07), limbSkin(0.4), 0.5, 18, stringy).done(), lower);
      put(new Tubes().add([[0, 0.05, 0, 0.15], [0, -0.3, 0.02, 0.24], [0, -0.62, 0.05, 0.27], [0, -0.8, 0.06, 0.12]], limbSkin(0.42), 0.5, 16, (k, a) => 1 + 0.12 * Math.cos(a * 4) * k).done(), hand);
      const fingers = Array.from({ length: FINGERS }, (_, i) => {
        const thumb = i === FINGERS - 1, f = new THREE.Group(), tip = new THREE.Group(), long = thumb ? 0.62 : [0.9, 1.08, 1.02, 0.84][i]; f.position.set(thumb ? 0.22 * side : (i - 1.5) * 0.14 * -side, thumb ? -0.3 : -0.68, 0.05); f.rotation.z = thumb ? 0.75 * side : (i - 1.5) * -0.13 * -side; hand.add(f); f.add(tip); tip.position.y = -long;
        put(new Tubes().add([[0, 0.05, 0, 0.09], [0, -long * 0.5, 0, 0.062], [0, -long, 0, 0.083]], limbSkin(0.5), 0.4, 7).done(), f); put(new Tubes().add([[0, 0, 0, 0.08], [0, -long * 0.55, 0.04, 0.055], [0, -long * 0.8, 0.09, 0.055], [0, -long * 1.12, 0.2, 0.006]], (k, a) => (k > 0.6 ? [0.2, 0.12, 0.07] : limbSkin(0.75)(k, a)), 0.8, 8).done(), tip);
        return [f, tip, thumb];
      });
      const bones = [upper.children.at(-1), lower.children.at(-1)];
      /** Pulls the bones longer, without pulling the hand out of shape. */
      const stretch = (k) => { bones[0].scale.y = bones[1].scale.y = k; lower.position.y = -ARM[0] * k; hand.position.y = -ARM[1] * k; };
      return { stretch, side, upper, lower, hand, fingers, target: new THREE.Vector3(), pole: new THREE.Vector3() };
    });
    // And what he has instead of feet.
    this.guts = new THREE.BufferGeometry(); const n = GUTS * RINGS * SIDES, index = [], tint = [], wet = [];
    for (let g = 0; g < GUTS; g++) for (let r = 0; r < RINGS; r++) for (let i = 0; i < SIDES; i++) {
      const k = r / (RINGS - 1), c = blend(blend(g % 3 ? RAW : [0.62, 0.3, 0.2], MEAT, 0.15 + 0.6 * k), INSIDE, 0.25 * (0.5 + 0.5 * Math.sin(r * 1.9 + g))); tint.push(...c); wet.push(1);
      if (r < RINGS - 1) { const at = (rr, ii) => (g * RINGS + rr) * SIDES + (ii % SIDES); index.push(at(r, i), at(r + 1, i), at(r + 1, i + 1), at(r, i), at(r + 1, i + 1), at(r, i + 1)); }
    }
    this.guts.setIndex(index); for (const k of ['position', 'normal']) this.guts.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); this.guts.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); this.guts.setAttribute('wet', new THREE.Float32BufferAttribute(wet, 1));
    put(this.guts); this.v = new THREE.Vector3();
  }
  /** open: how far the tear is, 0 to 1. pull: how hard the small hands work at it. */
  tears(open, time, pull = 0) {
    this.skin.open.value = open; this.upper.position.y = 4.72 + 0.07 * open; this.lower.position.y = 4.06 - 0.16 * open; this.threads.scale.y = 1; this.threads.scale.x = 1 + 0.1 * open;
    for (const { g, side, y, n } of this.small) { const twitch = Math.sin(time * (2 + n * 0.7) + n * 2) ** 9, z = along(DEEP, y); g.position.set(side * (tear(y, open) + 0.03), y + 0.03 * Math.sin(time * 1.3 + n) - 0.05 * pull * Math.sin(time * 19 + n), z * mix(0.98, 0.72, open) + 0.05); g.rotation.set(0, side * mix(0.05, 0.55, open), 0.12 * twitch * side); }
  }
  /** His head, apart from the rest of him: nodding, turning, and leaning over. breath: 0 to 1. */
  look(nod, turn, lean, breath, time) {
    this.skull.rotation.set(nod, turn, lean, 'YXZ'); this.skull.updateMatrix(); this.skin.turn.value.setFromMatrix4(this.skull.matrix); this.skin.breath.value = breath;
    this.drool.forEach((o, i) => { const k = (time * (0.21 + i * 0.045) + i * 0.41) % 1; o.scale.y = Math.max(0.01, smooth(0, 0.75, k) * (0.55 + (i * 3 % 4) * 0.28) * (k > 0.88 ? (1 - k) / 0.12 : 1)); o.rotation.set(-nod, 0, -lean); });
  }
  /** Where a hand should be, in his own space. grip: 0 a stretched hand, 1 a claw. */
  hand(i, x, y, z, grip = 0.4) {
    const arm = this.arms[i]; arm.target.set(x, y, z); reach(arm.upper, arm.lower, ARM, arm.target, arm.pole.set(arm.side * 1, 0.35, -0.75));
    arm.fingers.forEach(([f, tip, thumb], n) => { f.rotation.x = -0.12 - grip * (thumb ? 0.5 : 0.75) - n * 0.03; tip.rotation.x = -0.2 - grip * 1; });
  }
  /** hang: how far down everything reaches. drag: how fast he moves, in his own space, so it trails behind. spill: 0 to 1, they reach out in front. */
  entrails(time, { hang = 4.6, dragX = 0, dragZ = 0, spill = 0, lively = 1 } = {}) {
    const p = this.guts.attributes.position.array, q = this.guts.attributes.normal.array; let o = 0;
    for (let g = 0; g < GUTS; g++) {
      const a = (g / GUTS) * Math.PI * 2, out = g % 2 ? 0.16 : 0.34, long = hang * (0.72 + 0.28 * Math.sin(g * 4.7) ** 2), thick = 0.13 + 0.05 * (g % 3), at = (k) => {
        const w = lively * k * (0.2 + 0.5 * k), y = 0.15 - k * long;
        return [Math.sin(a) * out * (1 + k * 0.7) + Math.sin(time * 1.7 + g * 1.9 + k * 5.5) * w * 0.55 - dragX * k * k + Math.sin(k * 15 + g) * 0.07, y + spill * k * k * 2.6, Math.cos(a) * out * 0.8 + Math.cos(time * 1.4 + g * 2.6 + k * 4.7) * w * 0.55 - dragZ * k * k + Math.cos(k * 13 + g * 2) * 0.07 + spill * k * 5];
      };
      for (let r = 0; r < RINGS; r++) {
        const k = r / (RINGS - 1), c = at(k), d = at(k + 0.01), fat = thick * (1 + 0.24 * Math.sin(r * 1.9 + g - time * 3)) * (1 - 0.72 * k ** 3); let x = d[0] - c[0], y = d[1] - c[1], z = d[2] - c[2]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
        const ul = Math.hypot(y, x) || 1, ux = y / ul, uy = -x / ul, vx = -z * uy, vy = z * ux, vz = x * uy - y * ux; // two ways across it
        for (let i = 0; i < SIDES; i++) { const b = (i / SIDES) * Math.PI * 2, cb = Math.cos(b), sb = Math.sin(b), nx = ux * cb + vx * sb, ny = uy * cb + vy * sb, nz = vz * sb; p[o] = c[0] + nx * fat; p[o + 1] = c[1] + ny * fat; p[o + 2] = c[2] + nz * fat; q[o] = nx; q[o + 1] = ny; q[o + 2] = nz; o += 3; }
      }
    }
    this.guts.attributes.position.needsUpdate = this.guts.attributes.normal.needsUpdate = true;
  }
}
