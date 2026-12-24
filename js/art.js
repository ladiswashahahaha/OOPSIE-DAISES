// Loads the pixel art and turns it into textures.
import * as THREE from 'three';
import { LIT, TILES } from './systemtiles.js';

// Reuse this file's own ?v=... stamp, so new art shows up as soon as new code does.
const stamp = new URL(import.meta.url).search;
const TILE_SHEET = 'assets/tiles.png' + stamp;
const GUN_SHEET = 'assets/guns.png' + stamp;
const SIZE = 32;
// Where each tile sits in the sheet, left to right, top to bottom.
const NAMES = [
  ['concrete', 'striped', 'plates', 'rivets', 'rock', 'hazard', 'acid', 'grass'],
  ['panel', 'neon', 'red', 'vent', 'crate', 'brick', 'cracked'],
  ['dirt', 'mossrock', 'edge', 'edgehazard', 'edgeribs', 'water', 'lava'],
];
const GLOWING = { neon: 1.6, ember: 1.5, red: 1.2, lava: 1, acid: 0.8, ...LIT };

async function loadPixels(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  return g;
}

function texture(pixels) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  c.getContext('2d').putImageData(pixels, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapLinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Returns { tiles: { name: material }, guns: ImageData } */
export async function loadArt() {
  const [sheet, guns] = await Promise.all([loadPixels(TILE_SHEET), loadPixels(GUN_SHEET)]);
  const tiles = {};
  const add = (name, pixels) => {
    const material = new THREE.MeshLambertMaterial({ map: texture(pixels) });
    if (GLOWING[name]) { // only the bright, colourful pixels light up
      const glow = new ImageData(new Uint8ClampedArray(pixels.data), SIZE, SIZE);
      for (let i = 0; i < glow.data.length; i += 4) {
        const rgb = glow.data.slice(i, i + 3), hi = Math.max(...rgb), lo = Math.min(...rgb);
        if (hi - lo < 90) glow.data.fill(0, i, i + 3);
      }
      material.emissiveMap = texture(glow);
      material.emissive = new THREE.Color('#fff');
      material.emissiveIntensity = GLOWING[name];
    }
    tiles[name] = material;
  };
  NAMES.forEach((row, y) => row.forEach((name, x) => {
    const pixels = sheet.getImageData(x * SIZE, y * SIZE, SIZE, SIZE);
    add(name, pixels);
    if (name !== 'neon') return;
    // The same light in orange. Blue is kept for things that launch you.
    for (let i = 0; i < pixels.data.length; i += 4) {
      const [r, , b] = pixels.data.slice(i, i + 3);
      if (b - r > 50) { pixels.data[i] = b; pixels.data[i + 1] *= 0.62; pixels.data[i + 2] = r * 0.6; }
    }
    add('ember', pixels);
  }));
  for (const [name, dots] of Object.entries(TILES)) add(name, new ImageData(dots(), SIZE, SIZE)); // the campaign's own
  return { tiles, guns: guns.getImageData(0, 0, guns.canvas.width, guns.canvas.height) };
}
