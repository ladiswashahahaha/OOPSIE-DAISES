// What you can win between waves (see events.js). Every boost lasts for the next wave only, so events
// make a run more varied without making anyone stronger for good. change(s) changes the stats from upgrades.js.
export const BOOSTS = {
  gold: { name: 'Golden Pollen', text: 'Your guns hit 20% harder next wave.', note: '+20% damage', change(s) { for (const g of s.guns) if (g.damage) g.damage *= 1.2; } },
  wind: { name: 'Tailwind', text: 'You run 15% faster next wave, with one extra jump in the air.', note: 'fast feet', change(s) { s.tuning.runSpeed *= 1.15; s.airJumps += 1; } },
  sugar: { name: 'Sugar Rush', text: 'You reload and recharge a third faster next wave.', note: 'quick hands', change(s) { for (const g of s.guns) { if (g.reload) g.reload *= 0.67; if (g.air && !g.nuke) { g.air.refillGround *= 0.67; g.air.refillAir *= 0.67; } } } },
  bark: { name: 'Thick Skin', text: 'Everything hurts you 20% less next wave.', note: '-20% damage taken', change(s) { s.armour *= 0.8; } },
};
