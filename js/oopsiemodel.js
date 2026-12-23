// What The Oopsie looks like: your own body, long after. Half of the white shell is gone and roots hold up the rest. The
// daisy withered and grew a mouth, one arm became a claw, and the scarf is in rags. It wears its fallen petals as a coat,
// a ring of them on its back, and swings the biggest one. Same joints as playermodel.js, so it still moves like you.
import * as THREE from 'three';
import { Sculpt, SECTION, skin, bend } from './sculpt.js';
import { curve } from './bossmodel.js';
import { PlayerFigure, ROTTEN } from './playermodel.js';
import { TALL, DIVE, THORNS } from './oopsie.js';

const TAU = Math.PI * 2, SIZE = TALL / 1.8, RED = '#ff1f3a', BLACK = '#1f1a24', GHOSTS = 7;
// How it holds itself. Every entry is [x, y, z] for that joint; for the left arm outwards is +z, for the right -z.
// legs: how far each thigh and shin bend on top of how it flies: [left, left, right, right]. claw: 0 spread, 1 a fist. maw: how far its mouth is open.
const POSES = {
  heap: { armR: [0.5, 0, -0.25], foreR: [-0.7, 0, 0], armL: [0.35, 0, 0.3], foreL: [-0.9, 0, 0], body: [0.55, 0, 0.1], head: [0.7, 0, 0.35], legs: [0, 0, 0, 0], blade: -0.4, claw: 0.7, maw: 0 },
  stand: { armR: [0.12, 0, -0.18], foreR: [-0.12, 0, 0], armL: [0.12, 0, 0.2], foreL: [-0.25, 0, 0], body: [0.3, 0, -0.1], head: [-0.05, 0, 0.42], legs: [0, 0, 0, 0], blade: -0.5, claw: 0.45, maw: 0.05 },
  hover: { armR: [0.45, 0, -0.6], foreR: [-0.5, 0, 0], armL: [-0.35, 0, 0.65], foreL: [-0.9, 0, 0], body: [0.2, 0.15, 0], head: [-0.12, -0.1, 0.16], legs: [0.1, 0.2, 0.55, 0.6], blade: -1.2, claw: 0.25, maw: 0.12 },
  windup: { armR: [-2.5, 0, -0.75], foreR: [-1.1, 0, 0], armL: [-1.35, 0, 0.45], foreL: [-0.25, 0, 0], body: [-0.12, -0.8, 0], head: [0.1, 0.6, 0], legs: [-0.5, 0.5, 0.75, 0.5], blade: -0.7, claw: 0, maw: 0.3 },
  slash: { armR: [-0.95, 0, 0.75], foreR: [-0.1, 0, 0], armL: [0.9, 0, 0.8], foreL: [-0.2, 0, 0], body: [0.5, 0.9, 0], head: [-0.4, -0.6, 0], legs: [-0.35, 0.1, 0.8, 0.2], blade: -1.35, claw: 0.1, maw: 1 },
  windback: { armR: [-1.15, 0, 1], foreR: [-1.25, 0, 0], armL: [0.6, 0, 0.7], foreL: [-0.5, 0, 0], body: [0.1, 0.95, 0], head: [0.05, -0.7, 0], legs: [0.6, 0.6, -0.2, 0.3], blade: -1.2, claw: 0.2, maw: 0.3 },
  slashback: { armR: [-1.25, 0, -1.25], foreR: [-0.05, 0, 0], armL: [-0.4, 0, 1.1], foreL: [-0.5, 0, 0], body: [0.35, -0.85, 0], head: [-0.3, 0.6, 0], legs: [0.7, 0.2, -0.3, 0.1], blade: -1.45, claw: 0, maw: 1 },
  raise: { armR: [-2.85, 0, -0.12], foreR: [-0.45, 0, 0], armL: [-2.85, 0, 0.12], foreL: [-0.45, 0, 0], body: [-0.3, 0, 0], head: [0.45, 0, 0.15], legs: [0.35, 1, 0.75, 1.1], blade: -1.1, claw: 0.8, maw: 0.5 },
  strike: { armR: [-0.9, 0, 0.2], foreR: [-0.1, 0, 0], armL: [-0.9, 0, -0.2], foreL: [-0.1, 0, 0], body: [0.6, 0, 0], head: [-0.2, 0, 0], legs: [0, 0, 0, 0], blade: -1, claw: 0.8, maw: 1 },
  plunge: { armR: [-1.1, 0, 0.3], foreR: [-0.5, 0, 0], armL: [-1.1, 0, -0.3], foreL: [-0.5, 0, 0], body: [0.75, 0, 0], head: [0.2, 0, 0], legs: [0.3, 1.2, 0.9, 1.3], blade: 0, claw: 0.9, maw: 1 },
  cast: { armR: [0.6, 0, -0.6], foreR: [-0.3, 0, 0], armL: [-1.7, 0, 0.1], foreL: [-0.05, 0, 0], body: [0, -0.45, 0], head: [0, 0.4, 0.1], legs: [0.2, 0.4, 0.6, 0.8], blade: -1.2, claw: 0, maw: 0.35 },
  open: { armR: [0, 0, -1.5], foreR: [-0.15, 0, 0], armL: [0, 0, 1.5], foreL: [-0.15, 0, 0], body: [-0.35, 0, 0], head: [-0.5, 0, 0], legs: [0.35, 0.3, 0.45, 0.5], blade: -1.5, claw: 0, maw: 1 },
  gun: { armR: [-1.45, 0, 0.1], foreR: [-0.1, 0, 0], armL: [-1.2, 0, -0.35], foreL: [-0.35, 0, 0], body: [0.1, 0, 0], head: [0, 0, 0.25], legs: [-0.2, 0.3, 0.5, 0.4], blade: -0.2, claw: 0.7, maw: 0.2 },
  guard: { armR: [-1.15, 0, 0.6], foreR: [-1.35, 0, 0], armL: [-1.15, 0, -0.6], foreL: [-1.35, 0, 0], body: [0.3, 0, 0], head: [0.2, 0, 0], legs: [-0.6, 1.1, -0.3, 1.2], blade: -1.57, claw: 1, maw: 0 },
  reel: { armR: [0.9, 0, -1.1], foreR: [-0.2, 0, 0], armL: [0.7, 0, 1.2], foreL: [-0.2, 0, 0], body: [-0.7, 0.3, 0], head: [-0.6, 0, 0.3], legs: [-0.6, 0.2, -0.3, 0.5], blade: -1.8, claw: 0, maw: 0.8 },
};
/** Which pose goes with what it is doing. */
function poseOf(b, back) {
  const t = b.clock;
  if (b.state === 'mercy') return { stand: 'stand', walk: 'stand', raise: 'raise', strike: 'strike' }[b.pose] ?? 'stand';
  if (b.state === 'intro') return t < 1.2 ? 'heap' : t < 5.6 ? 'stand' : 'open';
  if (b.state === 'cuts') return (b.did >= 2 ? 'slash' : 'wind') + (back ? 'back' : b.did >= 2 ? '' : 'up'); // every other cut comes from the other side
  if (b.state === 'dive') return b.did >= 2 || t > DIVE.wind - 0.03 ? 'plunge' : 'raise';
  if (b.state === 'dying') return t < 1 ? 'reel' : 'heap';
  return { snap: 'open', flower: 'cast', thorns: 'cast', spiral: 'open', mimic: 'gun', guard: 'guard', reel: 'reel', gone: 'heap' }[b.state] ?? 'hover';
}

