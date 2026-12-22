// How hard players hit each other in versus mode. Change the numbers here to retune it.
// Guns and upgrades are made for enemies with a lot of health. Between players they do this share of it, and
// nothing ever does more than `most` at once, so nobody with full health is gone in one hit.
export const PVP = { damage: 0.4, most: 70, shove: 0.8 };
export const strength = (damage) => Math.min(PVP.most, Math.max(0, damage) * PVP.damage);
