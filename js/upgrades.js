// The Garden: every upgrade there is, what each level does, and which ones are on offer.
// Numbers only, no graphics. parts.js holds what they look like, gadgets.js how the gadgets work.
import { TUNING } from './player.js';
import { WEAPONS, LOCKED, START, weapon } from './guns.js';
import { FISTS } from './fists.js';
import { PUNCH } from './punch.js';
import { BOOSTS } from './boosts.js';

export const BASE = { health: 100, regenWait: 3, regenRate: 15 };

const pick = (list, level) => (level > 0 ? list[Math.min(level, list.length) - 1] : 0);
const percent = (k) => `${k > 0 ? '+' : ''}${Math.round(k * 100)}%`;
const seconds = (n) => `${Math.round(n * 10) / 10} s`;

// ---------- 1. Body parts ----------
// change(s, level) changes the stats. facts(s) lists what the player should see change: [name, value].
export const BODY = [
  {
    id: 'head', part: 'Head', name: 'Second Bloom', max: 3, text: 'A fresh ring of petals. Your health comes back sooner and faster.',
    change(s, l) { s.regenWait -= 0.5 * l; s.regenRate += 6 * l; },
    facts: (s) => [['Heals after', seconds(s.regenWait)], ['Heals', `${s.regenRate}/s`]],
  },
  {
    id: 'shoulders', part: 'Shoulders', name: 'Bark Plating', max: 4, text: 'Thick layered bark. Every hit hurts less.',
    change(s, l) { s.armour *= 0.93 ** l; },
    facts: (s) => [['Damage taken', `${Math.round(s.armour * 100)}%`]],
  },
  {
    id: 'torso', part: 'Torso', name: 'Heartwood Core', max: 4, text: 'A bigger, tougher trunk. More health.',
    change(s, l) { s.maxHealth += 25 * l; },
    facts: (s) => [['Max health', s.maxHealth]],
  },
  {
    id: 'back', part: 'Back', name: 'Leaf Wings', max: 2, text: 'Press jump again in the air for one more flap. Landing refills it.',
    change(s, l) { s.airJumps = l; },
    facts: (s) => [['Extra jumps in the air', s.airJumps]],
  },
  {
    id: 'arms', part: 'Arms', name: 'Thorn Fists', max: 4, text: 'Knuckles full of thorns. Punches hit harder, throw further and reach further.',
    change(s, l) { s.punch.damage *= 1 + 0.35 * l; s.punch.shove *= 1 + 0.12 * l; s.punch.reach *= 1 + 0.06 * l; },
    facts: (s) => [['Punch damage', Math.round(s.punch.damage * s.fist.damage)], ['Punch reach', percent(s.punch.reach - 1)]],
  },
  {
    id: 'legs', part: 'Legs', name: 'Racing Stems', max: 4, text: 'Pistons in the thighs. You run faster, on the ground and in the air.',
    change(s, l) { s.tuning.runSpeed *= 1 + 0.07 * l; },
    facts: (s) => [['Running speed', `${Math.round(s.tuning.runSpeed * 3.6)} km/h`]],
  },
  {
    id: 'feet', part: 'Feet', name: 'Spring Roots', max: 3, text: 'Coiled roots under the heels. Higher jumps and a harder kick when you slide.',
    change(s, l) { s.tuning.jumpSpeed += 0.7 * l; s.tuning.slideBoost += 0.8 * l; },
    facts: (s) => [['Jump height', `${(s.tuning.jumpSpeed ** 2 / 44).toFixed(1)} m`], ['Slide boost', `+${Math.round(s.tuning.slideBoost * 3.6)} km/h`]],
  },
  {
    id: 'compost', part: 'All over', name: 'Compost', max: Infinity, spare: true, text: 'Everything is grown, so feed it. A little more health.',
    change(s, l) { s.maxHealth += 5 * l; },
    facts: (s) => [['Max health', s.maxHealth]],
  },
];

