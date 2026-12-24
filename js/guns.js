// Every weapon in the game. Change numbers here to retune one.
// There are three slots for guns: 0 primary, 1 secondary, 2 gadget. You start with the first weapon of each,
// and The Garden offers the others. The fourth slot, 3, is for what is on your fist: see fists.js. Weapons in one slot should be different, not better than
// each other. Secondaries hit harder than primaries, but have to get closer or shoot slower. See tests/weapons.test.js.
//
// spread is in radians. push is how hard each shot shoves you the opposite way
// (gravity pulls at 22 per second, so push x shots per second must beat 22 to hover).
// row: its row in assets/guns.png. grip, hold, mag, bolt: where the hands go, as [side, along, down] in
// pixels of that picture. barrel: how far down the muzzle is. load: how it reloads, see reload.js.
// zoom: how much closer things look when you aim. scope: you look through a scope, whatever the player's aiming setting is.
// skip: upgrades from upgrades.js that do nothing on it, so the Garden doesn't offer them.
import { FISTS } from './fists.js';

export const SLOTS = ['Primary', 'Secondary', 'Gadget', 'Fist'];

const primary = { slot: 0, load: 'mag', grip: [0, 23, 20], hold: [0, 50, 17], mag: [0, 40, 26], bolt: [-6, 45, 10], barrel: 9.5, thick: 3 };
const secondary = { slot: 1, load: 'mag', grip: [0, 22, 13], hold: [0, 55, 13], mag: [0, 37, 20], bolt: [-6, 43, 8], barrel: 8, thick: 3 };
const gadget = { slot: 2, load: 'charge', auto: false, delay: 0.28, kick: 0.02, grip: [0, 18, 22], hold: [0, 49, 21], barrel: 10, thick: 4 };

