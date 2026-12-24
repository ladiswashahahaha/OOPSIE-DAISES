// The tiles the campaign is built from: carpet, cubicle walls, server racks, cardboard and so on. Painted dot by
// dot when the game loads, 32 by 32, in the same few flat colours as the tiles in assets/tiles.png. No graphics
// card in here: art.js turns them into textures, and SKINS says which tile goes on which side of a block.
const SIZE = 32;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const grain = (x, y, n = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); };

/** dot(x, y): the colour of one dot. */
const paint = (dot) => {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) data.set([...rgb(dot(x, y)), 255], (y * SIZE + x) * 4);
  return data;
};
const pick = (list, v) => list[Math.min(list.length - 1, Math.floor(v * list.length))];

export const TILES = {
  /** Office carpet, in squares that don't quite match. */
  carpet: () => paint((x, y) => {
    const turned = (x < 16) !== (y < 16), edge = x % 16 === 0 || y % 16 === 0;
    if (edge) return '#3b3a3f';
    const line = turned ? x % 3 === 0 : y % 3 === 0;
    return grain(x, y) > 0.93 ? '#7a7568' : line ? '#4b4a50' : pick(['#575459', '#5d5a5e'], grain(x, y, 2));
  }),
  /** The walls of a cubicle: cloth in a metal frame. */
  cloth: () => paint((x, y) => {
    if (y < 2 || y > 29) return y === 0 || y === 31 ? '#6d6878' : '#a7a2ae';
    if (x < 1 || x > 30) return '#7d788a';
    return (x + y * 2) % 4 === 0 ? '#8c7f6c' : pick(['#9b8d78', '#a29480'], grain(x, y));
  }),
  wood: () => paint((x, y) => {
    const board = Math.floor(y / 8), seam = y % 8 === 0;
    if (seam || (x + board * 13) % 32 === 0) return '#4a2f20';
    return Math.sin(x * 0.35 + board * 2 + Math.sin(y * 1.7) * 0.6) > 0.72 ? '#6e4a30' : pick(['#875f3f', '#8e6544'], grain(x >> 2, y));
  }),
  /** A rack full of servers. The little lights glow. */
  rack: () => paint((x, y) => {
    if (x < 2 || x > 29) return x === 0 || x === 31 ? '#14121a' : y % 8 === 4 ? '#8d8aa0' : '#3b3849';
    const unit = Math.floor(y / 8), row = y % 8;
    if (row === 0) return '#0e0c13'; if (row === 7) return '#201d29'; if (row === 1) return '#4a4659';
    if (x > 22 && row > 2 && row < 6 && x % 2) { const g = grain(x, unit, row); return row !== 4 ? '#2b2836' : g > 0.72 ? '#ff4a2a' : g > 0.35 ? '#5cff6a' : '#2b2836'; }
    if (x < 21 && row > 2 && row < 6) return (x + row) % 3 ? '#1a1822' : '#312e3d';
    return '#2f2c3a';
  }),
  /** Clean and new. Nobody has been allowed to touch it yet. */
  white: () => paint((x, y) => (x === 0 || y === 0 ? '#a9a6b6' : x === 1 || y === 1 ? '#ffffff' : x === 31 || y === 31 ? '#c4c1cf' : grain(x, y) > 0.985 ? '#d3d0dc' : '#e6e4ec')),
  cardboard: () => paint((x, y) => {
    if (y > 13 && y < 18) return y === 14 || y === 17 ? '#b98f55' : '#d8b678'; // the tape
    if (x === 0 || y === 0 || x === 31 || y === 31) return '#7a5630';
    if (x > 21 && x < 28 && y > 22 && y < 28) return (x + y) % 3 ? '#5e4022' : '#a97b47';
    return x % 4 === 0 ? '#a5773f' : pick(['#b08449', '#b58a50'], grain(x, y));
  }),
  /** Shredded paper, a lot of it. */
  paper: () => paint((x, y) => { const s = (x * 2 + y * 3 + Math.floor(grain(x >> 3, y >> 2) * 9)) % 9; return s === 0 ? '#9d978c' : s === 1 ? '#c3bdae' : grain(x >> 1, y >> 1, 4) > 0.94 ? '#8c86a0' : pick(['#dcd6c6', '#e8e2d2', '#d2ccbc'], grain(x, y >> 1)); }),
  /** Bricks with something burning behind them. */
  firebrick: () => paint((x, y) => {
    const row = Math.floor(y / 8), at = (x + (row % 2) * 8) % 16, joint = y % 8 === 0 || at === 0;
    if (joint) return grain(x >> 2, y >> 2) > 0.45 ? '#ff7a1c' : '#ffc23a';
    if (y % 8 === 1 || at === 1) return '#8a2a1a';
    return pick(['#5b1f1c', '#51191a', '#672720'], grain(at >> 2, y >> 1, row));
  }),
  /** The green board everything here is soldered to. */
  board: () => paint((x, y) => {
    const line = (y === 6 && x < 20) || (x === 20 && y >= 6 && y < 19) || (y === 19 && x >= 20) || (x === 7 && y > 12) || (y === 12 && x <= 7) || (y === 26 && x > 7 && x < 26);
    if (line) return '#c9a23c';
    if (Math.hypot(x - 20, y - 26) < 2.3 || Math.hypot(x - 5, y - 6) < 2.3) return Math.hypot(x - 20, y - 26) < 1 || Math.hypot(x - 5, y - 6) < 1 ? '#10201a' : '#e8c65a';
    if (x > 10 && x < 17 && y > 10 && y < 17) return x === 11 || y === 11 ? '#3b3849' : '#1a1822';
    return grain(x, y) > 0.9 ? '#2c5c3e' : pick(['#1f4a32', '#23503a'], grain(x >> 1, y >> 1));
  }),
  /** Sheet metal in waves, with a bit of rust: what a factory hall is made of. */
  sheet: () => paint((x, y) => {
    if (y === 0 || y === 31) return '#3f3b4c'; if (y === 1) return '#8f8a9c';
    if (y === 30 && x % 8 === 4) return '#b9b4c4';
    const w = x % 8, rust = grain(x >> 1, y >> 3, 5) > 0.93 && y > 12;
    return rust ? '#7a5648' : w === 0 ? '#4c485a' : w < 3 ? '#6a6577' : w < 6 ? '#7d788a' : '#5b576a';
  }),
  /** A high factory window: small dirty panes with light behind them. What colour that light has is up to worksview.js. */
  glass: () => paint((x, y) => {
    if (x % 8 === 0 || y % 10 === 0 || y === 31) return '#2b2836';
    const g = grain(x >> 3, Math.floor(y / 10), 3);
    if (g > 0.86) return '#383447'; // broken, or painted over
    return grain(x, y) > 0.9 ? '#a89f92' : (x % 8 === 1 || y % 10 === 1) ? '#fff6e6' : pick(['#d9cfbf', '#cdc3b4'], g);
  }),
  /** Steel with a cross in it. */
  girder: () => paint((x, y) => {
    if (y < 4 || y > 27) return y === 0 || y === 31 ? '#4a4659' : (y === 2 || y === 29) && x % 8 === 4 ? '#c4c1cf' : '#8d8aa0';
    const a = Math.abs(((x + y) % 32) - 16), b = Math.abs((((x - y) % 32) + 32) % 32 - 16);
    return Math.min(a, b) < 2.5 ? '#77738a' : Math.min(a, b) < 3.5 ? '#4a4659' : '#1f1c29';
  }),
  pipe: () => paint((x, y) => (x < 3 ? (x === 0 ? '#3b3849' : '#a7a2b4') : y < 4 ? '#5b576a' : y < 10 ? '#9a95a8' : y < 13 ? '#c4c1cf' : y < 22 ? '#8d889b' : grain(x, y) > 0.94 ? '#7a5648' : '#625e70')),
  /** The belt itself: rubber with arrows on it. It runs towards -v. */
  rubber: () => paint((x, y) => {
    if (x < 2 || x > 29) return x === 0 || x === 31 ? '#17151e' : '#8d8aa0';
    const at = (y + Math.abs(x - 15.5)) % 16;
    return at > 4 && at < 7 && x > 6 && x < 25 ? '#d9a02c' : y % 4 === 0 ? '#23202b' : '#2f2c38';
  }),
  /** Crumpled paper, for whatever got thrown away. */
  crumple: () => paint((x, y) => {
    const a = Math.sin(x * 0.5 + y * 0.3) + Math.sin(y * 0.7 - x * 0.2 + 2) + Math.sin((x + y) * 0.21) * 1.2;
    return a > 1.5 ? '#e8e4da' : a > 0.4 ? '#cfcabf' : a > -0.8 ? '#b3aea6' : a > -1.8 ? '#918c8a' : '#6f6a70';
  }),
};
/** Which ones light up by themselves, and how much: only their bright colours do. See art.js. */
export const LIT = { rack: 1.7, firebrick: 1.25, glass: 1.25 };