// ---------- Second growths ----------
// Two for every body part, and a part can only hold one of them: taking the other one replaces it. They change
// how you play instead of making you stronger, so whatever makes the guns hit harder has a price.
// on: the body part it grows on. What the names in s.traits do is in tricks.js, player.js and main.js.
const growth = (on, id, name, text, change, facts) => ({ id, on, name, max: 1, text, change: (s, l) => { if (l) change(s); }, facts });
const yes = (v) => (v ? 'yes' : 'no');
export const GROWTHS = [
  growth('head', 'nightbloom', 'Night Bloom', 'Waiting no longer heals you. Shooting does: part of what your guns hurt comes back as health.', (s) => { s.regenRate = 0; s.traits.drain = 0.05; },
    (s) => [['Healing', s.regenRate ? `${s.regenRate}/s` : 'none'], ['Drained by guns', percent(s.traits.drain ?? 0).replace('+', '')]]),
  growth('head', 'keeneye', 'Keen Eye', 'Headshots hit much harder, everything else a bit softer.', (s) => { s.traits.head = 1.35; s.traits.elsewhere = 0.9; },
    (s) => [['Headshots', percent((s.traits.head ?? 1) - 1)], ['Everywhere else', percent((s.traits.elsewhere ?? 1) - 1)]]),
  growth('shoulders', 'glasspetals', 'Glass Petals', 'Your guns hit harder, and so does everybody else.', (s) => { s.armour *= 1.35; s.traits.glass = 0.12; },
    (s) => [['Gun damage', percent(s.traits.glass ?? 0)], ['Damage taken', `${Math.round(s.armour * 100)}%`]]),
  growth('shoulders', 'stump', 'Stubborn Stump', 'No single hit can take more than 35 health or shove you around. You run slower.', (s) => { s.traits.most = 35; s.tuning.runSpeed *= 0.92; },
    (s) => [['Most per hit', s.traits.most ?? 'no limit'], ['Running speed', `${Math.round(s.tuning.runSpeed * 3.6)} km/h`]]),
  growth('torso', 'ragesap', 'Rage Sap', 'Below 40% health you run faster and your guns hit a lot harder. You have less health.', (s) => { s.maxHealth -= 20; s.traits.rage = 0.25; },
    (s) => [['Gun damage when hurt', percent(s.traits.rage ?? 0)], ['Max health', s.maxHealth]]),
  growth('torso', 'stomach', 'Second Stomach', 'Kills heal a little, and healing can go 50 past full. The extra slowly drains. Resting heals you later.', (s) => { s.traits.over = 50; s.traits.snack = 4; s.regenWait += 1; },
    (s) => [['Health past full', s.traits.over ? `+${s.traits.over}` : 'none'], ['Health per kill', s.traits.snack ?? 0], ['Healing waits', seconds(s.regenWait)]]),
  growth('back', 'glider', 'Seed Glider', 'Hold jump on a long fall and you sail down slowly.', (s) => { s.traits.glide = true; },
    (s) => [['Falling speed', s.traits.glide ? '12 km/h' : 'no limit']]),
  growth('back', 'tailwind', 'Thistledown', 'Your guns hit harder while you are in the air, and softer with your feet on the ground.', (s) => { s.traits.air = 0.15; s.traits.ground = -0.1; },
    (s) => [['In the air', percent(s.traits.air ?? 0)], ['On the ground', percent(s.traits.ground ?? 0)]]),
  growth('arms', 'glove', 'Golden Glove', 'Land a punch or a parry, and your guns hit harder for 4 seconds. Parries heal half.', (s) => { s.traits.glove = 0.2; s.parryHeal = 0.5; },
    (s) => [['Guns, after a punch', percent(s.traits.glove ?? 0)], ['A parry heals', `${s.parryHeal * 100}%`]]),
  growth('arms', 'lunge', 'Lunge Vine', 'Punching throws you at whoever you look at, from far away. The punch itself is softer.', (s) => { s.traits.lunge = 12; s.punch.damage *= 0.75; },
    (s) => [['Lunge from', s.traits.lunge ? `${s.traits.lunge} m` : 'no'], ['Punch damage', Math.round(s.punch.damage * s.fist.damage)]]),
  growth('legs', 'skater', 'Skater Stems', 'Slides hardly slow down and turn much sharper. You run a bit slower.', (s) => { s.tuning.slideDrag *= 0.15; s.tuning.slideSteer *= 2.6; s.tuning.runSpeed *= 0.94; },
    (s) => [['Slide drag', `${(s.tuning.slideDrag * 3.6).toFixed(1)} km/h`], ['Running speed', `${Math.round(s.tuning.runSpeed * 3.6)} km/h`]]),
  growth('legs', 'hopper', 'Hopper Stems', 'Every jump right after landing adds a lot more speed. You run slower.', (s) => { s.tuning.hopGain *= 2.8; s.tuning.runSpeed *= 0.9; },
    (s) => [['Speed per hop', `+${(s.tuning.hopGain * 3.6).toFixed(1)} km/h`], ['Running speed', `${Math.round(s.tuning.runSpeed * 3.6)} km/h`]]),
  growth('feet', 'diveroots', 'Crash Roots', 'In the air, look down and press slide to dive. The landing throws everyone around you.', (s) => { s.traits.dive = { damage: 60, radius: 5.5 }; },
    (s) => [['Dive', yes(s.traits.dive)], ['Landing damage', s.traits.dive?.damage ?? 0]]),
  growth('feet', 'wallroots', 'Wall Roots', 'Press jump next to a wall to kick off it, three times before you have to land.', (s) => { s.wallJumps = 3; },
    (s) => [['Wall jumps', s.wallJumps]]),
];
/** These levels without the growth that would have to make room for this one. */
export function without(levels, id) {
  const u = byId[id], out = { ...levels };
  if (u?.on) for (const o of GROWTHS) if (o.on === u.on && o !== u) delete out[o.id];
  return out;
}

