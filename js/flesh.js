// The other kit for making characters. Sculpt (sculpt.js) is for things with edges; this one is for things that are soft:
// skin, tongues, teeth and hair. Surfaces are round and closed, hair hangs off them and moves when they do, and all of it
// is lit by the same light as the rest of the world and has the same coarse grain.
// A Flesh is a set of joints just like a Sculpt, so everything that poses one poses the other.
import * as THREE from 'three';
import { makeRng } from './rng.js';

export const TAU = Math.PI * 2;
export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v)), mix = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);
export const smooth = (a, b, v) => ease(clamp((v - a) / (b - a)));
/** A round hill of height 1 at 0. */
export const bump = (x, y, w, h = w) => Math.exp(-((x / w) ** 2 + (y / h) ** 2));
const known = new Map();
/** '#rrggbb' as numbers to calculate with. */
export const rgb = (hex) => { if (!known.has(hex)) { const c = new THREE.Color(hex); known.set(hex, [c.r, c.g, c.b]); } return known.get(hex); };
export const blend = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
/** Reads a value off a list of [where, what], smoothly. */
export function along(list, t) { let i = 0; while (i < list.length - 2 && t > list[i + 1][0]) i++; const [a, u] = list[i], [b, v] = list[i + 1]; return mix(u, v, ease(clamp((t - a) / (b - a)))); }
const cell = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
/** Soft lumps, from -1 to 1. */
export function lumps(x, y, z = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = ease(x - i), v = ease(y - j), w = ease(z - k), at = (a, b) => mix(cell(i, j + a, k + b), cell(i + 1, j + a, k + b), u);
  return mix(mix(at(0, 0), at(1, 0), v), mix(at(0, 1), at(1, 1), v), w) * 2 - 1;
}

const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3();