export const WEAPONS = [
  // ---------- Primaries ----------
  { ...primary, id: 'rifle', row: 0, zoom: 1.5, name: 'Assault Rifle', text: 'Good at everything, best at nothing.', auto: true, delay: 0.095, pellets: 1, damage: 13, spread: 0.012, clip: 36, reload: 1.3, kick: 0.006, push: 0.4, shove: 0.6, sound: 'rifle' },
  { ...primary, id: 'whacker', row: 3, zoom: 1.3, name: 'Weed Whacker', text: 'Tiny bullets, everywhere at once. Get close.', auto: true, delay: 0.055, pellets: 1, damage: 7.2, spread: 0.05, clip: 64, reload: 1, kick: 0.004, push: 0.2, shove: 0.35, sound: 'whacker' },
  { ...primary, id: 'thorn', row: 4, zoom: 4, scope: true, name: 'Long Thorn', text: 'One careful shot goes through three enemies. Aim for heads.', auto: false, delay: 0.42, pellets: 1, damage: 46, spread: 0, clip: 10, reload: 1.5, kick: 0.022, push: 2, shove: 3, crit: 2.2, pierce: 3, sound: 'thorn' },
  // spin: seconds between shots when it starts turning, and seconds until it is up to speed.
  { ...primary, id: 'sprinkler', row: 5, zoom: 1.35, name: 'Sprinkler', text: 'Slow to get going, then it rains. Never let go.', auto: true, delay: 0.06, spin: { from: 0.22, time: 0.9 }, pellets: 1, damage: 9, spread: 0.028, clip: 150, reload: 2.6, kick: 0.004, push: 0.25, shove: 0.4, sound: 'sprinkler' },
  // focus: burning the same target makes it this many times stronger, over this many seconds.
  { ...primary, id: 'sunlamp', row: 6, zoom: 1.4, name: 'Sunlamp', text: 'Burns hotter the longer you hold it on one enemy. Short reach.', auto: true, delay: 0.07, pellets: 1, damage: 5, focus: { most: 2.4, time: 1.4 }, range: 45, spread: 0, clip: 60, reload: 1.4, kick: 0, push: 0, shove: 0.1, beam: '#ffe25a', sound: 'sunlamp' },
  { ...primary, id: 'wasps', row: 7, zoom: 1.35, name: 'Wasp Nest', text: 'Angry wasps that find their own way. Weak, but they rarely miss.', auto: true, delay: 0.11, pellets: 1, damage: 10, spread: 0.09, clip: 40, reload: 1.5, kick: 0.004, push: 0.3, shove: 0.3, shot: 'wasp', skip: ['bounce'], sound: 'wasps' },
  // comes back to you, cutting on the way out and again on the way back. Catch it and it is loaded again.
  { ...primary, id: 'banana', row: 19, zoom: 1.35, name: 'Bananarang', text: 'Cuts on the way out and on the way back. Catch it to throw it again.', auto: true, delay: 0.46, pellets: 1, damage: 36, passes: 2, spread: 0, clip: 3, reload: 1.3, kick: 0.012, push: 0.6, shove: 1.5, shot: 'banana', skip: ['bounce'], sound: 'banana' },
  // draw: hold to pull, let go to shoot. delay is how long a full pull takes, least the share of damage a quick tap does.
  { ...primary, id: 'bow', row: 20, zoom: 2, name: 'Willow Bow', text: 'Hold to pull, let go to shoot. A full pull goes through everyone.', auto: true, delay: 0.72, draw: { least: 0.22, rest: 0.14 }, pellets: 1, damage: 80, crit: 2, pierce: 5, spread: 0, clip: 12, reload: 1.1, kick: 0.014, push: 1.2, shove: 9, shot: 'arrow', skip: ['bounce'], sound: 'bow' },
  // stick: burrs hold on and then pop. share: how much harder a pop hurts than the hit itself, near: the share of that for whoever is close.
  { ...primary, id: 'burrs', row: 21, zoom: 1.35, name: 'Burr Gun', text: 'Burrs stick to anything. Reload to pop them all at once.', auto: true, delay: 0.12, pellets: 1, damage: 4.8, stick: { share: 2.4, near: 0.35, blast: 3, hold: 1.8 }, spread: 0.022, clip: 24, reload: 1.2, kick: 0.005, push: 0.3, shove: 0.3, shot: 'burr', skip: ['bounce'], sound: 'burrs' },

  // ---------- Secondaries ----------
  { ...secondary, id: 'shotgun', row: 1, zoom: 1.3, load: 'shells', barrel: 6.5, name: 'Shotgun', text: 'Kicks like a horse, both ways.', auto: false, delay: 0.95, pellets: 12, damage: 12.5, spread: 0.06, clip: 8, reload: 1.8, kick: 0.05, push: 12, shove: 1, sound: 'shotgun' },
  { ...secondary, id: 'double', row: 8, zoom: 1.25, load: 'break', barrel: 7.5, name: 'Double Trouble', text: 'Two shells right in the face, then a reload.', auto: false, delay: 0.22, pellets: 12, damage: 10.5, spread: 0.1, clip: 2, reload: 1.5, kick: 0.05, push: 9, shove: 1, skip: ['tube'], sound: 'double' },
  { ...secondary, id: 'pumpkin', row: 9, zoom: 1.4, name: 'Pumpkin Launcher', text: 'Lobs a bomb. The blast throws you too, but never hurts you.', auto: false, delay: 1.05, pellets: 1, damage: 145, blast: 5.5, ride: 13, spread: 0, clip: 4, reload: 1.9, kick: 0.04, push: 3, shove: 11, shot: 'pumpkin', skip: ['choke', 'closetalker'], sound: 'pumpkin' },
  // chain: how many more enemies it jumps to, how far, and the share of damage each next one takes.
  { ...secondary, id: 'lightning', row: 10, zoom: 1.5, name: 'Lightning Rod', text: 'A bolt that jumps from enemy to enemy. Shields mean nothing to it.', auto: false, delay: 0.95, pellets: 1, damage: 122, chain: { more: 4, range: 10, share: 0.7 }, spread: 0, clip: 5, reload: 1.6, kick: 0.03, push: 10, shove: 5, skip: ['choke'], sound: 'lightning' },
  { ...secondary, id: 'saw', row: 11, zoom: 1.4, name: 'Buzz Saw', text: 'A blade that cuts through everyone and bounces off walls.', auto: false, delay: 0.8, pellets: 1, damage: 95, bounces: 6, spread: 0, clip: 6, reload: 1.7, kick: 0.03, push: 8, shove: 4, shot: 'saw', skip: ['choke'], sound: 'saw' },
  // cone: how far the fire reaches, and how wide (the cosine of how far off your aim something may be).
  { ...secondary, id: 'dragon', row: 12, zoom: 1.25, name: 'Snapdragon', text: 'A flamethrower. Hold it down and everything close in front of you burns.', auto: true, delay: 0.1, pellets: 1, damage: 14, cone: { range: 13, width: 0.86 }, burn: { dps: 25, time: 3 }, spread: 0.2, clip: 50, reload: 1.6, kick: 0.002, push: 0.15, shove: 0.5, skip: ['choke'], sound: 'dragon' },
  { ...secondary, id: 'melon', row: 22, zoom: 1.3, name: 'Bowling Melon', text: 'Rolls along the floor and bowls everyone over. Every hit makes it hit harder.', auto: false, delay: 1, pellets: 1, damage: 138, blast: 4, spread: 0, clip: 4, reload: 1.8, kick: 0.04, push: 8, shove: 15, shot: 'melon', skip: ['choke', 'closetalker'], sound: 'melon' },
  // turret: damage is what one gnome does in its whole life, spread over this many shots.
  { ...secondary, id: 'gnome', row: 23, zoom: 1.4, name: 'Garden Gnome', text: 'Throw a gnome. It shoots whoever comes close until it runs out of patience.', auto: false, delay: 0.9, pellets: 1, damage: 170, turret: { shots: 12, every: 0.5, range: 26 }, spread: 0, clip: 3, reload: 2.2, kick: 0.03, push: 3, shove: 1, shot: 'gnome', skip: ['choke', 'closetalker'], sound: 'gnome' },
  // steer: flies wherever its owner looks, turning this many radians per second. more: how much harder it hits after `time` seconds in the air.
  { ...secondary, id: 'pigeon', row: 34, zoom: 1.4, name: 'Homing Pigeon', text: 'Flies wherever you look, then blows up. Steer it round corners. The longer it flies, the harder it hits.', auto: false, delay: 1, pellets: 1, damage: 130, blast: 4.5, steer: { turn: 7, more: 0.35, time: 1.2 }, spread: 0, clip: 4, reload: 1.7, kick: 0.03, push: 5, shove: 10, shot: 'pigeon', skip: ['choke', 'closetalker'], sound: 'pigeon' },

  // ---------- Gadgets ----------
  // None of these do damage: they move you, or they move enemies. The Atom Blossom is the one exception. air holds what the upgrades change:
  // range (metres), force (how hard it throws or pulls) and seconds per charge, on the ground and in the air.
  { ...gadget, id: 'blaster', row: 2, zoom: 1.25, thick: 6, name: 'Air Blaster', text: 'A blast that throws enemies one way and you the other.', clip: 3, kick: 0.03, push: 17, sound: 'air', use: 'blast', air: { range: 9, width: 0.75, force: 24, refillGround: 0.8, refillAir: 2.2 } },
  { ...gadget, id: 'vine', row: 13, zoom: 1.5, name: 'Grapevine', text: 'Pulls you to a wall, or an enemy to you. Jump to let go.', clip: 2, push: 0, sound: 'vine', use: 'hook', skip: ['gust'], air: { range: 38, force: 24, refillGround: 1, refillAir: 2.4 } },
  { ...gadget, id: 'hummingbird', row: 14, zoom: 1.25, name: 'Hummingbird', text: 'Dash where you look. Nothing can hurt you on the way.', clip: 3, push: 17, sound: 'dash', use: 'dash', air: { range: 3, force: 14, refillGround: 1, refillAir: 2.5 } },
  { ...gadget, id: 'tulip', row: 15, zoom: 1.35, name: 'Black Tulip', text: 'A flower that sucks enemies in. Lovely next to an edge.', clip: 1, push: 0, sound: 'toss', use: 'tulip', air: { range: 8, force: 11, hold: 2.2, refillGround: 5, refillAir: 6 } },
  { ...gadget, id: 'shroom', row: 16, zoom: 1.35, name: 'Bounce Shroom', text: 'Grows on any surface. Whatever touches it bounces, you too.', clip: 2, push: 0, sound: 'toss', use: 'shroom', skip: ['gust'], air: { range: 1.5, force: 19, hold: 12, refillGround: 2, refillAir: 3.5 } },
  { ...gadget, id: 'molasses', row: 17, zoom: 1.35, name: 'Molasses Jar', text: 'A sticky cloud. Enemies and bullets crawl, you don\'t.', clip: 1, push: 0, sound: 'toss', use: 'jar', skip: ['gust'], air: { range: 6, force: 1, hold: 5, refillGround: 6, refillAir: 7 } },
  { ...gadget, id: 'swap', row: 25, zoom: 1.6, name: 'Switcheroo', text: 'Trade places with the enemy you look at. Best done over an edge.', clip: 1, push: 0, sound: 'toss', use: 'swap', skip: ['gust'], air: { range: 42, force: 6, refillGround: 3, refillAir: 4 } },
  { ...gadget, id: 'sundial', row: 26, zoom: 1.35, name: 'Sundial', text: 'Puts you back where you were 3 seconds ago, with the health you had. Leaves a shockwave.', clip: 1, push: 0, sound: 'rewind', use: 'rewind', skip: ['gust'], air: { range: 6, force: 16, refillGround: 7, refillAir: 7 } },
  { ...gadget, id: 'bubble', row: 27, zoom: 1.35, name: 'Bubble Wand', text: 'A bubble that floats off with everyone in it. Step in for a ride.', clip: 2, push: 0, sound: 'toss', use: 'bubble', air: { range: 3, force: 3.4, hold: 3, refillGround: 3.5, refillAir: 4.5 } },
  // ride: see scooter.js. You keep shooting your other guns from it. range: how close to you is run over, force: how far they fly.
  // needs: only on offer in The Garden once this is in the Index.
  { ...gadget, id: 'scooter', row: 35, zoom: 1.3, needs: 'gardener', name: "The Gardener's Scooter", text: 'Run people over for health. Tricks reload your guns. Get off mid-combo and it flies on and blows up: bigger combo, bigger bang.', clip: 1, push: 0, sound: 'scootOn', use: 'ride', skip: ['gust'], air: { range: 2.2, force: 13, refillGround: 9, refillAir: 11 } },
  // nuke: the share of its full health that a boss loses, and the damage to practice daisies. In a fight nobody
  // else survives it, not even the ones still on their way: see fallout.js. It starts empty.
  { ...gadget, id: 'nuke', row: 18, zoom: 1.35, name: 'Atom Blossom', text: 'A nuclear bomb. Takes forever to charge, then ends the whole wave.', clip: 1, push: 0, sound: 'toss', use: 'nuke', nuke: { damage: 2000, boss: 0.5 }, skip: ['bell', 'gust', 'frost', 'pollen', 'secondwind', 'mint'], air: { range: 3, force: 26, hold: 6, refillGround: 120, refillAir: 120 } },
];

