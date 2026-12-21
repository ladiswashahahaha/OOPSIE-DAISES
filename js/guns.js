// Gun settings, plus the models you see in your hand.
import * as THREE from 'three';

// spread is in radians. push is how hard firing shoves you backwards.
export const GUNS = [
  { name: 'Bean Blaster', auto: true, delay: 0.095, pellets: 1, damage: 13, spread: 0.009, clip: 32, reload: 1.1, kick: 0.007, push: 0, sound: 'bean' },
  { name: 'Pollen Popper', auto: false, delay: 0.7, pellets: 10, damage: 10, spread: 0.055, clip: 6, reload: 1.4, kick: 0.05, push: 4, sound: 'popper' },
  { name: 'Boom Bulb', auto: false, delay: 0.8, projectile: { speed: 38, gravity: 6, radius: 4.8, damage: 95, push: 14 }, spread: 0, clip: 4, reload: 1.7, kick: 0.045, push: 0, sound: 'bulb' },
];

export function buildGunModels() {
  const mat = (color) => new THREE.MeshLambertMaterial({ color });
  const ink = mat('#3a2d5c'), yellow = mat('#ffd23f'), pink = mat('#ff6b9d'), green = mat('#62c554'), cream = mat('#fff3d6'), teal = mat('#3fc7c1');
  const group = (...parts) => { const g = new THREE.Group(); g.add(...parts); return g; };
  const box = (w, h, d, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.x = rx; return o; };
  const tube = (r0, r1, l, m, x, y, z) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, l, 18), m); o.rotation.x = Math.PI / 2; o.position.set(x, y, z); return o; };
  const ball = (r, m, x, y, z) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), m); o.position.set(x, y, z); return o; };
  const grip = () => box(0.07, 0.2, 0.09, ink, 0, -0.14, 0.12, 0.3);

  const bean = group(box(0.11, 0.13, 0.42, green, 0, 0, 0), tube(0.032, 0.032, 0.34, ink, 0, 0.02, -0.34), tube(0.05, 0.04, 0.08, yellow, 0, 0.02, -0.5), ball(0.06, yellow, 0, 0.08, 0.02), box(0.06, 0.2, 0.1, yellow, 0, -0.14, -0.08, -0.15), grip());
  const popper = group(box(0.15, 0.13, 0.36, pink, 0, 0, 0.02), tube(0.045, 0.045, 0.46, ink, -0.05, 0.03, -0.36), tube(0.045, 0.045, 0.46, ink, 0.05, 0.03, -0.36), box(0.19, 0.08, 0.16, cream, 0, -0.03, -0.3), tube(0.06, 0.06, 0.03, yellow, -0.05, 0.03, -0.58), tube(0.06, 0.06, 0.03, yellow, 0.05, 0.03, -0.58), grip());
  const bulb = group(tube(0.1, 0.1, 0.5, teal, 0, 0.03, -0.08), tube(0.16, 0.1, 0.14, yellow, 0, 0.03, -0.4), tube(0.115, 0.115, 0.05, ink, 0, 0.03, 0.1), ball(0.09, pink, 0, 0.03, -0.4), box(0.04, 0.09, 0.05, ink, 0, 0.16, -0.1), grip());
  bean.userData.muzzle = 0.56; popper.userData.muzzle = 0.62; bulb.userData.muzzle = 0.5;
  return [bean, popper, bulb];
}