export class Flesh {
  constructor(seed = 'flesh') { this.joints = []; this.rng = makeRng(seed); this.flip = 1; this.turn = null; }
  /** Everything made in here is put at this place, turned like this. */
  within(at, turn, make) { const was = this.turn, m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at); this.turn = was ? was.clone().multiply(m) : m; make(); this.turn = was; return this; }
  joint(name, parent, at, rest = [0, 0, 0]) { this.now = { name, parent, at, rest, position: [], normal: [], color: [], look: [], sway: [], index: [] }; this.joints.push(this.now); return this; }
  /** Does the same for both sides. What is made for -1 is mirrored. */
  both(make) { for (const side of [1, -1]) { this.flip = side; make(side, side > 0 ? 'L' : 'R'); } this.flip = 1; return this; }
  /**
   * A surface of across x down points. at(u, v) gives [x, y, z], both from 0 to 1. round: the two sides meet.
   * paint(u, v, [x, y, z]) gives { tint: [r, g, b], wet, glow }. Seen from outside, u runs to the right and v runs up.
   */
  sheet(across, down, at, paint, { round = false, turned = false } = {}) {
    const j = this.now, from = j.position.length / 3, p = [], n = Array.from({ length: (across + 1) * (down + 1) }, () => [0, 0, 0]), id = (c, r) => r * (across + 1) + c;
    for (let r = 0; r <= down; r++) for (let c = 0; c <= across; c++) p.push(at(round && c === across ? 0 : c / across, r / down));
    const out = turned ? -1 : 1;
    for (let r = 0; r < down; r++) for (let c = 0; c < across; c++) {
      const q = [id(c, r), id(c + 1, r), id(c + 1, r + 1), id(c, r + 1)], [a, b, d, e] = q.map((i) => p[i]);
      const u = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], v = [e[0] - b[0], e[1] - b[1], e[2] - b[2]], f = [(u[1] * v[2] - u[2] * v[1]) * out, (u[2] * v[0] - u[0] * v[2]) * out, (u[0] * v[1] - u[1] * v[0]) * out];
      for (const i of q) for (let k = 0; k < 3; k++) n[i][k] += f[k];
      const t = q.map((i) => from + i); j.index.push(...((turned ? -1 : 1) * this.flip > 0 ? [t[0], t[1], t[2], t[0], t[2], t[3]] : [t[2], t[1], t[0], t[3], t[2], t[0]]));
    }
    if (round) for (let r = 0; r <= down; r++) { const a = n[id(0, r)], b = n[id(across, r)]; for (let k = 0; k < 3; k++) a[k] = b[k] = a[k] + b[k]; }
    p.forEach((q, i) => {
      const [x, y, z] = n[i], l = Math.hypot(x, y, z) || 1, { tint, wet = 0, glow = 0 } = paint((i % (across + 1)) / across, Math.floor(i / (across + 1)) / down, q);
      this.point(q, [x / l, y / l, z / l], tint, wet, glow, 0, 0);
    });
    return this;
  }
  point([x, y, z], [a, b, c], tint, wet, glow, sway, phase) {
    const j = this.now, f = this.flip;
    if (this.turn) { [x, y, z] = A.set(x, y, z).applyMatrix4(this.turn).toArray(); [a, b, c] = A.set(a, b, c).transformDirection(this.turn).toArray(); }
    j.position.push(x * f, y, z); j.normal.push(a * f, b, c); j.color.push(...tint); j.look.push(wet, glow); j.sway.push(sway, phase);
  }
  /** A ball, squashed as you like. dent(direction) says how far out it is there, 1 is where it would be. from, to: only the part between those heights, -1 to 1. */
  ball([x, y, z], [w, h, d], paint, { from = -1, to = 1, dent = null, sides = 20, rings = 14 } = {}) {
    const lo = Math.asin(from), hi = Math.asin(to);
    return this.sheet(sides, rings, (u, v) => { const a = u * TAU, b = mix(lo, hi, v), c = Math.cos(b), dir = [Math.sin(a) * c, Math.sin(b), Math.cos(a) * c], k = dent ? dent(dir, a, b) : 1; return [x + dir[0] * w * k, y + dir[1] * h * k, z + dir[2] * d * k]; }, typeof paint === 'function' ? paint : () => paint, { round: true });
  }
  /** A tube through these points: [x, y, z, thick, flat = thick]. flat is how thick it is in the other direction, up and down. It is closed at both ends. */
  tube(points, paint, { sides = 12, steps = 5, lump = null } = {}) {
    const many = (points.length - 1) * steps, path = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z))), size = (t, n) => { const f = t * (points.length - 1), i = Math.min(points.length - 2, Math.floor(f)), a = points[i], b = points[i + 1]; return mix(a[n] ?? a[3], b[n] ?? b[3], ease(f - i)); };
    const rings = Array.from({ length: many + 3 }, (_, r) => {
      const t = clamp((r - 1) / many), end = r === 0 || r === many + 2 ? 0.001 : 1, p = path.getPoint(t), dir = path.getTangent(t);
      X.crossVectors(Math.abs(dir.y) > 0.94 ? A.set(0, 0, -1) : A.set(0, 1, 0), dir).normalize(); Y.crossVectors(dir, X);
      return { p, x: X.clone(), y: Y.clone(), w: size(t, 3) * end, h: size(t, 4) * end, t };
    });
    return this.sheet(sides, many + 2, (u, v) => { const { p, x, y, w, h, t } = rings[Math.round(v * (many + 2))], a = -u * TAU, k = lump ? lump(t, a) : 1, c = Math.sin(a) * w * k, s = Math.cos(a) * h * k; return [p.x + x.x * c + y.x * s, p.y + x.y * c + y.y * s, p.z + x.z * c + y.z * s]; },
      typeof paint === 'function' ? (u, v, q) => paint(rings[Math.round(v * (many + 2))].t, u * TAU, q) : () => paint, { round: true });
  }
  /**
   * A lock of hair. from: where it grows; out: which way that is; fall: which way it hangs. It bends from the one to the other.
   * Its light is that of the skin it grows on, so a whole coat of it looks like one round thing.
   */
  lock(from, out, fall, long, wide, root, tip, { steps = 3, curl = 0, stiff = 0.35, glow = 0 } = {}) {
    const j = this.now, at = j.position.length / 3, r = this.rng.next(), side = X.crossVectors(A.set(...out), B.set(...fall)); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize();
    const turn = (r - 0.5) * 1.5, sx = side.x * Math.cos(turn) + A.x * Math.sin(turn) * 0.6, sy = side.y * Math.cos(turn) + A.y * Math.sin(turn) * 0.6, sz = side.z * Math.cos(turn) + A.z * Math.sin(turn) * 0.6;
    let [x, y, z] = from;
    for (let i = 0; i <= steps; i++) {
      const k = i / steps, w = wide * 0.5 * (i === steps ? 0.06 : 1 - k * 0.42), b = clamp(k + 1 - stiff * 2), wave = Math.sin(k * 3 + r * TAU) * curl * long * k, tint = blend(root, tip, k * (0.75 + r * 0.25)), up = [mix(out[0], out[0] - fall[0] * 0.35, k), mix(out[1], out[1] - fall[1] * 0.35, k), mix(out[2], out[2] - fall[2] * 0.35, k)], l = Math.hypot(...up) || 1, n = up.map((v) => v / l);
      for (const s of [-1, 1]) this.point([x + sx * (w * s + wave), y + sy * (w * s + wave), z + sz * (w * s + wave)], n, tint, 0.12, glow, k * long, r * TAU);
      const dx = mix(out[0], fall[0], b), dy = mix(out[1], fall[1], b), dz = mix(out[2], fall[2], b), m = Math.hypot(dx, dy, dz) || 1, step = long / steps; x += dx / m * step; y += dy / m * step; z += dz / m * step;
    }
    for (let i = 0; i < steps; i++) { const a = at + i * 2; j.index.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    return this;
  }
  /** Finishes the figure, like Sculpt does: call the result with a hide to get { root, joints, material }. */
  finish() {
    const parts = this.joints.map(({ name, parent, at, rest, ...d }) => {
      let geometry = null;
      if (d.position.length) { geometry = new THREE.BufferGeometry(); for (const [key, size] of [['position', 3], ['normal', 3], ['color', 3], ['look', 2], ['sway', 2]]) geometry.setAttribute(key, new THREE.Float32BufferAttribute(d[key], size)); geometry.setIndex(d.index); }
      return { name, parent, at, rest, geometry };
    });
    return (material) => {
      const root = new THREE.Group(), joints = {};
      for (const { name, parent, at, rest, geometry } of parts) { const g = joints[name] = geometry ? new THREE.Mesh(geometry, material) : new THREE.Group(); g.position.set(...at); g.rotation.set(...rest); g.userData.rest = rest; g.userData.at = at; (joints[parent] ?? root).add(g); }
      return { root, joints, material };
    };
  }
}