// The special guns: only from Honest Morel's shop or the machine between waves (see events.js), never in The Garden.
// Each is another weapon with one thing taken much too far, and something you give up for it. from: the weapon it is
// made out of, which it looks and works like. tint: the colours it is painted in. price: max health, for the rest of the run.
const special = (from, more) => ({ ...WEAPONS.find((w) => w.id === from), from, ...more });
export const SPECIALS = [
  special('rifle', { id: 'dahlia', price: 15, name: 'Double Dahlia', text: 'Two bullets for every one. They can\'t agree on a direction.', pellets: 2, damage: 8, spread: 0.034, clip: 28, tint: ['#5a0f3c', '#ff5fa8', '#ffe0f0'] }),
  special('thorn', { id: 'splinter', price: 15, name: 'The Splinter', text: 'Goes through everyone, and heads hate it. Four shots.', damage: 48, pierce: 9, crit: 3.2, clip: 4, tint: ['#10324a', '#3fc8ff', '#e8fbff'] }),
  special('sprinkler', { id: 'monsoon', price: 15, name: 'Monsoon', text: 'Full speed right away. Then a very long reload.', spin: { from: 0.09, time: 0.2 }, clip: 90, reload: 3.4, tint: ['#123a2c', '#28d8a0', '#e4fff4'] }),
  special('wasps', { id: 'hornets', price: 20, name: 'Hornet Hotel', text: 'Fewer guests, much worse tempers. They find their own way.', damage: 31, delay: 0.3, clip: 14, kick: 0.012, tint: ['#4a1408', '#ff7a1a', '#ffe9a0'] }),
  special('double', { id: 'blunder', price: 20, name: "Grandma's Blunderbuss", text: 'Everything in the kitchen drawer, in one go. One go only.', pellets: 28, damage: 8, spread: 0.15, clip: 1, reload: 1.25, delay: 0.3, tint: ['#3c2408', '#e8b02a', '#fff4c0'] }),
  special('pumpkin', { id: 'bluemoon', price: 20, name: 'Blue Moon', text: 'A bomb the size of a shed. Two of them, and then you wait.', damage: 205, blast: 8.5, clip: 2, delay: 1.1, reload: 2.3, tint: ['#141a4a', '#4a78ff', '#dce8ff'] }),
  special('lightning', { id: 'reunion', price: 15, name: 'Family Reunion', text: 'The bolt visits everyone. Nobody gets the full force.', damage: 110, chain: { more: 11, range: 15, share: 0.9 }, clip: 5, tint: ['#2c1048', '#b06aff', '#f4e4ff'] }),
  special('saw', { id: 'pinball', price: 15, name: 'Pinball', text: 'A blade that will not lie down. It just keeps bouncing.', damage: 95, bounces: 18, clip: 6, tint: ['#4a0a12', '#ff3b50', '#ffe0d8'] }),
  special('blaster', { id: 'hiccup', price: 10, name: 'Hiccups', text: 'Six little blasts instead of three big ones.', clip: 6, push: 11, air: { range: 8, width: 0.75, force: 15, refillGround: 0.6, refillAir: 1.5 }, tint: ['#3a4a08', '#c8f02a', '#fbffd8'] }),
  special('tulip', { id: 'bigsip', price: 10, name: 'The Big Sip', text: 'Sucks in half an island, for longer. Takes ages to get thirsty again.', air: { range: 13, force: 13, hold: 3.2, refillGround: 10, refillAir: 12 }, tint: ['#2a0a3a', '#d03ad8', '#ffd8ff'] }),
];
// Given to you, once, by somebody who is sorry: see grudge.js. drink: the health you get back for every drop that lands.
export const GIFTS = [
  special('sunlamp', { id: 'wateringcan', row: 36, name: 'His Watering Can', text: 'Pour it on somebody and they regret it. You are a flower, so you get better from it.', damage: 6.2, focus: { most: 1.8, time: 1.2 }, drink: 0.32, clip: 70, range: 60, beam: '#7fd0ff', sound: 'watercan', load: 'dip', grip: [0, 11, 16], hold: [0, 36, 27], skip: [...(WEAPONS.find((w) => w.id === 'sunlamp').skip ?? [])] }),
];
// The campaign's own guns, built out of an office. You find them one by one, in this order: see campaign.js.
// Whoever wins the campaign has them for good: from then on The Garden offers them too, see offerWeapons in upgrades.js.
// forward: every enemy it hits sends a share of the damage on to a few others nearby. staple: seconds it slows them.
// passive: it is never reloaded, but fills up by itself over this many seconds, also while it is put away.
// drill: shields don't stop it. shout: one blast over everything in front of you, which blows bullets away too.
export const CAMPAIGN = [
  { ...primary, needs: 'campaign', id: 'backspace', row: 37, zoom: 1.5, name: 'The Backspace', text: 'A pistol. It deletes one mistake at a time. Aim for heads.', auto: false, delay: 0.17, pellets: 1, damage: 27, spread: 0.004, clip: 12, reload: 1, kick: 0.014, push: 0.6, shove: 1.2, crit: 2.2, grip: [0, 22, 20], hold: [-2, 25, 23], mag: [0, 21, 28], bolt: [-5, 24, 6], barrel: 8, thick: 4, sound: 'backspace' },
  { ...secondary, needs: 'campaign', id: 'replyall', row: 38, zoom: 1.3, load: 'shells', barrel: 6.5, name: 'The Reply All', text: 'A shotgun that sends a copy to everyone standing nearby. Nobody asked for that.', auto: false, delay: 0.85, pellets: 10, damage: 11.5, forward: { most: 4, range: 9, share: 0.5 }, spread: 0.07, clip: 6, reload: 1.6, kick: 0.05, push: 11, shove: 1.1, sound: 'replyall' },
  { ...primary, needs: 'campaign', id: 'stapler', row: 39, zoom: 1.4, name: 'The Stapler', text: 'Fast and full of staples. Whoever gets one stuck in their shoe walks at half speed.', auto: true, delay: 0.085, pellets: 1, damage: 11, staple: 1.4, spread: 0.022, clip: 45, reload: 1.3, kick: 0.005, push: 0.35, shove: 0.3, beam: '#e4ecff', sound: 'stapler' },
  { ...secondary, needs: 'campaign', id: 'attachment', row: 40, zoom: 1.4, name: 'The Attachment', text: 'A grenade launcher. Shoot the floor and it sends you flying, which never hurts. Two shots, then a long reload.', auto: false, delay: 0.6, pellets: 1, damage: 185, blast: 6, ride: 19, spread: 0, clip: 2, reload: 3.1, kick: 0.04, push: 3, shove: 13, shot: 'post', skip: ['choke', 'closetalker', 'tube'], sound: 'attachment' },
  { ...secondary, needs: 'campaign', id: 'spinner', row: 41, zoom: 1.4, name: 'The Loading Circle', text: 'A slow wheel that grinds through everyone. Nobody can leave while it is loading.', auto: false, delay: 0.9, pellets: 1, damage: 24, wheel: { speed: 11, life: 5, radius: 1.9, every: 0.2, pull: 7 }, spread: 0, clip: 3, reload: 1.9, kick: 0.03, push: 5, shove: 0, shot: 'wheel', skip: ['choke'], sound: 'spinner' },
  { ...primary, needs: 'campaign', id: 'railgun', row: 42, zoom: 2.4, load: 'charge', name: 'The Fiber Cable', text: 'A railgun. Goes through everyone, shields too. No reloading: it charges by itself, even while you use something else.', auto: false, delay: 0.5, pellets: 1, damage: 430, pierce: 99, drill: true, passive: 7, spread: 0, clip: 1, reload: 1, kick: 0.07, push: 15, shove: 6, crit: 1.6, beam: '#5dffc0', barrel: 8.5, skip: ['barrel', 'slipload', 'laststraw'], sound: 'railgun' },
  { ...secondary, needs: 'campaign', id: 'capslock', row: 43, zoom: 1.25, name: 'THE CAPS LOCK', text: 'IT SHOUTS. EVERYONE IN FRONT OF YOU FEELS IT, AND BULLETS TURN TO DUST.', auto: false, delay: 0.95, pellets: 1, damage: 150, shout: { range: 13, width: 0.72 }, spread: 0.1, clip: 4, reload: 1.7, kick: 0.05, push: 13, shove: 17, barrel: 10, skip: ['choke'], sound: 'capslock' },
];
/** What has to be unlocked first, for good. needs: what unlocks it. */
export const LOCKED = [...WEAPONS, ...CAMPAIGN].filter((w) => w.needs);
export const weapon = Object.fromEntries([...WEAPONS, ...SPECIALS, ...GIFTS, ...CAMPAIGN, ...FISTS].map((w) => [w.id, w]));
/** What you start every run with, by slot. */
export const START = ['rifle', 'shotgun', 'blaster', 'fist'];
/** The three guns of those. */
export const GUNS = START.slice(0, 3).map((id) => weapon[id]);
