// Your own hands, as seen from behind the gun. Each is a group with the middle of its grip at
// 0,0,0 and the forearm running back along +z, sized like the guns. The right hand closes round
// a pistol grip; the left one cups the gun from below. userData.curl(k) opens (0) or closes (1) it.
import { Sculpt, SECTION, skin } from './sculpt.js';
import { painted } from './playermodel.js';
import * as THREE from 'three';

const PIXEL = 0.0125; // everything below is in pixels of the gun pictures

function forearm(s, x, y, colours) {
  const at = (px, py, z) => [x + px, y + py, z];
  s.limb(at(0, 0, 3), at(0, 0, 12), [[0, 6.5, 6.5], [0.6, 6, 6], [1, 7.5, 7.5]], { cell: 'ribbed', tint: colours.under });
  s.limb(at(0, 0, 11), at(0, 0, 75), [[0, 7.5, 7.5], [0.3, 10, 10.5], [1, 12, 13]], { cell: 'sinew', tint: colours.under });
  s.limb(at(0, 0, 9.5), at(0, 0, 13), [[0, 10, 10], [1, 11, 11]], { cell: 'plain', tint: colours.gold });
  // White plates that fan open at the wrist like petals.
  for (const [a, reach] of [[0, 0], [0.95, 3], [-0.95, 3], [1.9, 7], [-1.9, 7]]) {
    s.slab([[-3.2, -30], [3.2, -30], [4.6, -8], [3.4, 0], [0, 4], [-3.4, 0], [-4.6, -8]], 1.8, {
      tint: colours.white, cell: 'bone', peak: 0.8, bevel: 0.14,
      at: at(Math.sin(a) * 6.6, Math.cos(a) * 6.6, 14 + reach), turn: [0, 0, -a], tip: -Math.PI / 2 + 0.1,
    });
  }
}

function buildArm(side, colours) {
  const s = new Sculpt(1), glove = { cell: 'cloth', tint: colours.glove }, plate = { cell: 'bone', tint: colours.white };
  const right = side === 'right', fingers = [];
  s.joint('palm', null, [0, 0, 0]);
  if (right) { // palm to the right of the grip, fingers going forward and round it
    s.limb([4.3, -0.5, 5], [4.3, -0.5, -3.4], [[0, 7, 4], [0.5, 9.5, 4.4], [1, 9.4, 3.6]], { ...glove, section: SECTION.slabbed });
    s.limb([1.5, -0.5, 5], [1.5, -0.5, 1.5], [[0, 6.5, 6], [1, 7, 4]], glove);
    s.slab([[-2.6, -3.6], [2.6, -3.2], [3, 2.4], [0, 4], [-3, 2.8]], 1.3, { ...plate, at: [6.6, -0.4, 0.6], turn: [0, Math.PI / 2, 0], peak: 0.7 });
    forearm(s, 2.6, -0.5, colours);
  } else { // palm under the gun, fingers up its far side
    s.limb([-4.6, -4.6, 0], [4.4, -4.6, 0], [[0, 4, 7.5], [0.5, 4.6, 9.4], [1, 3.8, 9.4]], glove);
    s.limb([-1, -4.9, 2], [-1, -4.4, 6], [[0, 7.5, 4.6], [1, 6.5, 6]], glove);
    s.slab([[-3, -3], [3, -3], [3.4, 2.4], [0, 4], [-3.4, 2.4]], 1.3, { ...plate, at: [0, -7, 0.4], turn: [Math.PI / 2, 0, 0], peak: 0.7 });
    forearm(s, -1, -4.4, colours);
  }
  // Four fingers of three parts and a thumb of two. Each hangs along -y in its own space and
  // closes by turning about its x.
  const finger = (name, at, sizes, wide) => {
    let parent = 'palm';
    sizes.forEach((length, i) => {
      const id = name + i;
      s.joint(id, parent, i ? [0, -sizes[i - 1], 0] : at);
      s.loft([[0.4, wide * 0.8, wide * 0.9], [-length * 0.5, wide, wide], [-length - 0.2, wide * 0.8, wide * 0.85]], glove);
      if (i < 2) s.loft([[-0.2, wide * 0.7, 0.7, 0, -wide * 0.5], [-length * 0.5, wide * 1.02, 1, 0, -wide * 0.55], [-length + 0.2, wide * 0.6, 0.6, 0, -wide * 0.5]], { ...plate, section: SECTION.square });
      parent = id;
    });
    fingers.push([name, sizes.length]);
  };
  for (let i = 0; i < 4; i++) {
    const long = [3.6, 4, 3.8, 3.1][i], wide = 2.2;
    if (right) finger('f' + i, [4.9, 3 - i * 2.35, -3.1], [long, long * 0.85, long * 0.6], wide);
    else finger('f' + i, [4.7, -4.4, -3.5 + i * 2.35], [long, long * 0.85, long * 0.6], wide);
  }
  if (right) finger('t', [1.6, 4.1, 2.6], [4.2, 3.4], 2.5);
  else finger('t', [-4.8, -4.4, -1], [3.6, 3], 2.5);

  const look = s.finish()(skin({ rim: '#4a4460', clear: 0 })), { joints } = look;
  // Straight finger directions and curl axes are easier as matrices than as angles.
  const basis = (down, curlTo) => {
    const y = new THREE.Vector3(...down).negate().normalize(), z = new THREE.Vector3(...curlTo).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
  };
  const straight = {}, spin = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);
  for (const [name] of fingers) {
    if (name === 't') straight[name] = right ? basis([-0.55, 0.25, -1], [-1, -0.1, 0.35]) : basis([-0.25, 1, -0.15], [1, 0, 0]);
    else straight[name] = right ? basis([0, 0, -1], [-1, 0, 0]) : basis([0, 1, 0], [-1, 0, 0]);
  }
  const group = new THREE.Group();
  look.root.scale.setScalar(PIXEL);
  group.add(look.root);
  group.userData.curl = (k = 1) => {
    for (const [name, parts] of fingers) for (let i = 0; i < parts; i++) {
      const open = name === 't' ? -0.25 : -0.12, shut = name === 't' ? [0.35, 0.6][i] : [0.3, 1.25, 0.95][i];
      spin.setFromAxisAngle(X, -(open + (shut - open) * k)); // -x turns "down" towards +z
      if (i) joints[name + i].quaternion.copy(spin); else joints[name + i].quaternion.copy(straight[name]).multiply(spin);
    }
  };
  group.userData.curl(1);
  group.userData.joints = joints;
  return group;
}
const both = (colours) => ({ left: buildArm('left', colours), right: buildArm('right', colours) });
export const buildArms = () => both(painted('daisy'));
const repaints = {};
/** Gives arms the colours of a paint job from cosmetics.js. */
export function paintArms(arms, paint) {
  const fresh = repaints[paint] ??= both(painted(paint));
  for (const side of ['left', 'right']) for (const [name, j] of Object.entries(fresh[side].userData.joints)) if (j.isMesh) arms[side].userData.joints[name].geometry = j.geometry;
}