// ---------- 2. Special equipment ----------
// Each level's numbers are read by gadgets.js.
const gadget = (id, name, max, text, numbers, facts, more) => ({
  id, name, max, text, ...more,
  change(s, l) { if (l) s.gadgets[id] = Object.fromEntries(Object.entries(numbers).map(([k, list]) => [k, pick(list, l)])); },
  facts: (s) => (s.gadgets[id] ? facts(s.gadgets[id]) : facts(Object.fromEntries(Object.keys(numbers).map((k) => [k, null]))).map(([k]) => [k, 'none'])),
});
export const EQUIPMENT = [
  gadget('perfume', 'Sonic Perfume', 3, 'A bottle that floats beside you. When something gets close it goes off with a sonic boom, then refills.',
    { bottles: [1, 2, 3], damage: [90, 100, 110], refill: [8, 7.5, 7], trigger: [4.5, 4.5, 4.5], radius: [5.5, 5.5, 6] },
    (n) => [['Bottles', n.bottles], ['Blast damage', n.damage], ['Refills in', `${n.refill} s`]]),
  gadget('whatsapp', 'WhatsApp Perfume', 3, 'Puts the nearest enemies in a group chat. Hurt one and you hurt them all.',
    { members: [3, 4, 5], share: [0.3, 0.4, 0.5], refill: [12, 11, 10], time: [7, 7, 7], reach: [22, 22, 22] },
    (n) => [['Chat members', n.members], ['Damage passed on', percent(n.share).slice(1)], ['New chat every', `${n.refill} s`]]),
  gadget('bee', 'Guard Bee', 3, 'A small angry machine that stings the nearest enemy it can see. A boss counts if you look at it.',
    { bees: [1, 2, 3], damage: [12, 13, 14], every: [0.9, 0.9, 0.9] },
    (n) => [['Bees', n.bees], ['Damage per sting', n.damage]]),
  gadget('petals', 'Petal Shield', 3, 'Three petals circle you and take one whole hit for you. Then they grow back.',
    { refill: [13, 10, 7] },
    (n) => [['Grows back in', `${n.refill} s`]]),
  gadget('cactus', 'Cactus Coat', 3, 'Getting hurt fires a ring of needles at everything around you.',
    { damage: [40, 60, 80], radius: [6, 6.5, 7], wait: [2.5, 2.5, 2.5] },
    (n) => [['Needle damage', n.damage]]),
  gadget('nectar', 'Nectar Pump', 3, 'Every enemy you beat gives some health back.',
    { heal: [5, 8, 12] },
    (n) => [['Health per kill', n.heal]]),
  gadget('stomp', 'Quake Seeds', 3, 'Land hard and the ground bursts. Knocks enemies up and hurts them.',
    { damage: [45, 65, 90], radius: [5, 5.5, 6] },
    (n) => [['Landing damage', n.damage]]),
  gadget('mower', 'Lawn Mower', 3, 'Slide through enemies to cut them down.',
    { damage: [50, 75, 105] },
    (n) => [['Slide damage', n.damage]]),
  gadget('dynamo', 'Speed Dynamo', 3, 'The faster you move, the harder your guns hit.',
    { most: [0.15, 0.25, 0.35] },
    (n) => [['Gun damage at 100 km/h', percent(n.most)]]),
  gadget('spring', 'Second Spring', 1, 'The next time you would die, you come back with half your health. Used up after that.',
    { health: [0.5] },
    (n) => [['Extra life', 1]]),
  gadget('fireflies', 'Firefly Jar', 1, 'Fireflies trace a thin glow around every enemy, near or far, even behind walls.',
    { glow: [1] },
    () => [['Glow around', 'all enemies']]),
  gadget('clover', 'Four-Leaf Clover', 3, 'Now and then you get lucky, and a shot hits three times as hard.',
    { chance: [0.03, 0.05, 0.07] },
    (n) => [['Lucky shots', percent(n.chance).slice(1)]]),
  gadget('garland', 'Daisy Chain', 3, 'Every quick kill after another makes your guns hit harder, up to five. Dawdle and it falls apart.',
    { each: [0.02, 0.03, 0.04], time: [4, 5, 6] },
    (n) => [['Gun damage per kill', percent(n.each)], ['Falls apart after', `${n.time} s`]]),
  gadget('penny', 'Lucky Penny', 3, 'Beat or punch someone and a coin jumps out. Shoot the coin, and the shot flies on to the nearest enemy.',
    { damage: [70, 100, 130] },
    (n) => [['Coin shot damage', n.damage]]),
  gadget('corpse', 'Corpse Flower', 3, 'Whoever you beat goes off in a cloud of stink that hurts everyone around them.',
    { damage: [30, 45, 60], radius: [4, 4.25, 4.5] },
    (n) => [['Stink damage', n.damage]]),
  gadget('cloud', 'Grumpy Cloud', 3, 'A small thundercloud. It drifts to the last enemy you shot and keeps zapping them.',
    { damage: [18, 25, 32], every: [0.9, 0.9, 0.9] },
    (n) => [['Damage per zap', n.damage]]),
  gadget('skates', 'Comet Skates', 3, 'Sliding leaves a trail of fire behind you. You can stand in it, they can\'t.',
    { dps: [18, 26, 34], time: [2.5, 3, 3.5] },
    (n) => [['Fire damage', n.dps && `${n.dps}/s`], ['The trail burns', `${n.time} s`]]),
  gadget('pinwheel', 'Pinwheel', 3, 'Every kill charges your gadget and gives you back your jumps in the air.',
    { charge: [0.35, 0.65, 1] },
    (n) => [['Gadget charge per kill', n.charge && percent(n.charge).slice(1)]]),
  {
    id: 'grease', name: 'Gadget Grease', max: Infinity, spare: true, text: 'Everything is installed, so oil it. All gadgets hit a bit harder.',
    change(s, l) { s.gadgetPower += 0.06 * l; },
    facts: (s) => [['Gadget damage', percent(s.gadgetPower - 1)]],
  },
];

