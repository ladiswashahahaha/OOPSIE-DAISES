// Gun settings. Change numbers here to retune a gun.
// spread is in radians. push is how hard each shot shoves you the opposite way
// (gravity pulls at 22 per second, so push x shots per second must beat 22 to hover).
export const GUNS = [
  { name: 'Assault Rifle', auto: true, delay: 0.095, pellets: 1, damage: 13, spread: 0.012, clip: 36, reload: 1.3, kick: 0.006, push: 0.4, shove: 0.6, sound: 'rifle' },
  { name: 'Shotgun', auto: false, delay: 0.95, pellets: 12, damage: 9, spread: 0.06, clip: 8, reload: 1.8, kick: 0.05, push: 12, shove: 1, sound: 'shotgun' },
  {
    name: 'Air Blaster', auto: false, delay: 0.28, clip: 3, kick: 0.03, push: 17, sound: 'air',
    // No damage: a short blast that throws enemies. Charges come back on their own,
    // quickly on the ground and slowly in the air (seconds per charge).
    air: { range: 9, width: 0.75, force: 24, refillGround: 0.8, refillAir: 2.2 },
  },
];
