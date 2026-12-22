// How hard players hit each other in versus mode. Change the numbers here to retune it.
// Guns and upgrades are made for enemies with a lot of health. Between players they do this share of it, and
// nothing ever takes more than `most` percent of somebody's full health at once, so nobody is gone in one hit.
// It is a share so that hitting harder keeps paying off when everyone has grown a lot of health.
export const PVP = { damage: 0.4, most: 70, shove: 0.8 };
export const strength = (damage) => Math.max(0, damage) * PVP.damage;
/** The most one hit can take from this fighter. */
export const mostFor = (f) => (PVP.most / 100) * Math.max(100, f?.maxHealth || 0);