// ---------- 3. Weapon mods ----------
// gun: the slot it goes on, 0 primary, 1 secondary, 2 gadget. A mod stays with its slot when you swap the
// weapon in it, so it has to make sense on all of them, or be in that weapon's skip list in guns.js.
// No mod adds knockback or fire rate to a secondary: they have to stay too slow to fly with.
// Gadgets stay harmless on their own. change(g, level, plain): plain is the weapon without any mods.
const mod = (gun, id, name, max, text, change, facts, more) => ({
  id, gun, name, max, text, ...more,
  change(s, l) { const g = s.guns[gun]; if (l && !g.skip?.includes(id)) change(g, l, weapon[g.id]); },
  facts: (s) => facts(s.guns[gun], weapon[s.guns[gun].id]),
});
const rounds = (g) => ['Shots per second', (1 / g.delay).toFixed(1)];
export const MODS = [
  mod(0, 'seeds', 'Sharp Seeds', 4, 'Heavier, pointier bullets.', (g, l) => { g.damage *= 1 + 0.14 * l; }, (g) => [['Damage per bullet', g.damage.toFixed(1)]]),
  mod(0, 'barrel', 'Hot Barrel', 3, 'Fires faster, and glows about it.', (g, l) => { g.delay *= 0.91 ** l; }, (g) => [rounds(g)]),
  mod(0, 'drum', 'Seed Drum', 3, 'A fat magazine. More bullets before you reload.', (g, l, plain) => { g.clip += Math.max(1, Math.round(plain.clip / 3)) * l; }, (g) => [['Magazine', g.clip]]),
  mod(0, 'bounce', 'Bouncing Beans', 2, 'Bullets that miss bounce off walls into the nearest enemy.', (g, l) => { g.bounce = { damage: 0.4 + 0.25 * l, range: 12 }; }, (g) => [['Bounce damage', g.bounce ? percent(g.bounce.damage).slice(1) : 'none']]),
  mod(0, 'popper', 'Popping Pods', 2, 'Every few bullets, one explodes.', (g, l, plain) => { g.pop = { every: Math.max(2, Math.round((9 - 2 * l) * (0.095 / plain.delay))), damage: 28 + 10 * l, radius: 3 }; }, (g) => [['Exploding bullet', g.pop ? `every ${g.pop.every}th` : 'none'], ['Blast damage', g.pop?.damage ?? 'none']]),
  mod(0, 'laststraw', 'Last Straw', 2, 'The last third of the magazine hits harder. Reload early and you miss out.', (g, l) => { g.last = 0.05 + 0.2 * l; }, (g) => [['Last third of the magazine', g.last ? percent(g.last) : '0%']]),
  mod(0, 'slipload', 'Slip Loader', 2, 'Starting a slide puts bullets back in the magazine.', (g, l) => { g.slip = 0.1 + 0.2 * l; }, (g) => [['Reloaded per slide', g.slip ? `${Math.max(1, Math.round(g.slip * g.clip))}` : 'none']]),

  mod(1, 'bouquet', 'Bigger Bouquet', 3, 'Stuffs more into every shot.', (g, l) => { if (g.pellets > 1) g.pellets += 2 * l; else g.damage *= 1 + l / 6; }, (g) => (g.pellets > 1 ? [['Pellets', g.pellets]] : [['Damage', Math.round(g.damage)]])),
  mod(1, 'quickhands', 'Shell Rack', 3, 'Spare ammo on the side, for quicker reloads.', (g, l) => { g.reload *= 0.82 ** l; }, (g) => [['Reload time', seconds(g.reload)]]),
  mod(1, 'pepper', 'Ghost Pepper', 3, 'Shots that set enemies on fire. Bosses too.', (g, l, plain) => { g.burn = { dps: (plain.burn?.dps ?? 10) + 8 * l, time: 3 }; }, (g) => [['Fire damage', g.burn ? `${g.burn.dps} per second` : 'none']]),
  mod(1, 'choke', 'Long Stem', 2, 'A tighter spread, so far away enemies feel it too.', (g, l) => { g.spread *= 0.72 ** l; g.damage *= 1 + 0.06 * l; }, (g, plain) => [['Spread', percent(g.spread / plain.spread).slice(1)], ['Damage per pellet', g.damage.toFixed(1)]]),
  mod(1, 'tube', 'Deep Pockets', 2, 'Room for more ammo.', (g, l, plain) => { g.clip += Math.max(2, Math.round(plain.clip / 5)) * l; }, (g) => [['Shots before a reload', g.clip]]),
  mod(1, 'quickdraw', 'Quick Draw', 2, 'Hits harder in the first moment after you switch to it.', (g, l) => { g.fresh = 0.05 + 0.15 * l; }, (g) => [['Right after switching', g.fresh ? percent(g.fresh) : '0%']]),
  mod(1, 'closetalker', 'Close Talker', 2, 'Hits harder up close, and softer from far away.', (g, l) => { g.near = { close: 0.05 + 0.15 * l, far: -0.2 }; }, (g) => [['Within 6 m', g.near ? percent(g.near.close) : '0%'], ['Beyond 14 m', g.near ? percent(g.near.far) : '0%']]),
  mod(1, 'mulcher', 'Mulcher', 2, 'Beat someone with it, and they get turned into fresh ammo for it.', (g, l) => { g.mulch = Math.max(l, Math.round(g.clip * 0.1 * l)); }, (g) => [['Shots back per kill', g.mulch ?? 'none']]),

  mod(2, 'tank', 'Extra Lung', 2, 'One more charge.', (g, l) => { g.clip += l; }, (g) => [['Charges', g.clip]]),
  mod(2, 'coil', 'Deep Breath', 3, 'Charges come back faster.', (g, l) => { g.air.refillGround *= 0.87 ** l; g.air.refillAir *= 0.87 ** l; }, (g) => [['Refill in the air', seconds(g.air.refillAir)], ['Refill on the ground', seconds(g.air.refillGround)]]),
  mod(2, 'bell', 'Trumpet Flower', 3, 'A wide mouth. Your gadget reaches further and works harder.', (g, l, plain) => { g.air.range += (plain.air.range / 6) * l; g.air.force *= 1 + 0.12 * l; }, (g, plain) => [['Reach', `${Math.round(g.air.range * 10) / 10} m`], ['Force', percent(g.air.force / plain.air.force - 1)]]),
  mod(2, 'frost', 'First Frost', 2, 'Enemies your gadget touches freeze up and move at half speed.', (g, l) => { g.air.chill = 2 + 1.5 * l; }, (g) => [['Slowed for', g.air.chill ? `${g.air.chill} s` : 'none']]),
  mod(2, 'pollen', 'Sticky Pollen', 2, 'Enemies your gadget touches take extra damage from everything for 5 seconds.', (g, l) => { g.air.mark = 0.1 + 0.15 * l; }, (g) => [['Extra damage', g.air.mark ? percent(g.air.mark) : 'none']]),
  mod(2, 'gust', 'Crosswind', 1, 'Your gadget also clears enemy bullets out of the air.', (g) => { g.air.sweep = true; }, (g) => [['Clears bullets', g.air.sweep ? 'yes' : 'no']]),
  mod(2, 'secondwind', 'Second Wind', 2, 'Using your gadget makes your other guns hit harder for 3 seconds.', (g, l) => { g.air.wind = 0.08 * l; }, (g) => [['Gun damage after using it', g.air.wind ? percent(g.air.wind) : '0%']]),
  mod(2, 'mint', 'Mint Leaf', 1, 'Using your gadget puts out fire, and you start healing right away.', (g) => { g.air.mint = true; }, (g) => [['Healing starts', g.air.mint ? 'at once' : 'after a rest']]),

  mod(0, 'polish0', 'Barrel Polish', Infinity, 'Nothing left to bolt on, so polish it.', (g, l) => { g.damage *= 1 + 0.03 * l; }, (g) => [['Damage per bullet', g.damage.toFixed(1)]], { spare: true }),
  mod(1, 'polish1', 'Pump Polish', Infinity, 'Nothing left to bolt on, so polish it.', (g, l) => { g.damage *= 1 + 0.03 * l; }, (g) => [['Damage per hit', g.damage.toFixed(1)]], { spare: true }),
  mod(2, 'polish2', 'Elbow Grease', Infinity, 'Nothing left to bolt on, so polish it.', (g, l) => { g.air.force *= 1 + 0.02 * l; }, (g, plain) => [['Force', percent(g.air.force / plain.air.force - 1)]], { spare: true }),
];