/** top, side: tiles. tint: a colour over both. For blocks with a `skin` in a map; what a block is stays what it was. */
export const SKINS = {
  carpet: { top: 'carpet', side: 'panel', tint: [1.35, 1.25, 1.2] },
  cloth: { top: 'concrete', side: 'cloth', tint: [1.15, 1.05, 1] },
  wood: { top: 'wood', side: 'wood', tint: [1.3, 1.15, 1] },
  rack: { top: 'vent', side: 'rack', tint: [1.35, 1.3, 1.35] },
  white: { top: 'white', side: 'white', tint: [1, 0.98, 1.02] },
  cardboard: { top: 'cardboard', side: 'cardboard', tint: [1.25, 1.1, 0.95] },
  paper: { top: 'paper', side: 'paper', tint: [1, 0.96, 0.9] },
  crumple: { top: 'crumple', side: 'crumple', tint: [1.1, 1.06, 1] },
  fire: { top: 'cracked', side: 'firebrick', tint: [1.25, 0.95, 0.9] },
  firefloor: { top: 'firebrick', side: 'firebrick', tint: [0.9, 0.8, 0.8] },
  board: { top: 'board', side: 'panel', tint: [1.3, 1.3, 1.2] },
  grate: { top: 'vent', side: 'panel', tint: [1.3, 1.2, 1.2] },
  hazard: { top: 'hazard', side: 'panel', tint: [1.2, 1.1, 1.1] },
  belt: { top: 'rubber', side: 'panel', tint: [1.2, 1.15, 1.15] },
  brick: { top: 'concrete', side: 'brick', tint: [1.1, 0.95, 0.95] },
};