/**
 * The paint for a Flesh. grain: how many dots go into a metre. rim: the light round its edge.
 * userData: flash lights it up; pulse is how bright what glows is; solid makes it see-through; time, push and twirl move the hair: push is which way the air blows it, twirl is for something that spins.
 */
export function hide({ rim = '#6a5a90', grain = 12, clear = 1, wind = 1, ghost = 0, rough = 0.16, lit = 0 } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const own = { flash: { value: 0 }, pulse: { value: 1 }, solid: { value: 1 }, bleach: { value: 0 }, time: { value: 0 }, push: { value: new THREE.Vector3() }, twirl: { value: 0 }, wind: { value: wind }, rim: { value: new THREE.Color(rim) }, grain: { value: grain }, clear: { value: clear }, ghost: { value: ghost }, rough: { value: rough }, lit: { value: lit } };
  m.userData = { ...own };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 look, sway; uniform float time, wind, twirl; uniform vec3 push; varying vec2 vLook; varying vec3 vSpot;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLook = look; vSpot = position;
        if (sway.x > 0.) { // hair: the further from the root, the more it does what it likes
          float far = sway.x * (.35 + .1 * sway.x), t = time * 1.7 + sway.y * .25 + position.x * .35 + position.y * .2;
          vec3 blow = transpose(mat3(modelMatrix)) * push + vec3(position.z, 0., -position.x) * twirl + vec3(sin(t), .25 * sin(t * 1.3), cos(t * .8 + position.z * .3)) * .1 * wind;
          transformed += blow * min(far, 3.);
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float flash, pulse, solid, clear, grain, ghost, rough, bleach, time, lit; uniform vec3 rim; varying vec2 vLook; varying vec3 vSpot;')
      .replace('#include <color_fragment>', `
        if (vViewPosition.z < clear) { vec2 q = mod(gl_FragCoord.xy, 2.); float order = floor(q.x) * 2. + floor(q.y) * 3. - floor(q.x) * floor(q.y) * 4.; if ((order + 1.) / 4. > (vViewPosition.z / clear - .35) * 1.7) discard; }
        if (solid < 1. && fract(floor(gl_FragCoord.x) * .3125 + floor(gl_FragCoord.y) * .1875) >= solid) discard;
        vec3 dot3 = floor(vSpot * grain + .01);
        float speck = fract(sin(dot(dot3, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        diffuseColor.rgb *= vColor.rgb * (1. + (speck - .5) * 2. * rough);`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', `
        vec3 eyeward = normalize(vViewPosition); float facing = 1. - abs(dot(normal, eyeward));
        totalEmissiveRadiance += rim * facing * facing * facing * (.5 + ghost * 1.4);
        #if NUM_DIR_LIGHTS > 0
          float shine = max(0., dot(normal, normalize(directionalLights[0].direction + eyeward)));
          totalEmissiveRadiance += (pow(shine, 70.) * .42 + pow(shine, 14.) * .05) * vLook.x * directionalLights[0].color * .5;
        #endif
        totalEmissiveRadiance += vColor.rgb * (vLook.y * pulse + lit) + vec3(flash);`);
  };
  m.customProgramCacheKey = () => 'flesh';
  return m;
}

/** A tube that is somewhere else in every picture: a tongue, an arm without bones. Give it a path and it is one smooth piece. */
export class Live {
  /** rings along it, sides round it. shape(k, a) gives { r, tint, wet, glow }: how thick it is there, and its looks. flat: how much lower than wide it is, at k. */
  constructor(material, rings, sides, shape, flat = () => 1) {
    Object.assign(this, { rings, sides, shape, flat }); const n = (rings + 1) * (sides + 1), g = this.geometry = new THREE.BufferGeometry(), index = [], colour = [], look = [], sway = []; this.thick = [];
    for (let r = 0; r <= rings; r++) for (let s = 0; s <= sides; s++) { const o = shape(r / rings, (s / sides) * TAU); this.thick.push(o.r); colour.push(...o.tint); look.push(o.wet ?? 0, o.glow ?? 0); sway.push(0, 0); if (r < rings && s < sides) { const a = r * (sides + 1) + s, b = a + sides + 1; index.push(a, a + 1, b + 1, a, b + 1, b); } }
    g.setIndex(index); for (const [k, v, size] of [['color', colour, 3], ['look', look, 2], ['sway', sway, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, size));
    this.at = new Float32Array(n * 3); this.out = new Float32Array(n * 3); for (const [k, v] of [['position', this.at], ['normal', this.out]]) g.setAttribute(k, new THREE.BufferAttribute(v, 3).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.path = Array.from({ length: rings + 1 }, () => new THREE.Vector3());
  }
  /** Fill this.path first. up: which way its back is. wide: makes all of it thicker, at k. */
  lay(up = A.set(0, 1, 0), wide = null) {
    const { path, rings, sides, thick, at, out } = this; up = B.copy(up); let i = 0;
    for (let r = 0; r <= rings; r++) {
      Z.subVectors(path[Math.min(rings, r + 1)], path[Math.max(0, r - 1)]).normalize(); X.crossVectors(up, Z); if (X.lengthSq() < 1e-3) X.set(1, 0, 0); X.normalize(); Y.crossVectors(Z, X); up.lerp(Y, 0.5).normalize();
      const p = path[r], k = wide ? wide(r / rings) : 1, low = this.flat(r / rings);
      for (let s = 0; s <= sides; s++, i += 3) {
        const a = -(s / sides) * TAU, w = Math.sin(a), h = Math.cos(a), t = thick[r * (sides + 1) + s] * k;
        for (const [n, c] of [[0, 'x'], [1, 'y'], [2, 'z']]) { at[i + n] = p[c] + (X[c] * w + Y[c] * h * low) * t; out[i + n] = X[c] * w * low + Y[c] * h; }
      }
    }
    this.geometry.attributes.position.needsUpdate = this.geometry.attributes.normal.needsUpdate = true;
  }
}