const parts = {}, COAT = 6, RAGS = 2, FINGERS = 4;
const shell = { cell: 'bone', tint: ROTTEN.white, section: SECTION.keel }, root = { cell: 'sinew', tint: '#2b1b22', section: SECTION.round }, bark = { cell: 'sinew', tint: '#4f3843', section: SECTION.round };
const thorn = { cell: 'bone', tint: '#574650', shade: [0.6, 1.5] }, ember = { cell: 'plain', tint: RED, glow: 1.5 }, under = { cell: 'ribbed', tint: ROTTEN.under }, rot = { cell: 'bone', tint: BLACK, shade: [0.7, 1.5] };
/** What is left of the body in playermodel.js: the same joints, and new ones for what has grown on it. */
function sculptBody() {
  const s = new Sculpt(48), spike = (from, to, w) => s.limb(from, to, [[0, w, w], [0.5, w * 0.6, w * 0.6], [1, 0.006, 0.006]], thorn);
  s.joint('hips', null, [0, 0.93, 0]);
  s.loft([[0.12, 0.17, 0.14], [0.02, 0.24, 0.18], [-0.1, 0.15, 0.15]], { ...root, section: SECTION.slabbed });
  curve(s, [[-0.13, 0.08, 0.05, 0.05], [0, 0.03, 0.12, 0.055], [0.13, 0.07, 0.05, 0.05]], bark); curve(s, [[-0.12, 0, -0.06, 0.05], [0, 0.06, -0.11, 0.06], [0.13, 0.01, -0.05, 0.05]], bark);
  s.slab([[-0.07, 0.05], [0.07, 0.05], [0.05, -0.06], [0.01, -0.13], [-0.03, -0.09], [-0.055, -0.1]], 0.035, { cell: 'bone', tint: ROTTEN.white, at: [0, 0, 0.115], peak: 0.015 });
  s.slab([[-0.06, 0.05], [0.06, 0.04], [0.075, -0.1], [0.02, -0.17], [-0.02, -0.12], [-0.06, -0.14]], 0.03, { cell: 'bone', tint: ROTTEN.white, at: [0.145, 0, 0], turn: [0, Math.PI / 2, 0.2], peak: 0.015 });
  // One leg still has its armour. The other is mostly root.
  for (const [n, side] of [['L', 1], ['R', -1]]) {
    const whole = side > 0;
    s.joint('thigh' + n, 'hips', [0.095 * side, -0.04, 0], [0, 0, 0.05 * side]);
    s.loft([[0.04, 0.12, 0.14], [-0.2, 0.1, 0.12], [-0.43, 0.07, 0.075]], { cell: 'sinew', tint: ROTTEN.under });
    if (whole) s.loft([[-0.06, 0.09, 0.09, 0.015, 0.035], [-0.2, 0.14, 0.13, 0.012, 0.03], [-0.37, 0.09, 0.08, 0, 0.03]], shell);
    else {
      curve(s, [[0.02, 0.02, 0.06, 0.05], [-0.05, -0.15, 0.06, 0.055], [0.01, -0.3, 0.07, 0.045], [-0.03, -0.44, 0.03, 0.04]], bark); curve(s, [[-0.04, 0, -0.04, 0.045], [0.05, -0.16, -0.04, 0.05], [-0.02, -0.34, -0.05, 0.04], [0, -0.44, 0, 0.035]], bark);
      s.slab([[-0.05, 0.05], [0.05, 0.03], [0.04, -0.1], [-0.02, -0.15]], 0.025, { cell: 'bone', tint: ROTTEN.white, at: [-0.05, -0.14, 0.04], turn: [0, -0.7, 0] });
      spike([-0.05, -0.2, 0.02], [-0.17, -0.12, -0.03], 0.045);
    }
    s.joint('shin' + n, 'thigh' + n, [0, -0.43, 0]);
    s.loft([[0, 0.075, 0.08], [-0.14, 0.09, 0.1, 0, -0.015], [-0.38, 0.045, 0.05]], { cell: 'sinew', tint: ROTTEN.under });
    spike([0, 0.02, 0.03], [0, 0.11, 0.13], 0.06); // knee
    if (whole) { s.loft([[-0.05, 0.08, 0.06, 0, 0.035], [-0.16, 0.115, 0.12, 0, 0.02], [-0.27, 0.095, 0.11, 0, 0.012]], shell); s.loft([[-0.33, 0.1, 0.12, 0, 0.01], [-0.385, 0.13, 0.15, 0, 0.005]], shell); }
    else { curve(s, [[0.02, 0, 0.04, 0.045], [-0.04, -0.13, 0.05, 0.05], [0.02, -0.26, 0.03, 0.045], [0, -0.38, 0.01, 0.05]], bark); for (const y of [-0.08, -0.2]) spike([0, y, -0.03], [-0.02, y + 0.07, -0.17], 0.045); }
    s.joint('foot' + n, 'shin' + n, [0, -0.39, 0]);
    s.loft([[0.04, 0.065, 0.07], [-0.03, 0.08, 0.11]], under);
    if (whole) s.limb([0, -0.035, -0.07], [0, -0.05, 0.2], [[0, 0.07, 0.06], [0.35, 0.1, 0.075], [0.75, 0.095, 0.05], [1, 0.03, 0.02]], { ...shell, section: SECTION.slabbed });
    else { for (const x of [-0.05, 0, 0.05]) s.limb([x * 0.5, -0.03, 0], [x * 1.7, -0.06, 0.22 - Math.abs(x)], [[0, 0.055, 0.05], [0.5, 0.045, 0.04], [1, 0.006, 0.006]], thorn); spike([0, -0.03, 0], [0, -0.05, -0.14], 0.045); }
  }
  // The coat: petals that fell off and stayed. Two joints each, so they stream behind it.
  for (let i = 0; i < COAT; i++) {
    const a = Math.PI + (i / (COAT - 1) - 0.5) * 3.7, long = 0.34 + 0.05 * Math.sin(i * 2.6), w = 0.085;
    s.joint('coat' + i, 'hips', [Math.sin(a) * 0.13, 0.05, Math.cos(a) * 0.1], [0, a, 0]);
    s.slab([[-w * 0.6, 0.02], [w * 0.6, 0.02], [w * 1.1, -long * 0.6], [w * 1.15, -long], [-w * 1.15, -long], [-w, -long * 0.5]], 0.018, { ...(i % 3 === 1 ? shell : rot), section: undefined, tint: i % 3 === 1 ? '#8d8290' : BLACK, bevel: 0.04 });
    s.limb([0, 0, 0.012], [0, -long, 0.012], [[0, 0.012, 0.01], [1, 0.02, 0.01]], ember);
    s.joint('hem' + i, 'coat' + i, [0, -long, 0]);
    s.slab([[-w * 1.15, 0.01], [w * 1.15, 0.01], [w * 0.95, -long * 0.45], [w * 0.5, -long * 0.6], [w * 0.35, -long * 0.95], [-w * 0.1, -long * 0.7], [-w * 0.55, -long * 0.8 + 0.03 * (i % 2)], [-w, -long * 0.35]], 0.016, { ...rot, bevel: 0.04 });
    s.limb([0, 0, 0.01], [0, -long * 0.6, 0.01], [[0, 0.02, 0.01], [1, 0.004, 0.006]], ember);
  }

  s.joint('body', 'hips', [0, 0.08, 0]);
  curve(s, [[0.02, 0, -0.03, 0.09], [-0.01, 0.12, -0.045, 0.08], [0, 0.26, -0.06, 0.09], [0, 0.42, -0.03, 0.09]], under); // the spine shows
  for (let i = 0; i < 4; i++) spike([0, 0.08 + i * 0.09, -0.09], [0, 0.06 + i * 0.1, -0.17], 0.035);
  curve(s, [[-0.06, 0, 0.03, 0.05], [0.04, 0.09, 0.05, 0.055], [-0.05, 0.2, 0.05, 0.05]], bark); curve(s, [[0.06, 0, 0, 0.05], [-0.04, 0.1, 0.02, 0.05], [0.07, 0.2, 0.02, 0.055]], bark);
  s.loft([[0.17, 0.09, 0.15, 0.06, 0.015], [0.27, 0.17, 0.23, 0.075, 0.015], [0.38, 0.19, 0.22, 0.085], [0.45, 0.12, 0.14, 0.05, -0.01]], shell); // the half of its chest that is left
  for (let i = 0; i < 4; i++) { const y = 0.4 - i * 0.065, w = 0.17 - i * 0.017; curve(s, [[-0.02, y + 0.03, -0.09, 0.03], [-w, y + 0.01, -0.04, 0.034], [-w * 0.92, y - 0.015, 0.06, 0.032], [-0.035, y - 0.035, 0.115 - i * 0.008, 0.016]], { ...shell, section: SECTION.round }); } // and the ribs of the other
  curve(s, [[0.0, 0.45, -0.02, 0.07], [-0.12, 0.44, -0.02, 0.07], [-0.2, 0.39, 0, 0.05]], bark);
  curve(s, [[0.02, 0.43, 0.09, 0.03], [-0.02, 0.33, 0.13, 0.026], [0.03, 0.24, 0.13, 0.03], [-0.01, 0.16, 0.09, 0.02]], bark);
  for (const [x, z, tx, ty, tz] of [[-0.1, -0.1, -0.27, 0.66, -0.2], [-0.05, -0.12, -0.12, 0.72, -0.3], [0.1, -0.12, 0.2, 0.6, -0.27]]) curve(s, [[x, 0.36, z, 0.05], [x * 1.4, 0.5, z - 0.09, 0.04], [tx, ty, tz, 0.006]], thorn);
  s.limb([0, 0.42, 0], [0, 0.52, 0.01], [[0, 0.085, 0.085], [1, 0.07, 0.07]], root);
  s.joint('heart', 'body', [-0.075, 0.315, 0.02]); // a flower, still trying
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; s.limb([0, 0, 0], [Math.sin(a) * 0.075, Math.cos(a) * 0.075, 0.035], [[0, 0.03, 0.02], [0.6, 0.05, 0.02], [1, 0.01, 0.01]], { ...ember, glow: 1.1 }); }
  s.limb([0, 0, 0], [0, 0, 0.05], [[0, 0.055, 0.055], [1, 0.03, 0.03]], { cell: 'plain', tint: '#ffd0c0', glow: 1.7, section: SECTION.round });
  for (let i = 0; i < RAGS; i++) { // long ends of the scarf, under the short ones
    s.joint('rag' + i, 'body', [0.09 - i * 0.16, 0.46, -0.09], [0.3, 0, (0.5 - i) * 0.3]);
    s.slab([[-0.05, 0], [0.05, 0], [0.06, -0.36], [-0.055, -0.36]], 0.012, { cell: 'cloth', tint: ROTTEN.red, bevel: 0.02 });
    s.joint('tatter' + i, 'rag' + i, [0, -0.36, 0], [0.1, 0, 0]);
    s.slab([[-0.055, 0], [0.06, 0], [0.065, -0.3], [0.02, -0.24], [-0.005, -0.42], [-0.04, -0.26], [-0.06, -0.35]], 0.01, { cell: 'cloth', tint: '#8e1622', bevel: 0.02 });
  }

  s.joint('head', 'body', [0, 0.6, 0.02]);
  s.limb([0, 0.02, -0.12], [0, 0.03, 0.08], [[0, 0.09, 0.1], [0.4, 0.18, 0.19], [1, 0.16, 0.15]], { cell: 'sinew', tint: ROTTEN.under });
  for (let i = 0; i < 13; i++) { // withered petals: some torn off, some hanging, the rest burnt at the ends
    if (i === 4 || i === 9) continue;
    const a = (i / 13) * TAU, low = i % 3 === 2, long = (low ? 0.15 : 0.19) + 0.05 * Math.cos(a) + 0.02 * Math.sin(i * 5), at = [Math.sin(a) * 0.085, 0.02 + Math.cos(a) * 0.09, 0.04 - (i % 2) * 0.014], turn = [0, 0, -a + (low ? 0.35 : 0)], tip = low ? -0.95 : -0.4;
    s.slab([[-0.018, 0], [0.018, 0], [0.045, long * 0.5], [0.04, long * 0.7], [-0.03, long * 0.72], [-0.046, long * 0.5]], 0.018, { cell: 'bone', tint: i % 4 === 1 ? ROTTEN.white : '#978d99', at, turn, tip, peak: 0.008, bevel: 0.08, shade: [1.1, 0.6] });
    s.slab([[-0.03, long * 0.7], [0.04, long * 0.68], [0.03, long * 0.86], [0.012, long * 0.8], [-0.004, long * 1.08], [-0.02, long * 0.85]], 0.016, { ...rot, at, turn, tip, bevel: 0.05 });
  }
  for (const [x, y, tx, ty] of [[0.05, 0.1, 0.13, 0.27], [-0.06, 0.09, -0.1, 0.25]]) curve(s, [[x, y, 0, 0.035], [tx * 0.9, ty * 0.75, -0.05, 0.028], [tx, ty, -0.13, 0.005]], thorn);
  s.limb([0, 0.045, 0.07], [0, 0.045, 0.12], [[0, 0.17, 0.13], [0.6, 0.165, 0.125], [1, 0.12, 0.09]], { cell: 'plain', tint: ROTTEN.gold, section: SECTION.round });
  s.box([0.115, 0.024, 0.012], { at: [0.005, 0.05, 0.128], turn: [0, 0, -0.16], ...ember, glow: 2 }); s.box([0.026, 0.078, 0.012], { at: [0.005, 0.05, 0.128], turn: [0, 0, -0.16], ...ember, glow: 2 }); // your eye, in the wrong colour
  for (const [x, y, r] of [[-0.058, 0.085, 0.017], [-0.068, 0.045, 0.012]]) s.box([r, r, 0.012], { at: [x, y, 0.122], turn: [0, 0, 0.785], ...ember });
  curve(s, [[0.03, 0.04, 0.13, 0.012], [0.045, 0, 0.128, 0.01], [0.04, -0.06, 0.12, 0.004]], ember); // it has been crying
  for (let i = 0; i < 6; i++) s.limb([-0.055 + i * 0.022, -0.012, 0.1], [-0.057 + i * 0.023, -0.045 - (i % 2) * 0.012, 0.108], [[0, 0.018, 0.014], [1, 0.003, 0.003]], { cell: 'bone', tint: '#e8dccb' });
  s.joint('maw', 'head', [0, -0.012, 0.03]); // the lower half of its face comes off its hinge
  s.limb([0, -0.035, 0], [0, -0.04, 0.09], [[0, 0.15, 0.07], [0.7, 0.14, 0.065], [1, 0.1, 0.045]], { cell: 'plain', tint: ROTTEN.gold, section: SECTION.slabbed });
  s.limb([0, -0.008, 0.02], [0, -0.01, 0.075], [[0, 0.1, 0.02], [1, 0.09, 0.02]], ember);
  for (let i = 0; i < 5; i++) s.limb([-0.044 + i * 0.022, -0.012, 0.078], [-0.045 + i * 0.0225, 0.022 + (i % 2) * 0.01, 0.084], [[0, 0.018, 0.014], [1, 0.003, 0.003]], { cell: 'bone', tint: '#e8dccb' });

  // The arm with the blade is thin and still yours. The other one isn't.
  s.joint('armR', 'body', [-0.2, 0.385, 0]);
  s.loft([[0.03, 0.08, 0.09], [-0.29, 0.06, 0.065]], { cell: 'sinew', tint: ROTTEN.under });
  s.loft([[0.075, 0.07, 0.09, -0.02], [0.03, 0.15, 0.17, -0.02], [-0.05, 0.12, 0.14, -0.025]], shell); spike([-0.06, 0.05, 0], [-0.2, 0.17, -0.05], 0.07); spike([-0.05, 0.03, -0.05], [-0.14, 0.1, -0.17], 0.05);
  s.joint('foreR', 'armR', [0, -0.29, 0]);
  s.loft([[0.03, 0.065, 0.065], [-0.25, 0.05, 0.05]], { cell: 'sinew', tint: ROTTEN.under });
  s.loft([[-0.05, 0.075, 0.08], [-0.12, 0.1, 0.105], [-0.2, 0.085, 0.09]], shell);
  curve(s, [[0.04, -0.1, 0.04, 0.03], [-0.05, -0.17, 0.03, 0.035], [0.03, -0.24, 0.05, 0.035], [-0.02, -0.33, 0.04, 0.03]], bark); // roots that grew round the grip
  s.loft([[-0.225, 0.06, 0.07], [-0.29, 0.075, 0.09], [-0.34, 0.05, 0.065]], { cell: 'cloth', tint: ROTTEN.glove });
  s.joint('armL', 'body', [0.2, 0.385, 0]);
  s.loft([[0.08, 0.09, 0.1, 0.03], [0.01, 0.19, 0.19, 0.03], [-0.12, 0.13, 0.13, 0.02], [-0.3, 0.1, 0.1]], { ...bark, section: SECTION.slabbed });
  curve(s, [[-0.02, 0.05, 0.08, 0.05], [0.1, -0.06, 0.07, 0.055], [0.03, -0.2, 0.06, 0.05], [0.03, -0.31, 0, 0.05]], root); curve(s, [[0.02, 0.07, -0.08, 0.05], [0.1, -0.1, -0.05, 0.05], [0, -0.28, -0.05, 0.05]], root);
  for (const [y, tx, ty, tz] of [[0.06, 0.2, 0.24, -0.04], [0.02, 0.27, 0.11, 0.03], [-0.08, 0.2, 0, -0.1]]) spike([0.08, y, tz * 0.4], [tx, ty, tz], 0.07);
  s.limb([0.09, -0.02, 0.085], [0.07, -0.13, 0.085], [[0, 0.03, 0.02], [1, 0.012, 0.012]], ember);
  s.joint('foreL', 'armL', [0, -0.29, 0]);
  s.loft([[0.05, 0.1, 0.1], [-0.12, 0.16, 0.15, 0.01], [-0.3, 0.13, 0.12, 0.01], [-0.36, 0.09, 0.08]], { ...bark, section: SECTION.slabbed });
  curve(s, [[0.05, 0.03, 0.05, 0.05], [0.09, -0.12, 0.05, 0.06], [-0.01, -0.25, 0.08, 0.05], [0.02, -0.37, 0.04, 0.04]], root);
  for (const y of [-0.04, -0.14, -0.24]) spike([0.03, y, -0.05], [0.07, y + 0.09, -0.21], 0.06);
  s.slab([[-0.04, 0.05], [0.05, 0.04], [0.04, -0.07], [-0.01, -0.12], [-0.05, -0.04]], 0.022, { cell: 'bone', tint: ROTTEN.white, at: [0.085, -0.13, 0.03], turn: [0, 1.2, 0] }); // a last piece of you
  s.joint('claw', 'foreL', [0.01, -0.36, 0]);
  s.loft([[0.03, 0.09, 0.08], [-0.05, 0.14, 0.09], [-0.09, 0.12, 0.07]], { ...root, section: SECTION.slabbed });
  for (let i = 0; i < FINGERS; i++) {
    const thumb = i === 3, x = thumb ? -0.07 : 0.055 - i * 0.052, long = thumb ? 0.11 : 0.15 - Math.abs(i - 1) * 0.02;
    s.joint('finger' + i, 'claw', [x, thumb ? -0.03 : -0.085, 0.01], [0, 0, thumb ? -0.8 : (1 - i) * 0.16]);
    s.limb([0, 0.02, 0], [0, -long, 0], [[0, 0.045, 0.05], [0.8, 0.034, 0.038], [1, 0.044, 0.048]], bark);
    s.joint('talon' + i, 'finger' + i, [0, -long, 0]);
    curve(s, [[0, 0.01, 0, 0.042], [0, -long * 0.7, 0.01, 0.032], [0, -long * 1.45, 0.055, 0.005]], thorn);
  }
  return s.finish();
}
/** The petals of its ring, and the blade. */
function mould(name) {
  if (parts[name]) return parts[name];
  if (name === 'body') return (parts.body = sculptBody());
  const s = new Sculpt(44);
  s.joint('it', null, [0, 0, 0]);
  if (name === 'petal') {
    s.slab([[-0.05, 0], [0.05, 0], [0.15, 0.4], [0.13, 0.66], [0.075, 0.7], [0.09, 0.84], [0, 1.02], [-0.06, 0.86], [-0.11, 0.8], [-0.1, 0.62], [-0.15, 0.4]], 0.045, { ...rot, peak: 0.03 });
    s.limb([0, 0.05, 0.035], [0, 0.9, 0.035], [[0, 0.04, 0.02], [0.5, 0.045, 0.02], [1, 0.005, 0.01]], ember);
    for (const [y, side] of [[0.3, 1], [0.42, -1], [0.56, 1]]) s.limb([0, y, 0.034], [0.09 * side, y + 0.13, 0.026], [[0, 0.018, 0.012], [1, 0.004, 0.006]], ember);
    s.both(() => s.limb([0.1, 0.24, 0], [0.19, 0.2, -0.05], [[0, 0.05, 0.03], [1, 0.005, 0.005]], thorn));
  } else { // points along +y from the hand
    s.limb([0, -0.22, 0], [0, 0.12, 0], [[0, 0.04, 0.04], [0.5, 0.055, 0.055], [1, 0.05, 0.05]], { cell: 'cloth', tint: ROTTEN.under, section: SECTION.round });
    curve(s, [[0, -0.2, 0, 0.05], [0.03, -0.3, 0, 0.04], [-0.02, -0.38, 0, 0.005]], thorn);
    for (const side of [1, -1]) { curve(s, [[0, 0.1, 0, 0.06], [0.13 * side, 0.12, 0, 0.055], [0.24 * side, side > 0 ? 0.26 : 0.02, 0, 0.006]], thorn); curve(s, [[0.02 * side, 0.1, 0.02, 0.035], [0.09 * side, 0.24, 0.02, 0.03], [0.03 * side, 0.4, 0.03, 0.006]], bark); }
    // A long petal: whole along the back, torn along the edge.
    s.slab([[-0.05, 0.1], [0.05, 0.1], [0.12, 0.4], [0.13, 0.8], [0.12, 1.2], [0.15, 1.5], [0.12, 1.78], [0.02, 1.55], [-0.02, 1.36], [-0.09, 1.3], [-0.06, 1.12], [-0.12, 1], [-0.1, 0.72], [-0.13, 0.56], [-0.09, 0.3]], 0.042, { ...rot, bevel: 0.16 });
    s.slab([[0.075, 0.42], [0.125, 0.45], [0.14, 0.8], [0.128, 1.2], [0.155, 1.5], [0.12, 1.79], [0.085, 1.5], [0.07, 1.1], [0.08, 0.8]], 0.055, { cell: 'bone', tint: ROTTEN.white, bevel: 0.2 }); // where it is still white, it cuts
    s.both(() => s.limb([0.008, 0.14, 0.024], [0.05, 1.5, 0.018], [[0, 0.03, 0.014], [0.4, 0.045, 0.014], [1, 0.004, 0.006]], { ...ember, glow: 1.6 }));
    for (const z of [0.026, -0.026]) for (const [y, l] of [[0.38, 0.16], [0.62, 0.2], [0.88, 0.17], [1.1, 0.12]]) s.limb([0.02, y, z], [-0.075, y + l, z * 0.7], [[0, 0.022, 0.01], [1, 0.004, 0.005]], ember);
  }
  return (parts[name] = s.finish());
}
/** Puts what is left of the body on a figure. Returns everything that grew, if it is wanted: ghosts do without. */
function wear(figure, all) {
  const { joints } = mould('body')(figure.material), name = new Map(Object.entries(joints).map(([n, o]) => [o, n])), grown = {};
  for (const [n, o] of Object.entries(joints)) {
    if (figure.joints[n]) figure.joints[n].geometry = o.geometry;
    else if (all || n === 'maw') { const to = figure.joints[name.get(o.parent)]; if (to) to.add(o); grown[n] = o; }
  }
  return grown;
}
const paint = () => skin({ lava: true, crack: RED, rim: '#ff6a86', burnt: 0, whole: 0.86, lit: 1 });

