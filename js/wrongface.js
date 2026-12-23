// The face under the gardener's face. It is painted dot by dot like the eyes in snap.js: a face with light falling on it
// from above, that is swallowed by the dark at the edges. Only numbers here: grudgemodel.js hangs it on him.
import { drawEye } from './snap.js';

export const FACE = { wide: 72, high: 112, eyes: { x: 0.31, y: 0.3, r: 7.2 } };
const bump = (x, y, w, h) => Math.exp(-((x / w) ** 2) - (y / h) ** 2), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const MOUTH = -0.5;

/** Where a spot on the face was before he opened his mouth: everything under it hangs lower. open: 0 to 1. */
const shut = (y, open) => (y > MOUTH ? y : MOUTH + (y - MOUTH) / (1 + open * 0.55));
/** How far the skin sticks out at x (-1 to 1) and y (1 is the top, -1.45 the chin). Below 0 there is no face. */
export function skinAt(x, y, open = 0) {
  y = shut(y, open);
  const a = Math.abs(x), wide = 0.74 - 0.3 * smooth(-0.25, -1.45, y) - 0.1 * smooth(0.55, 1, y), round = 1 - (x / wide) ** 2 - (y > 0 ? (y / 1.02) ** 4 : (y / 1.42) ** 4);
  if (round <= 0) return -1;
  let h = 0.62 * Math.sqrt(round);
  h -= 0.3 * bump(a - FACE.eyes.x, y - FACE.eyes.y + 0.02, 0.2, 0.19);          // the eyes lie much too deep
  h += 0.1 * bump(a - 0.3, y - 0.56, 0.26, 0.09) - 0.05 * bump(x, y - 0.6, 0.06, 0.16); // brows, and a dent between them
  h += 0.17 * bump(x, y - 0.08, 0.075, 0.24) + 0.09 * bump(x, y + 0.13, 0.12, 0.07) - 0.12 * bump(a - 0.055, y + 0.2, 0.035, 0.03); // a thin nose
  h += 0.1 * bump(a - 0.45, y + 0.02, 0.15, 0.1) - 0.2 * bump(a - 0.4, y + 0.42, 0.15, 0.3);   // cheekbones, and nothing below them
  h += 0.07 * bump(x, y + 1.18, 0.2, 0.13) + 0.014 * Math.sin(a * 40 + Math.sin(y * 7) * 1.4) * bump(a - 0.2, y + 0.72, 0.2, 0.22); // chin, and skin that has been pulled
  h -= 0.018 * (Math.max(0, Math.sin(y * 52 + Math.cos(x * 5) * 3)) ** 3) * bump(x, y - 0.8, 0.5, 0.16);
  return h;
}
/** Is this spot inside the mouth? 0 is outside, and then how far it is down from the upper lip. It is too wide, and then it is too long. */
export function mouthAt(x, y, open) {
  const w = 0.4 - 0.13 * open, deep = 0.035 + open * 0.8, half = deep / 2 * (1 - (Math.abs(x) / w) ** 2.6) ** 0.5, middle = MOUTH + 0.02 - deep / 2 + 0.07 * (1 - open) * (x / w) ** 2;
  return Math.abs(x) < w && Math.abs(y - middle) < half ? Math.max(0.001, middle + half - y) : 0;
}
/** Paints it. dot(u, v, grey 0 to 255): from the top left. eyes: false leaves them out, for a pair that can look around. */
export function paintFace(open, dot) {
  const { wide, high } = FACE, step = 0.022;
  for (let v = 0; v < high; v++) for (let u = 0; u < wide; u++) {
    const x = ((u + 0.5) / wide) * 2 - 1, y = 1.02 - ((v + 0.5) / high) * 2.9 , h = skinAt(x, y, open);
    if (h < 0) continue;
    const inside = mouthAt(x, y, open);
    if (inside) { // small, even teeth. Rather a lot of them
      const column = Math.floor(Math.abs(x) * wide / 2), long = 0.1 + (column % 6 > 2 ? 0.015 : 0), up = inside > 0.024 && inside < long, low = !up && open > 0.25 && mouthAt(x, y - 0.075, open) === 0 && mouthAt(x, y - 0.024, open) > 0;
      dot(u, v, open > 0.15 && column % 3 && (up || low) ? (up ? 150 : 84) * (1 - Math.abs(x) * 2.3) : 1); continue;
    }
    const e = (d, g) => { const o = skinAt(x + d, y + g, open); return o < 0 ? 0 : o; }, nx = (e(-step, 0) - e(step, 0)) / (2 * step), ny = (e(0, -step) - e(0, step)) / (2 * step), l = Math.hypot(nx, ny, 1);
    const light = Math.max(0, (nx * -0.16 + ny * 0.62 + 0.72) / l), socket = bump(Math.abs(x) - FACE.eyes.x, y - FACE.eyes.y, 0.185, 0.15), edge = smooth(0.03, 0.42, h), low = 1 - 0.35 * smooth(-0.3, -1.4, y);
    const pore = ((Math.sin(u * 12.9 + v * 78.2) * 43758.5) % 1) * 9;
    dot(u, v, clamp((light ** 1.7 * 205 + pore) * edge * low * (1 - 0.96 * Math.min(1, socket * 1.25)), 0, 255));
  }
}
/** The eyes as they lie in it. what: see drawEye. */
export function paintEyes(dot, what = 'all') {
  const { wide, high, eyes } = FACE;
  for (const s of [-1, 1]) drawEye(eyes.r, 1, (u, v, colour) => dot(Math.round((s * eyes.x + 1) * wide / 2) + u, Math.round((1.02 - eyes.y) / 2.9 * high) + v, colour), what);
  if (what !== 'ball') for (const s of [-1, 1]) dot(Math.round((s * eyes.x + 1) * wide / 2) - 2, Math.round((1.02 - eyes.y) / 2.9 * high) - 2, '#e8e6ea');
}
