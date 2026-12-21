// Turns each flat gun picture into a chunky 3D model, one little block per pixel.
import * as THREE from 'three';

const ROW = 32;                         // height of one gun in the sheet, in pixels
const THICKNESS = [3, 3, 6];            // half-width in pixels: rifle, shotgun, blaster
export const PIXEL = 0.0125;
// Pieces that move on their own when a gun reloads, by where they are in its picture.
const PARTS = [
  (x, y) => (y >= 17 && x >= 34 ? 'mag' : 'body'),
  (x, y) => (y >= 9 && y <= 14 && x >= 47 && x <= 64 ? 'pump' : 'body'),
  (x, y) => (x >= 57 ? 'nozzle' : y >= 8 && y <= 11 && x >= 19 && x <= 30 ? `cell${Math.floor((x - 19) / 4)}` : 'body'),
];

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
  const partAt = PARTS[row], pieces = {};
  // Neighbours in another part count as empty, so each part is closed on every side.
  const depth = (x, y, part) => (x < 0 || y < 0 || x >= w || y >= ROW || partAt(x, y) !== part ? 0 : half[y * w + x]);
  const colour = new THREE.Color();
  const face = (into, corners, n) => {
    for (const i of [0, 1, 2, 0, 2, 3]) { into.p.push(...corners[i]); into.n.push(...n); into.c.push(colour.r, colour.g, colour.b); }
  };
  for (let y = 0; y < ROW; y++) for (let x = 0; x < w; x++) {
    const part = partAt(x, y), d = depth(x, y, part);
    if (!d) continue;
    const i = at(x, y) * 4, [r, g, b] = sheet.data.slice(i, i + 3);
    colour.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
    const piece = pieces[part] ??= { solid: { p: [], n: [], c: [] }, glow: { p: [], n: [], c: [] } };
    const into = b > r + 80 ? piece.glow : piece.solid;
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
  const model = new THREE.Group(), parts = {}, glows = {};
  for (const [name, { solid, glow }] of Object.entries(pieces)) {
    const group = parts[name] = new THREE.Group();
    if (solid.p.length) group.add(mesh(solid, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    if (glow.p.length) group.add(mesh(glow, glows[name] = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    model.add(group);
  }
  return { model, parts, glows, right };
}

/** For each gun: its model, its moving parts by name, their glowing materials, and where its muzzle is. */
export const buildGunModels = (sheet) => THICKNESS.map((half, row) => buildModel(sheet, row, half));