// ---------- 4. Things the Garden never has ----------
export const KEEPSAKES = [ // what The Oopsie leaves behind
  {
    id: 'scarf', name: 'Torn Scarf', max: 1, text: 'It was red once. Every shot you parry goes back as three.',
    change(s, l) { s.echoes = 2 * l; },
    facts: (s) => [['Shots sent back by a parry', 1 + s.echoes]],
  },
];

export const CATEGORIES = { body: [...BODY, ...GROWTHS], equipment: EQUIPMENT, weapon: MODS };
export const ALL = [...BODY, ...GROWTHS, ...EQUIPMENT, ...MODS, ...KEEPSAKES];
const byId = Object.fromEntries(ALL.map((u) => [u.id, u]));

/** Does this mod do anything on the weapon in its slot? Everything that isn't a mod always fits. */
export const fits = (u, loadout) => u.gun === undefined || !weapon[loadout[u.gun]].skip?.includes(u.id);

/** What a set of levels adds up to. loadout: the weapon id in each slot. boosts: what you won for this wave. paid: health you gave Morel. */
function add(levels, loadout, boosts = [], paid = 0) {
  const s = {
    maxHealth: BASE.health, regenWait: BASE.regenWait, regenRate: BASE.regenRate, armour: 1, airJumps: 0,
    punch: { damage: 1, shove: 1, reach: 1 }, tuning: { ...TUNING }, gadgets: {}, gadgetPower: 1, echoes: 0,
    traits: {}, wallJumps: 0, parryHeal: 1, // from the second growths
    guns: loadout.slice(0, 3).map((id) => weapon[id]).map((g) => ({ ...g, ...(g.air && { air: { ...g.air } }) })),
    fist: weapon[loadout[3]], // punch says how much harder, further and wider it hits
  };
  for (const u of ALL) if (levels[u.id]) u.change(s, levels[u.id]);
  for (const id of boosts) BOOSTS[id].change(s);
  s.maxHealth -= paid;
  return s;
}

