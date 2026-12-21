// Turns each flat gun picture into a chunky 3D model, one little block per pixel.
import * as THREE from 'three';

const ROW = 32;                         // height of one gun in the sheet, in pixels
const THICKNESS = [3, 3, 6];            // half-width in pixels: rifle, shotgun, blaster
const PIXEL = 0.0125;

function buildModel(sheet, row, maxHalf) {
  const w = sheet.width;
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= ROW ? null : (row * ROW + y) * w + x);
  const filled = (x, y) => { const i = at(x, y); return i !== null && sheet.data[i * 4 + 3] > 0; };
  // Pixels deeper inside the outline are thicker, which rounds the shape off.
  const half = new Float32Array(w * ROW);
  let right = 0;
  for (let y = 0; y < ROW; y++) for (let x = 0; x < w; x++) {
    if (!filled(x, y)) continue;
    right = Math.max(right, x);
    let r = 1;
    while (r < maxHalf + 1 && filled(x - r, y) && filled(x + r, y) && filled(x, y - r) && filled(x, y + r)) r++;
    half[y * w + x] = Math.min(maxHalf, 0.6 + r * 0.7);
  }
  const depth = (x, y) => (x < 0 || y < 0 || x >= w || y >= ROW ? 0 : half[y * w + x]);
  const solid = { p: [], n: [], c: [] }, glow = { p: [], n: [], c: [] };
  const colour = new THREE.Color();
  const face = (into, corners, n) => {
    for (const i of [0, 1, 2, 0, 2, 3]) { into.p.push(...corners[i]); into.n.push(...n); into.c.push(colour.r, colour.g, colour.b); }
  };
  for (let y = 0; y < ROW; y++) for (let x = 0; x < w; x++) {
    const d = depth(x, y);
    if (!d) continue;
    const i = at(x, y) * 4, [r, g, b] = sheet.data.slice(i, i + 3);
    colour.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
    const into = b > r + 80 ? glow : solid;
    // Picture right becomes "forward" (-z); picture up stays up.
    const z0 = -x, z1 = -x - 1, y0 = ROW / 2 - y - 1, y1 = y0 + 1;
    face(into, [[d, y0, z0], [d, y0, z1], [d, y1, z1], [d, y1, z0]], [1, 0, 0]);
    face(into, [[-d, y0, z1], [-d, y0, z0], [-d, y1, z0], [-d, y1, z1]], [-1, 0, 0]);
    for (const s of [1, -1]) { // the rim, wherever the neighbour is thinner
      const rim = (e, corners, n) => { if (e < d) face(into, s > 0 ? corners : corners.reverse(), n); };
      const eU = depth(x, y - 1), eD = depth(x, y + 1), eF = depth(x + 1, y), eB = depth(x - 1, y);
      rim(eU, [[s * eU, y1, z0], [s * d, y1, z0], [s * d, y1, z1], [s * eU, y1, z1]], [0, 1, 0]);
      rim(eD, [[s * eD, y0, z1], [s * d, y0, z1], [s * d, y0, z0], [s * eD, y0, z0]], [0, -1, 0]);
      rim(eF, [[s * eF, y1, z1], [s * d, y1, z1], [s * d, y0, z1], [s * eF, y0, z1]], [0, 0, -1]);
      rim(eB, [[s * eB, y0, z0], [s * d, y0, z0], [s * d, y1, z0], [s * eB, y1, z0]], [0, 0, 1]);
    }
  }
  const mesh = (part, material) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(part.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(part.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(part.c, 3));
    const m = new THREE.Mesh(g, material);
    m.scale.setScalar(PIXEL);
    m.position.z = right * PIXEL; // put the muzzle at 0,0,0
    return m;
  };
  const model = new THREE.Group();
  model.add(mesh(solid, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  if (glow.p.length) model.add(mesh(glow, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  return model;
}

export const buildGunModels = (sheet) => THICKNESS.map((half, row) => buildModel(sheet, row, half));