export class OopsieView {
  constructor(scene) {
    this.scene = scene; this.built = false; this.pose = null;
  }
  /** Only made when it first turns up: most runs never see it. */
  build() {
    this.built = true;
    this.figure = new PlayerFigure(null, ROTTEN, paint());
    this.grown = wear(this.figure, true);
    const { root, joints: j, material } = this.figure;
    root.scale.setScalar(SIZE);
    this.blade = mould('blade')(material).root;
    this.blade.position.set(0, -0.3, 0.02);
    j.foreR.add(this.blade);
    this.ring = new THREE.Group(); this.ring.position.set(0, 0.32, -0.27); j.body.add(this.ring);
    this.petals = Array.from({ length: THORNS.count }, () => { const p = mould('petal')(material).root; this.ring.add(p); return p; });
    this.scene.add(root);
    // Ghosts of where it just was: flat red copies of the whole body.
    this.ghosts = Array.from({ length: GHOSTS }, () => {
      const m = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending });
      const ghost = new PlayerFigure(null, ROTTEN, m); wear(ghost, false); ghost.root.scale.setScalar(SIZE); ghost.root.visible = false;
      this.scene.add(ghost.root);
      return ghost;
    });
    // The blade leaves the shape of its cut in the air.
    this.arc = new THREE.Mesh(new THREE.RingGeometry(1.15, 2.35, 26, 1, 0, 2.7), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, colour: { value: new THREE.Color(RED) } },
      vertexShader: 'varying vec2 at; void main(){ at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float k; uniform vec3 colour; varying vec2 at; void main(){ float a = atan(at.y, at.x) / 2.7, r = (length(at) - 1.15) / 1.2; if (r < 1. - sin(clamp(a, 0., 1.) * 3.1416)) discard; float on = smoothstep(k * 1.8 - 1., k * 1.8, a) * (1. - k); gl_FragColor = vec4(mix(colour, vec3(1.), smoothstep(.75, 1., r)), floor(on * 6. + .5) / 6.); }',
    }));
    this.arc.frustumCulled = false; this.arc.visible = false; this.arc.rotation.order = 'YXZ'; this.scene.add(this.arc); this.cut = 1; this.back = false; this.lag = { ahead: 0, up: 0, turn: 0 };
    // Its eye throws a flare just before the blade comes: this is what you parry.
    this.flare = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, colour: { value: new THREE.Color(RED) } },
      vertexShader: 'varying vec2 at; void main(){ at = uv * 2. - 1.; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * vec2(length(modelMatrix[0].xyz)); gl_Position = projectionMatrix * c; }',
      fragmentShader: 'uniform float k; uniform vec3 colour; varying vec2 at; void main(){ vec2 a = abs(at); float star = .02 / (a.x * a.y * 9. + .02) * (1. - smoothstep(.1, 1., length(at))); gl_FragColor = vec4(mix(colour, vec3(1.), max(0., star - .55)), star * k); }',
    }));
    this.flare.frustumCulled = false; this.flare.visible = false; this.scene.add(this.flare);
    this.now = structuredClone(POSES.heap);
  }
  /** The cut, hanging in the air for a moment. */
  sweep(boss, dt, slashing) {
    const { arc } = this;
    if (slashing && !this.slashed) { this.cut = 0; const side = this.back ? -1 : 1; arc.scale.set(side * 0.85, 0.85, 0.85); arc.rotation.set(-1.25, boss.yaw + Math.PI, side * (this.back ? -0.12 : 0.3)); arc.rotateZ(0.22); }
    this.slashed = slashing;
    this.cut = Math.min(1, this.cut + dt / 0.26);
    arc.visible = this.cut < 1 && boss.state !== 'gone';
    arc.position.set(boss.x, boss.y + 1.45, boss.z); arc.material.uniforms.k.value = this.cut;
  }
  /** Everything that hangs off it or grows on it: coat, rags, claw, mouth and heart. */
  stream(boss, dt, time, bad, jerk) {
    const { grown: g, now, lag } = this, s = Math.sin(boss.yaw), c = Math.cos(boss.yaw), soft = 1 - Math.exp(-7 * dt), hold = (v, most) => Math.max(-most, Math.min(most, v));
    const turn = this.yaw === undefined ? 0 : Math.atan2(Math.sin(boss.yaw - this.yaw), Math.cos(boss.yaw - this.yaw)) / Math.max(dt, 1e-3); this.yaw = boss.yaw;
    lag.ahead += (hold(boss.vx * s + boss.vz * c, 26) - lag.ahead) * soft; lag.up += (hold(boss.vy - (boss.state === 'dive' && boss.did >= 2 && boss.clock < DIVE.wind + DIVE.fall ? 40 : 0), 26) - lag.up) * soft; lag.turn += (hold(turn, 10) - lag.turn) * soft;
    const blown = hold(lag.ahead * 0.06, 1.2), rise = Math.max(0, -lag.up) * 0.07, spin = Math.abs(lag.turn) * 0.1, wild = 1 + Math.min(2, Math.abs(lag.ahead) * 0.08 + spin * 2);
    for (let i = 0; i < COAT; i++) {
      const a = Math.PI + (i / (COAT - 1) - 0.5) * 3.7, wave = Math.sin(time * 2.6 * wild + i * 1.3) * 0.07 * wild; // outwards is a turn below 0 about its own x
      bend(g['coat' + i], -0.16 - Math.max(0, -Math.cos(a) * blown) - rise * 0.6 - spin * 0.8 + Math.max(0, Math.cos(a) * blown * 0.3) + wave, 0, hold(lag.turn * 0.05, 0.4));
      bend(g['hem' + i], 0.1 - rise * 0.35 - spin * 0.4 - Math.max(0, -Math.cos(a) * blown) * 0.4 + Math.sin(time * 2.6 * wild + i * 1.3 - 1.1) * 0.13 * wild, 0, 0);
    }
    for (let i = 0; i < RAGS; i++) { const wave = time * (2.4 + wild) + i * 1.9; bend(g['rag' + i], hold(blown * 0.9 + rise + spin, 2.1) + Math.sin(wave) * 0.1 * wild, 0, Math.cos(wave * 0.7) * 0.12 + hold(lag.turn * 0.08, 0.7)); bend(g['tatter' + i], hold(blown * 0.3 + rise * 0.4, 0.8) + Math.sin(wave - 1.2) * 0.22 * wild, 0, Math.cos(wave * 0.7 - 1) * 0.18); }
    for (let i = 0; i < FINGERS; i++) {
      const twitch = Math.sin(time * 3.1 + i * 1.4) * 0.09 + jerk(30 + i) * 1.5, curl = hold(now.claw, 1);
      bend(g['finger' + i], -0.25 - curl * 0.95 + twitch, 0, 0); bend(g['talon' + i], -0.35 - curl * 1.25 + twitch, 0, 0); // forward is a turn below 0
    }
    bend(g.claw, -0.15 + Math.sin(time * 1.7) * 0.08, 0, Math.sin(time * 1.2) * 0.1);
    bend(g.maw, now.maw * 0.75 + Math.max(0, Math.sin(time * 23)) * 0.12 * now.maw + jerk(40), 0, jerk(41) * 0.4);
    const thud = Math.max(0, Math.sin(time * (boss.enraged ? 11 : 5))) ** 3;
    g.heart.scale.setScalar(boss.state === 'gone' ? 0.6 : 1 + thud * 0.35); g.heart.rotation.z = time * 0.4;
  }
  update(boss, dt, time) {
    if (!boss) { if (this.built) { this.figure.root.visible = this.flare.visible = this.arc.visible = false; for (const g of this.ghosts) g.root.visible = false; } this.pose = null; return; }
    if (!this.built) this.build();
    const { figure, now } = this, { root, joints: j, material } = figure, slashing = boss.state === 'cuts' && boss.did >= 2;
    if (boss.state === 'cuts' && !slashing) this.back = boss.swing % 2 === 1;
    const name = poseOf(boss, this.back), to = POSES[name];
    const quick = ['slash', 'slashback', 'strike', 'plunge', 'guard', 'reel'].includes(name) ? 34 : name.startsWith('wind') ? 16 : boss.state === 'intro' || boss.state === 'mercy' || boss.state === 'dying' ? 3.5 : 10, k = this.pose ? 1 - Math.exp(-quick * dt) : 1;
    this.pose = name;
    for (const joint of Object.keys(to)) {
      if (typeof to[joint] === 'number') now[joint] += (to[joint] - now[joint]) * k;
      else to[joint].forEach((v, i) => { now[joint][i] += (v - now[joint][i]) * k; });
    }
    this.sweep(boss, dt, slashing);
    const walks = boss.state === 'mercy' && boss.pose === 'walk', still = boss.state === 'mercy' || (boss.state === 'intro' && boss.clock < 4.6) || boss.state === 'dying' || boss.state === 'gone';
    const down = boss.state === 'intro' ? 0.55 * (1 - (boss.up ?? 0)) : boss.state === 'dying' ? 0.55 * Math.min(1, Math.max(0, boss.clock - 0.7) / 1.4) : boss.state === 'gone' ? 0.55 : 0;
    const body = { x: boss.x, y: boss.y, z: boss.z, vx: walks ? Math.sin(boss.yaw) * 2.6 : boss.vx * 0.5, vy: boss.vy, vz: walks ? Math.cos(boss.yaw) * 2.6 : boss.vz * 0.5, grounded: still, sliding: false, height: 1.8 };
    figure.update(body, { yaw: boss.yaw + Math.PI, down }, walks ? dt * 0.62 : dt, time);
    // Limbs that jump out of place now and then: worse while it is glitching.
    const bad = Math.min(1, 0.05 + boss.glitch), tick = Math.floor(time * 18), jerk = (n) => { const v = Math.sin(tick * 12.9898 + n * 78.233) * 43758.5453, r = v - Math.floor(v); return r > 1 - bad * 0.5 ? (r - 1 + bad * 0.25) * 3.2 : 0; };
    if (walks) { j.hips.rotation.z += Math.sin(figure.stride) * 0.09; now.armL[0] += Math.sin(figure.stride) * 0.02; } // a limp
    let n = 0;
    for (const joint of ['armR', 'foreR', 'armL', 'foreL']) { const [x, y, z] = now[joint]; j[joint].rotation.set(x + jerk(n++), y, z + jerk(n++) * 0.5); }
    j.body.rotation.x += now.body[0]; j.body.rotation.y += now.body[1] - 0.18; j.body.rotation.z += now.body[2];
    bend(j.head, now.head[0] + jerk(n++), now.head[1] + jerk(n++), now.head[2] + jerk(n++));
    const float = still ? 0 : 1;
    ['thighL', 'shinL', 'thighR', 'shinR'].forEach((joint, i) => { j[joint].rotation.x += (now.legs[i] + Math.sin(time * 1.9 - i * 0.8) * 0.07) * float * (i % 2 ? 1 : -1); });
    this.stream(boss, dt, time, bad, jerk);
    this.blade.rotation.x = Math.PI + now.blade; // straight down the arm when 0
    root.position.x += jerk(20) * 0.12; root.position.z += jerk(21) * 0.12;
    material.userData.flash.value = boss.flash > 0 ? 0.35 : 0;
    material.userData.pulse.value = boss.state === 'gone' ? 0.1 : (boss.enraged ? 1.5 : 1) + Math.sin(time * (boss.enraged ? 14 : 4)) * 0.2;

    // The ring of petals: folded at rest, wide open for the thorns, round its front as a shield.
    const open = boss.state === 'thorns' ? Math.min(1, boss.clock / THORNS.wind) : 0, shield = boss.state === 'guard' ? 1 : 0, wilt = down / 0.55;
    this.open = (this.open ?? 0) + (open - (this.open ?? 0)) * (1 - Math.exp(-12 * dt)); this.shield = (this.shield ?? 0) + (shield - (this.shield ?? 0)) * (1 - Math.exp(-16 * dt));
    this.ring.position.z = -0.27 + this.shield * 0.95;
    this.turning = boss.state === 'thorns' ? 0 : (this.turning ?? 0) + dt * (boss.enraged ? 1.6 : 0.5); this.ring.rotation.z = this.turning;
    this.petals.forEach((p, i) => {
      const a = (i / THORNS.count) * TAU + (boss.state === 'thorns' ? 0.2 : 0), r = 0.2 + this.open * 0.95 + this.shield * 0.12;
      p.visible = i >= boss.loose;
      p.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
      p.rotation.set(-0.25 - wilt * 0.9 + this.shield * 0.35 + Math.sin(time * 1.8 + i * 1.1) * 0.08 * (1 - this.open) - Math.min(0.7, Math.hypot(boss.vx, boss.vz) * 0.025) * (1 - this.shield), 0, a - Math.PI / 2);
      p.scale.setScalar(boss.enraged ? 1.18 : 1);
    });
    this.root = root; root.visible = true;

    this.ghosts.forEach((ghost, i) => {
      const t = boss.trail[boss.trail.length - 1 - i], g = ghost.root;
      g.visible = !!t;
      if (!t) return;
      for (const [key, joint] of Object.entries(ghost.joints)) { joint.quaternion.copy(j[key].quaternion); joint.position.copy(j[key].position); }
      g.position.set(t.x, t.y, t.z); g.rotation.set(0, t.yaw, 0);
      ghost.material.opacity = 0.2 * Math.max(0, 1 - t.age / 0.45);
    });
    const glint = boss.state === 'cuts' && boss.did === 1 ? 1 - Math.abs(boss.clock - 0.4) / 0.4 : boss.state === 'mercy' && boss.pose === 'raise' ? 0.5 : boss.live ? 1 : 0;
    this.flare.visible = glint > 0;
    if (this.flare.visible) { j.head.getWorldPosition(this.flare.position); this.flare.scale.setScalar(boss.live ? 5 : 2.6); this.flare.material.uniforms.k.value = glint; this.flare.material.uniforms.colour.value.set(boss.live ? '#ffd23f' : RED); }
  }
}