/** Everything picked so far in this run. */
export class Build {
  constructor() { this.levels = {}; this.loadout = [...START]; this.passed = []; this.boosts = []; this.paid = 0; this.stats = this.sum(); }
  sum(levels = this.levels, loadout = this.loadout) { return add(levels, loadout, this.boosts, this.paid); }
  /** Something for the next wave only. */
  boost(id) { if (!this.boosts.includes(id)) this.boosts.push(id); this.stats = this.sum(); }
  /** Loses one boost, or all of them. Returns whether that changed anything. */
  forget(id) { const had = this.boosts.length; this.boosts = id ? this.boosts.filter((b) => b !== id) : []; this.stats = this.sum(); return this.boosts.length < had; }
  /** Pays with max health, for good. */
  pay(health) { this.paid += health; this.stats = this.sum(); }
  level(id) { return this.levels[id] ?? 0; }
  full(id) { return this.level(id) >= byId[id].max; }
  take(id) {
    if (this.full(id)) return false;
    this.levels = { ...without(this.levels, id), [id]: this.level(id) + 1 };
    this.stats = this.sum();
    return true;
  }
  /** Takes one away again, for things that get used up. */
  spend(id) { delete this.levels[id]; this.stats = this.sum(); }
  /** What one more level changes: [{ name, now, next }] */
  compare(id) {
    const u = byId[id], next = u.facts(this.sum({ ...without(this.levels, id), [id]: this.level(id) + 1 })), now = u.facts(this.stats);
    return next.map(([name, value], i) => ({ name, now: now[i][1], next: value })).filter((f) => f.now !== f.next);
  }

