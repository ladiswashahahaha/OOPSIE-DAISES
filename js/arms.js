// Your own hands, as seen from behind the gun. Each is a group with the palm at 0,0,0,
// fingers towards -z and the forearm running back along +z, sized like the guns.
import * as THREE from 'three';

const PIXEL = 0.0125;
const box = (w, h, d, x, y, z, material) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w * PIXEL, h * PIXEL, d * PIXEL), material);
  m.position.set(x * PIXEL, y * PIXEL, z * PIXEL);
  return m;
};
function buildArm(side) {
  const paint = (color) => new THREE.MeshLambertMaterial({ color });
  const glove = paint('#2b2933'), plate = paint('#6d6a7c'), sleeve = paint('#7d1620'), trim = paint('#c9a13a');
  const arm = new THREE.Group();
  arm.add(box(9, 5, 9, 0, -3, 1, glove), box(7, 1.5, 6, 0, -6, 1.5, plate));
  for (let i = 0; i < 4; i++) arm.add(box(1.9, 5, 3, -3.4 + i * 2.25, -1, -4.6, i % 2 ? glove : plate));
  arm.add(box(2.4, 6, 3.4, side * 5, 0, 1, glove)); // thumb
  arm.add(box(8, 7, 5, 0, -3, 8, glove), box(9.5, 8.5, 2.5, 0, -3, 11.5, trim), box(10, 9, 34, 0, -3, 30, sleeve), box(6, 2, 22, 0, -8, 28, plate));
  return arm;
}
export const buildArms = () => ({ left: buildArm(1), right: buildArm(-1) });