  /** The second growth that would have to go to make room for this one, if any. */
  rival(id) { const on = byId[id]?.on; return on && GROWTHS.find((u) => u.on === on && u.id !== id && this.level(u.id)); }

  /** The loadout with this weapon in its slot. */
  with(id) { return this.loadout.map((old, slot) => (slot === weapon[id].slot ? id : old)); }
  /** Puts another weapon in its slot. Mods stay with the slot. */
  swap(id) { this.loadout = this.with(id); this.stats = this.sum(); }
  /** What would change by swapping: [{ name, now, next }], with your mods counted in. */
  compareSwap(id) {
    const { slot } = weapon[id], facts = (s) => (slot === 3 ? fistFacts(s) : gunFacts(s.guns[slot])), now = facts(this.stats), next = facts(this.sum(this.levels, this.with(id)));
    return next.map(([name, value], i) => ({ name, now: now[i][1], next: value })).filter((f) => f.now !== f.next);
  }
  /** Names of mods you have that would do nothing on this weapon. They come back if you swap again. */
  asleep(id) { return MODS.filter((m) => m.gun === weapon[id].slot && this.level(m.id) && !fits(m, this.with(id))).map((m) => m.name); }
}
const fistFacts = ({ fist: f, punch }) => [['Damage', Math.round(f.damage * punch.damage)], ['Per second', (1 / f.every).toFixed(1)], ['Reach', `${((f.far ?? f.blast?.range ?? f.dash?.range ?? PUNCH.reach * f.reach) * punch.reach).toFixed(1)} m`]];
function gunFacts(g) {
  if (g.air) return [['Charges', g.clip], ['Refill, ground', seconds(g.air.refillGround)], ['Refill, air', seconds(g.air.refillAir)]];
  const each = `${Math.round(g.damage * 10) / 10}`;
  return [['Damage', g.pellets > 1 ? `${g.pellets} \u00d7 ${each}` : each], ['Per second', (1 / g.delay).toFixed(1)], ['Shots', g.clip], ['Reload', seconds(g.reload)]];
}

function some(list, count, random) {
  if (random.rank) return list.map((o) => [random.rank(o.id ?? o), o]).sort((a, b) => a[0] - b[0]).slice(0, count).map(([, o]) => o); // see daily.js
  const left = list.slice(), out = [];
  while (left.length && out.length < count) out.push(left.splice(Math.floor(random() * left.length), 1)[0]);
  return out;
}
/** How often one of the three weapons on offer is something for your fist instead. */
export const FIST_CHANCE = 0.4;
/** And how often the weapon for a slot is one you had to unlock, once you have. */
export const UNLOCKED_CHANCE = 0.35;
/** has(kind): is this in your Index? Some weapons need it. One gun for every slot, that you don't have and didn't just turn down. Now and then a fist takes the place of one of them. */
export function offerWeapons(build, random = Math.random, has = () => false) {
  const fresh = (list) => some(list.filter((w) => !build.loadout.includes(w.id) && !build.passed.includes(w.id)), 1, random)[0];
  const list = [0, 1, 2].map((slot) => fresh(WEAPONS.filter((w) => w.slot === slot && !w.needs)));
  for (const slot of [0, 1, 2]) {
    const special = fresh(LOCKED.filter((w) => w.slot === slot && has(w.needs)));
    if (special && random() < UNLOCKED_CHANCE) list[slot] = special;
  }
  if (random() < FIST_CHANCE) list[Math.floor(random() * 3)] = fresh(FISTS);
  build.passed = list.map((w) => w.id);
  return list;
}
/** Two mods for one slot. keep: ones that were already on show, kept if they still fit. */
export function offerMods(build, gun, random = Math.random, keep = []) {
  const open = MODS.filter((m) => m.gun === gun && !m.spare && !build.full(m.id) && fits(m, build.loadout)), stay = keep.filter((m) => open.includes(m));
  const list = [...stay, ...some(open.filter((m) => !stay.includes(m)), 2 - stay.length, random)];
  return list.length ? list : [byId[`polish${gun}`]];
}
/** A second growth for each of three body parts, so every visit asks for another choice. Once you have one, the other can still replace it. */
export function offerGrowths(build, random = Math.random) {
  return some([...new Set(GROWTHS.map((u) => u.on))], 3, random).map((on) => some(GROWTHS.filter((u) => u.on === on && !build.full(u.id)), 1, random)[0]);
}
/** For someone who joins a match halfway: as much as the others have picked by now, out of what they could have been offered. */
export function catchUp(build, visits, random = Math.random) {
  for (let n = 0; n < visits; n++) for (const list of Object.values(offer(build, random))) build.take(some(list, 1, random)[0].id);
}
/** What the Garden offers: any body part, three second growths, four special items, and two mods for each gun. */
export function offer(build, random = Math.random) {
  const open = (list) => list.filter((u) => !u.spare && !build.full(u.id));
  const orSpare = (list, spare) => (list.length ? list : [spare]);
  const gear = open(EQUIPMENT);
  let items = some(gear, 4, random);
  // The perfume is the star of the show, so the first visit always has it.
  if (!EQUIPMENT.some((u) => build.level(u.id)) && !items.includes(byId.perfume)) items = [byId.perfume, ...items.slice(1)];
  return {
    body: [...orSpare(open(BODY), byId.compost), ...offerGrowths(build, random)],
    equipment: orSpare(items, byId.grease),
    weapon: [0, 1, 2].flatMap((gun) => offerMods(build, gun, random)),
  };
}
