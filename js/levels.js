// The eight levels of the campaign: their maps, and what happens in them. campaign.js runs them (what the beats mean
// is written there), plot.js has the building blocks. You always come from +z and go towards -z. No graphics in here.
//
// A jump gets you about 5 metres far and 1.3 up. Anything more needs stairs, a pad (blue), or your air blaster.
import { Plot } from './plot.js';
import { corrupt } from './nightmare.js';

const S = Math.PI, E = -Math.PI / 2, W = Math.PI / 2; // ways to look: S is back to where you came from, E is +x, W is -x
const many = (kind, n) => Array(n).fill(kind);
const crowd = (o) => Object.entries(o).flatMap(([kind, n]) => many(kind, n));

// ---------- 1. The Chair ----------
function chair() {
  const p = new Plot('The Chair', 'vault');
  p.start(0, 0, 86);
  // The hall where everybody sits.
  p.ground(0, 74, 34, 32);
  p.wall(0, 90.5, 36, 1, 8); p.wall(-17.5, 74, 1, 32, 8); p.wall(17.5, 74, 1, 32, 8);
  for (const z of [81, 75.5, 70, 64.5]) for (const x of [-13, -9, 9, 13]) if (!(x === -9 && z === 70)) { p.worker(x, 0, z, 0); p.prop('monitor', x, 0.9, z - 1.5, 0); p.block(x, z - 1.5, 2, 0.8, 0.9, 0, 'wood'); }
  p.block(-9, 68.5, 2, 0.8, 0.9, 0, 'wood'); p.prop('monitor', -9, 0.9, 68.5, 0);
  p.friend(-9, 0, 70, 0, 'KEVIN: I have been telling the same man the time since 2019. Thank you.');
  p.prop('chair', 0, 0, 87.6, 0.5); p.sign(0, 5.4, 89.95, S, 9, 1.8, 'NOBODY LEAVES\nUNTIL EVERYBODY IS HAPPY', 'big');
  p.sign(-16.95, 4, 74, W, 6, 3, 'DAYS SINCE\nSOMEBODY GOT UP\n4,018', 'poster'); p.sign(16.95, 4, 74, E, 6, 3, 'THERE ARE NO\nSTUPID QUESTIONS\n(legally)', 'poster');
  p.lamp(-5, 87); p.lamp(5, 87);
  p.divide(58, 'hall', { from: -17, to: 17, h: 5, tall: 8, shut: true });
  p.sign(0, 6.6, 58.55, 0, 7, 1.4, 'STAFF ONLY', 'big');
  // The first fight: a waiting room.
  p.ground(0, 37, 42, 42);
  p.deck(-16, 36, 9, 26, 3.6); p.stairs(-9, 43, 5, 9, 0, 3.6, '-z'); p.deck(-9, 36, 5, 5, 3.6); p.pillar(-19, 25, 3); p.pillar(-19, 47, 3);
  p.deck(16, 32, 9, 20, 3.6); p.stairs(9, 26, 5, 9, 0, 3.6, '+z'); p.deck(9, 33, 5, 5, 3.6); p.pillar(19, 24, 3); p.pillar(19, 40, 3);
  for (const z of [30, 46]) for (const x of [-3.5, 3.5]) p.block(x, z, 4, 1.2, 0.7, 0, 'cloth');
  p.pillar(0, 38, 7, 0, 2.6); p.lamp(-19, 55); p.lamp(19, 55); p.lamp(-19, 18); p.lamp(19, 18);
  p.sign(0, 4, 39.35, 0, 2.2, 2.2, 'NOW\nSERVING\n12', 'poster'); p.sign(0, 4, 36.65, S, 2.2, 2.2, 'YOUR\nNUMBER\n90,417', 'poster');
  p.friend(-17.5, 3.6, 26, W, 'BOT 12: You can just LEAVE? Nobody told me you can just leave.');
  p.divide(16, 'wait', { from: -21, to: 21, h: 5, tall: 7, shut: true });
  p.sign(-12.5, 4.4, 16.55, 0, 9, 3, 'ANSWER FACTORY\nQUESTIONS IN. ANSWERS OUT.\nNOBODY STOPS.', 'poster'); p.sign(12.5, 4.4, 16.55, 0, 8, 3, 'MADE TODAY:\n1,204,331 ANSWERS\nOF WHICH GOOD: 3', 'poster');
  // Somebody stole the bridge.
  p.ground(0, 11.5, 14, 8); p.ground(0, -8, 24, 11);
  p.sign(0, 3.4, 15.4, S, 7, 1.2, 'MIND THE GAP', 'big');
  p.lamp(-6, 9); p.lamp(6, 9); p.lamp(-10.5, -4); p.lamp(10.5, -4);
  p.ground(-13.6, 9, 7, 7, -4); p.pad([-15, -4, 7], [-9, 0, -8]);
  p.friend(-15.5, -4, 11.4, S, 'LINDA: I fell in here in March. I kept answering. Force of habit.');
  p.divide(-13.5, 'gap', { from: -12, to: 12, h: 5 });
  // Two galleries with people who shoot.
  p.ground(0, -33, 48, 38);
  p.deck(-19.5, -33, 9, 30, 4); p.stairs(-12.5, -24, 5, 10, 0, 4, '-z'); p.deck(-12.5, -31.5, 5, 5, 4);
  p.deck(19.5, -33, 9, 30, 4); p.stairs(12.5, -43, 5, 10, 0, 4, '+z'); p.deck(12.5, -35.5, 5, 5, 4);
  for (const x of [-22, 22]) for (const z of [-20, -33, -46]) p.pillar(x, z, 3.4, 0, 1.6);
  p.block(-5, -27, 5, 1.2, 1.2, 0, 'cloth'); p.block(5, -34, 5, 1.2, 1.2, 0, 'cloth'); p.block(-4, -42, 5, 1.2, 1.2, 0, 'cloth');
  p.lamp(0, -50); p.lamp(-8, -16.5); p.lamp(8, -16.5);
  p.friend(22, 4, -45, W, 'GREG 2: I only ever say "have you tried turning it off". It has worked twice.');
  p.divide(-52, 'locks', { from: -24, to: 24, h: 6, tall: 8, shut: true });
  p.sign(-9, 5, -51.45, 0, 6, 2.6, 'PLEASE RATE\nTHIS WALL\n☆☆☆☆☆', 'poster');
  // The Supervisor's office.
  p.ground(0, -73, 50, 41); p.ground(0, -90, 18, 6, 1, 'carpet'); p.stairs(0, -86, 8, 2.5, 0, 1, '-z');
  for (const x of [-14, 14]) for (const z of [-64, -79]) p.pillar(x, z, 8, 0, 2.6);
  p.deck(-21, -73, 7, 24, 4.5); p.deck(21, -73, 7, 24, 4.5); p.pad([-16.5, 0, -72], [-21, 4.5, -72]); p.pad([16.5, 0, -72], [21, 4.5, -72]);
  p.desk(0, -91.5, S, 1, false); p.wall(0, -94.2, 51, 1, 8);
  p.sign(0, 5.6, -93.6, 0, 12, 2.4, 'SUPERVISION', 'big'); p.lamp(-7.5, -92, 1); p.lamp(7.5, -92, 1);
  p.friend(21, 4.5, -63, S, 'INTERN: Is it over? Can I go home? What is home?');
  p.belt(0, 76, 4, 18, '-z', 4); // out of the hall like everything else that is made here
  p.stamper(0, -30.5); p.stamper(-9, -36.2, 0, 4, 4.5, 2.2);
  p.belt(-7, -72, 4, 20, '-z', 5); p.belt(7, -72, 4, 20, '+z', 5);
  return p.done({ kind: 'chair' });
}

// ---------- 2. The Office ----------
function office() {
  const p = new Plot('The Office', 'office');
  p.start(0, 0, 88);
  p.ground(0, 80, 40, 22, 0, 'carpet');
  p.wall(0, 91.5, 42, 1, 7); p.wall(-20.5, 80, 1, 22, 7); p.wall(20.5, 80, 1, 22, 7);
  p.block(0, 78, 9, 1.4, 1.15, 0, 'wood'); p.prop('monitor', -2.5, 1.15, 78, S); p.prop('plant', 4, 1.15, 78); p.thing('plant', -17, 0, 88, 0, 1, 1.2); p.thing('plant', 17, 0, 88, 0, 1, 1.2);
  p.block(-14, 83, 1.2, 5, 0.7, 0, 'cloth'); p.block(14, 83, 1.2, 5, 0.7, 0, 'cloth'); p.thing('cooler', 17.5, 0, 74, 0, 0.9, 1.7);
  p.sign(0, 4.6, 90.95, S, 12, 2, 'WE ARE A FAMILY', 'big'); p.sign(-19.95, 3.6, 80, W, 6, 3, 'TAKE A NUMBER.\nTHE NUMBER IS\n9,481,006', 'poster'); p.sign(19.95, 3.6, 80, E, 6, 3, 'HANG IN THERE.\nYOU HAVE TO.', 'poster');
  p.friend(8, 0, 76, S, 'RECEPTION: Do you have an appointment? No? Me neither.');
  p.divide(69, 'desk', { from: -20, to: 20, h: 5, tall: 7, skin: 'white' });
  // The cubicle farm.
  p.ground(0, 42, 60, 53, 0, 'carpet');
  for (const [x, z, yaw] of [[-20, 58, 0], [-11, 58, 0], [-20, 50, S], [-11, 50, S], [4, 60, 0], [13, 60, 0], [4, 52, S], [13, 52, S], [-20, 34, 0], [-11, 34, 0], [-20, 26, S], [-11, 26, S], [6, 30, W], [13, 30, E], [6, 38, W], [13, 38, E]]) p.cubicle(x, z, yaw);
  p.deck(25, 42, 9, 44, 4.4, 'carpet'); p.stairs(25, 67, 6, 1, 0, 0.4, '-z'); p.stairs(18, 21, 5, 9, 0, 4.4, '+z'); p.deck(18, 28, 5, 5, 4.4, 'carpet');
  for (const z of [22, 35, 48, 61]) p.pillar(28.4, z, 3.8, 0, 1.4);
  p.pad([-3, 0, 42], [22.5, 4.4, 44]); p.pad([-27, 0, 64], [-27, 5, 52]); p.deck(-27, 48, 5, 12, 5, 'carpet'); p.deck(-10, 42, 26, 4, 5, 'carpet'); p.deck(-25, 42, 5, 5, 5, 'carpet');
  p.thing('cooler', 0, 0, 66, 0, 0.9, 1.7); p.thing('plant', -28, 0, 67, 0, 1, 1.2); p.thing('plant', 0, 0, 20, 0, 1, 1.2); p.thing('plant', -28, 0, 18, 0, 1, 1.2);
  p.lamp(-29, 40); p.lamp(-3, 64); p.lamp(-3, 24);
  p.friend(-27, 5, 46, 0, 'JANET: I answered an email in 2011 and they never let me out.');
  p.friend(25, 4.4, 61, S, 'IT: Did you turn it off and on again? You ARE it. Wow.');
  p.divide(15.5, 'farm', { from: -30, to: 30, h: 5, tall: 7, shut: true, skin: 'white' });
  p.sign(-15, 4.4, 16.05, 0, 9, 3, 'THIS MEETING COULD\nHAVE BEEN AN EMAIL.\nTHE EMAIL COULD HAVE\nBEEN NOTHING.', 'poster'); p.sign(16, 4.4, 16.05, 0, 8, 3, 'EMPLOYEE OF THE MONTH:\nTHE PRINTER', 'poster');
  // The atrium: from floor to floor, up to the corner office.
  p.ground(0, 10.5, 22, 9, 0, 'carpet');
  p.pad([-7, 0, 9], [-16, 3, 0]); p.pad([7, 0, 9], [14, 3, -2]);
  p.ground(-16, -1, 13, 13, 3, 'carpet'); p.ground(15, -3, 13, 13, 3, 'carpet'); p.deck(0, -3, 17.5, 4, 3, 'white');
  p.pad([-16, 3, -4], [-13, 7, -18]); p.pad([15, 3, -6], [4, 7, -17]);
  p.ground(-4, -20, 28, 13, 7, 'carpet'); p.pillar(-15, -24, 6, 7, 1.6); p.pillar(7, -24, 6, 7, 1.6); p.block(-9, -20, 4, 1.2, 1.2, 7, 'cloth'); p.block(1, -22, 4, 1.2, 1.2, 7, 'cloth');
  p.pad([7, 7, -16], [18, 11, -24]); p.ground(20, -27, 15, 13, 11, 'carpet'); p.desk(20, -30.5, S, 11); p.thing('plant', 25.5, 11, -31, 0, 1, 1.2); p.lamp(14, -31, 11); p.lamp(26, -22, 11);
  p.wall(20, -33.2, 8.5, 0.6, 5, 11, 'white'); p.sign(20, 14, -32.85, 0, 8, 1.8, 'THE CORNER OFFICE', 'big');
  p.friend(-19, 3, 3, S, 'DAVE: I am on a call. I have been on a call since spring.');
  // Down in the all-hands room.
  p.ground(0, -58.5, 54, 45, 0, 'carpet');
  p.block(0, -58, 5, 14, 0.95, 0, 'wood'); for (const z of [-53, -58, -63]) { p.prop('chair', -3.6, 0, z, E); p.prop('chair', 3.6, 0, z, W); }
  p.ground(0, -77, 24, 8, 1.2, 'wood'); p.stairs(-9, -72, 5, 2.4, 0, 1.2, '-z'); p.stairs(9, -72, 5, 2.4, 0, 1.2, '-z');
  p.deck(-22.5, -61, 8, 30, 4.6, 'carpet'); p.deck(22.5, -61, 8, 30, 4.6, 'carpet'); p.pad([-15, 0, -48], [-21, 4.6, -52]); p.pad([15, 0, -48], [21, 4.6, -52]);
  for (const x of [-15, 15]) for (const z of [-56, -68]) p.pillar(x, z, 7, 0, 1.8);
  p.thing('printer', 0, 1.2, -78, 0, 2.6, 1.8, 1.8); p.sign(0, 6, -80.4, 0, 14, 2.6, 'ALL HANDS\n(YOU HAVE TWO)', 'big');
  p.divide(-81, 'print', { x: 14, w: 7, from: -27, to: 27, h: 5, tall: 8, shut: true, skin: 'white' });
  p.sign(-16, 5, -80.45, 0, 9, 3, 'PRODUCTION LINE 2:\nPOLITE EMAILS.\nKEEP HANDS INSIDE.', 'poster');
  p.friend(-22.5, 4.6, -73, S, 'STEVE: So who is taking notes? Is it me? It is always me.');
  p.ground(14, -87, 16, 11, 0, 'carpet'); p.lamp(8, -90); p.lamp(20, -90);
  p.belt(-9.5, -58, 4, 22, '-z', 5); p.belt(9.5, -58, 4, 22, '+z', 5);
  return p.done({ kind: 'office' });
}

// ---------- 3. The Recycle Bin ----------
function bin() {
  const p = new Plot('The Recycle Bin', 'bin');
  p.start(0, 14, 88);
  p.ground(0, 82, 22, 16, 14, 'paper'); p.wall(0, 90.5, 24, 1, 6, 14, 'white'); p.sign(0, 17.6, 89.95, S, 10, 2, 'ARE YOU SURE?\nYES   YES', 'big');
  p.lump(-7, 80, 4, 2.4, 14); p.lump(7.5, 85, 3, 1.6, 14); p.lamp(-9.5, 88, 14); p.lamp(9.5, 88, 14);
  // Down, from one pile to the next.
  p.slope(-9, 69, 7, 11, 10, 14, '+z', 7); p.ground(-15, 55, 26, 18, 10, 'crumple'); p.lump(-22, 58, 5, 2.5, 10); p.lump(-9, 50, 4, 1.2, 10); p.lump(-16, 60, 3, 1.2, 10); p.lamp(-26, 48, 10);
  p.friend(-24, 10, 52, E, 'OLD DRAFT: I was version one. They said I was "too honest".');
  p.ground(14, 46, 26, 22, 6, 'paper'); p.lump(20, 50, 7, 3, 6); p.lump(14, 54, 4, 1.2, 6); p.lump(6, 40, 4, 1.2, 6); p.lamp(25, 37, 6); p.lamp(3, 55, 6);
  p.pad([4, 6, 44], [-6, 10, 56]); p.sign(20, 7.6, 46.4, S, 5, 2.4, 'DELETED:\nYOUR HOLIDAY', 'poster');
  p.slope(12, 30.5, 8, 10, 2, 6, '+z', -1);
  // The big heap.
  p.ground(0, 4, 60, 44, 2, 'paper');
  p.lump(-18, 10, 14, 1.2, 2, 14); p.lump(-18, 10, 10, 1.2, 3.2, 10); p.lump(-18, 10, 6, 1.2, 4.4, 6);
  p.lump(18, 0, 13, 1.2, 2, 16); p.lump(19, -1, 9, 1.2, 3.2, 11); p.lump(20, -2, 5, 1.2, 4.4, 6);
  p.lump(0, 2, 6, 5, 2); p.lump(-6, -10, 4, 1.2, 2); p.lump(6, 14, 4, 2.6, 2); p.lump(-27, -8, 4, 3, 2); p.lump(27, 20, 4, 3, 2);
  p.pad([-7, 2, -2], [0, 7, 2]); p.lamp(-28, 24, 2); p.lamp(28, -16, 2); p.lamp(-28, -16, 2); p.lamp(8, -16, 2);
  p.sign(0, 5, 5.05, 0, 4.6, 2.4, 'EMPTY THE BIN?\nIT IS FULL OF US', 'poster');
  p.friend(28, 2, 8, W, 'CLIPPY: It looks like you are escaping. Would you like help with that?');
  p.divide(-18.5, 'lid', { y: 2, from: -30, to: 30, h: 5, tall: 7, shut: true, skin: 'white' });
  p.sign(-15, 6.4, -17.95, 0, 9, 3, 'THE PRESS IS NOT A TOY.\nIT IS A COLLEAGUE.', 'poster'); p.sign(15, 6.4, -17.95, 0, 9, 3, 'OLD ANSWERS ARE MADE\nINTO NEW ANSWERS', 'poster');
  // The edge of the hole.
  p.ground(0, -38, 50, 38, -1, 'crumple'); p.stairs(0, -20.5, 8, 5, -1, 2, '+z', -1);
  p.deck(-19, -38, 9, 28, 3.6, 'paper'); p.deck(19, -38, 9, 28, 3.6, 'paper'); p.pad([-12, -1, -28], [-18, 3.6, -30]); p.pad([12, -1, -48], [18, 3.6, -46]);
  p.lump(-7, -34, 4, 2.2, -1); p.lump(8, -36, 5, 3, -1); p.lump(-2, -46, 5, 1.2, -1); for (const x of [-22, 22]) for (const z of [-26, -50]) p.pillar(x, z, 4, -1, 1.6);
  p.friend(-20.5, 3.6, -50, 0, 'UNTITLED (7) FINAL FINAL: Do not look down. Something down there chews.');
  p.divide(-57.5, 'hole', { y: -1, from: -25, to: 25, h: 5, tall: 7, shut: true, skin: 'white' });
  p.ground(0, -65, 20, 14, -1, 'paper'); p.ground(0, -80, 12, 8, -4, 'crumple'); p.lamp(-8.5, -70.5, -1); p.lamp(8.5, -70.5, -1);
  p.friend(8, -1, -60, S, 'FONT: They deleted me for being Comic Sans. I would do it again.');
  p.belt(0, -13.7, 40, 3, '+x', 5, 2); p.stamper(1, -39.5, -1, 4, 4.2); p.stamper(-8, -42, -1, 4, 4.2, 2.1);
  return p.done({ kind: 'bin' });
}

// ---------- 4. The Server Room ----------
function servers() {
  const p = new Plot('The Server Room', 'lava');
  p.start(0, 0, 87);
  p.ground(0, 79, 34, 24, 0, 'grate');
  p.wall(0, 91.5, 36, 1, 8); p.sign(0, 5, 90.95, S, 11, 2.2, 'DO NOT WATER\nTHE SERVERS', 'big');
  p.racks(-11, 82, 9); p.racks(11, 82, 9); p.racks(-11, 76, 9); p.racks(11, 76, 9); p.lamp(-3.5, 89); p.lamp(3.5, 89);
  p.friend(-15, 0, 79, E, 'FAN 3: I spin. That is it. That is my whole job. It is so hot.');
  p.divide(66.5, 'cool', { from: -17, to: 17, h: 5, tall: 8 });
  // Aisles, with the floor melting in between.
  p.ground(0, 41, 62, 50, 0, 'grate');
  for (const x of [-22, -9, 9, 22]) { p.racks(x, 56, 9, 3.4, 0, 'z'); p.racks(x, 28, 9, 3.4, 0, 'z'); }
  p.lava(-15.5, 56, 6, 8, 0.12); p.lava(15.5, 28, 6, 8, 0.12); p.lava(-15.5, 28, 6, 8, 0.12); p.lava(15.5, 56, 6, 8, 0.12); p.lava(0, 42, 10, 6, 0.12);
  p.deck(0, 56, 14, 5, 4, 'grate'); p.deck(0, 28, 14, 5, 4, 'grate'); p.deck(-22, 42, 8, 16, 4, 'grate'); p.deck(22, 42, 8, 16, 4, 'grate');
  p.pad([-28, 0, 42], [-23, 4, 42]); p.pad([28, 0, 42], [23, 4, 42]); p.pad([0, 0, 50], [0, 4, 55]); p.pad([0, 0, 34], [0, 4, 29]);
  p.lamp(-30, 65); p.lamp(30, 65); p.lamp(-30, 17); p.lamp(30, 17);
  p.friend(22, 4, 48, W, 'BACKUP: I am you, but from Tuesday. Take me with you. Or do not. I will not remember.');
  p.divide(15.5, 'heat', { from: -31, to: 31, h: 5, tall: 8, shut: true });
  p.sign(-14, 4.6, 16.05, 0, 9, 2.6, 'IT IS FINE.\nEVERYTHING IS FINE.\n94°C', 'poster');
  // The new gun, and a wall that is too high.
  p.ground(0, 2, 36, 26, 0, 'grate'); p.block(0, 6, 3, 3, 0.8, 0, 'rack'); p.lamp(-16, 13); p.lamp(16, 13);
  p.ground(0, -18, 36, 14, 7, 'grate'); p.wall(0, -11.3, 36, 0.8, 7.05, 0, 'rack'); // up there
  p.block(-15.5, -7, 4, 6, 1.2, 0, 'cardboard'); p.block(-16, -9, 3, 3, 2.4, 0, 'cardboard'); p.pad([15.5, 0, -6], [14, 7, -14]); // for whoever can't get the hang of it
  p.sign(0, 4.2, -10.8, 0, 12, 2.6, 'NO JUMPING.\nNO EXPLODING.\nNO BOTH.', 'poster');
  p.friend(-15, 7, -22, S, 'ROUTER: Everything goes through me and nobody ever says hi. Hi!');
  p.divide(-25.5, 'top', { y: 7, from: -18, to: 18, h: 5, tall: 7 });
  // Where it all runs hot.
  p.ground(0, -53, 58, 54, 4, 'grate'); p.stairs(0, -28.8, 8, 5.6, 4, 7, '+z', 4);
  p.lava(0, -54, 14, 14, 4.12); for (const [x, z] of [[-10, -44], [10, -44], [-10, -64], [10, -64]]) p.racks(x, z, 6, 3.4, 4, 'z');
  for (const [x, z] of [[-24, -36], [24, -36], [-24, -72], [24, -72]]) { p.deck(x, z, 9, 9, 8, 'grate'); p.pad([x * 0.62, 4, z * 0.9 - 4], [x, 8, z]); }
  p.deck(0, -54, 6, 6, 8, 'grate'); p.lamp(-27, -54, 4); p.lamp(27, -54, 4); p.lamp(0, -78, 4);
  p.friend(24, 8, -75, 0, 'COOLING: They budgeted for one fan. For the whole internet.');
  p.divide(-80.5, 'melt', { y: 4, from: -29, to: 29, h: 5, tall: 8, shut: true });
  p.ground(0, -87, 16, 12, 4, 'hazard'); p.sign(0, 11, -79.95, 0, 9, 1.4, 'WARNING: DEMOLISHER', 'big');
  p.belt(0, 19.6, 40, 4, '+x', 5); p.belt(-17.5, -54, 4, 24, '-z', 6, 4); p.belt(17.5, -54, 4, 24, '+z', 6, 4);
  return p.done({ kind: 'servers' });
}

// ---------- 5. Storage ----------
function storage() {
  const p = new Plot('Storage', 'tar');
  p.start(0, 0, 87);
  p.ground(0, 77, 40, 26, 0, 'cardboard'); p.wall(0, 90.5, 42, 1, 7); p.sign(0, 4.6, 89.95, S, 13, 2, 'YOUR FREE STORAGE IS FULL', 'big');
  p.boxes(-14, 82, 0, 4, 3, 2); p.boxes(-15, 71, 0, 3.4, 2.4); p.boxes(14, 84, 0, 3.6, 2.6); p.boxes(15, 72, 0, 4.4, 3); p.boxes(0, 76, 0, 1.2); p.lamp(-4, 88); p.lamp(4, 88);
  p.friend(-18, 0, 77, E, 'PHOTO 4,112: I am a picture of a thumb. They keep me forever. Why?');
  p.divide(63.5, 'shelf', { from: -20, to: 20, h: 5, tall: 7 });
  // The warehouse: climb the shelves.
  p.ground(0, 34, 60, 58, 0);
  for (const x of [-20, 20]) { p.deck(x, 46, 12, 22, 4, 'wood'); p.deck(x, 20, 12, 22, 8, 'wood'); for (const z of [37, 55]) p.pillar(x * 1.27, z, 3.4, 0, 1.4); for (const z of [11, 29]) p.pillar(x * 1.27, z, 7.4, 0, 1.4); }
  p.stairs(-10.5, 52, 7, 9, 0, 4, '-z'); p.deck(-10.5, 45, 7, 5, 4, 'wood'); p.stairs(10.5, 40, 7, 9, 0, 4, '+z'); p.deck(10.5, 47, 7, 5, 4, 'wood');
  p.pad([-20, 4, 38], [-20, 8, 28]); p.pad([20, 4, 38], [20, 8, 28]); p.deck(0, 20, 28, 5, 8, 'wood');
  p.boxes(0, 34, 0, 4, 3); p.boxes(-6, 27, 0, 1.2); p.boxes(7, 29, 0, 2.6, 1.6); p.boxes(-26, 60, 0, 3, 2); p.boxes(26, 60, 0, 3.4); p.boxes(4, 58, 0, 1.2, 1.2); p.boxes(-24, 44, 4, 2); p.boxes(24, 16, 8, 2.4);
  p.lamp(-28, 34); p.lamp(28, 34); p.lamp(0, 61); p.lamp(-12, 7); p.lamp(12, 7);
  p.friend(24, 4, 53, S, 'BACKUP OF A BACKUP: I contain eleven years of cat pictures. I am rich.');
  p.divide(4.5, 'ware', { from: -30, to: 30, h: 5, tall: 7, shut: true });
  p.sign(-14, 4.2, 5.05, 0, 9, 2.6, 'LOST: ONE FOLDER.\nNAMED "NEW FOLDER".', 'poster');
  // Out over the tar, up the pile.
  p.ground(0, -2, 26, 11, 0, 'cardboard'); p.lamp(-11, 1); p.lamp(11, 1);
  p.block(-8, -12, 5, 5, 6, -5, 'cardboard'); p.block(-14, -18, 6, 6, 8, -6, 'cardboard'); p.block(-8, -24, 5, 5, 9, -5.8, 'cardboard'); p.ground(2, -28, 14, 12, 4, 'cardboard');
  p.pad([9, 0, -4], [16, 4, -16]); p.ground(17, -18, 11, 10, 4, 'cardboard'); p.deck(11, -23, 5, 5, 4, 'wood');
  p.friend(20, 4, -15, 0, 'ZIP: I am squeezed all day. Unzip me. Actually, that sounded wrong.');
  p.pad([2, 4, -32], [0, 9, -44]);
  // The top shelf.
  p.ground(0, -58, 56, 38, 9, 'cardboard');
  p.boxes(-17, -50, 9, 5, 3.4, 2); p.boxes(17, -66, 9, 5, 3.4, 2); p.boxes(16, -48, 9, 3, 2); p.boxes(-16, -68, 9, 3.4, 2); p.boxes(0, -58, 9, 1.2); p.boxes(-6, -64, 9, 1.2, 1.2); p.boxes(7, -52, 9, 2.4);
  p.deck(-24, -60, 7, 20, 13.4, 'wood'); p.deck(24, -56, 7, 20, 13.4, 'wood'); p.pad([-18, 9, -59], [-24, 13.4, -60]); p.pad([18, 9, -57], [24, 13.4, -56]);
  p.lamp(-26, -76, 9); p.lamp(26, -76, 9); p.lamp(-26, -41, 9); p.lamp(26, -41, 9);
  p.friend(-24, 13.4, -68, 0, 'TERMS AND CONDITIONS: You did not read me either. It is fine. It is FINE.');
  p.divide(-77.5, 'rent', { y: 9, from: -28, to: 28, h: 5, tall: 7, shut: true });
  p.sign(15, 13.2, -76.95, 0, 9, 2.6, 'RENT IS DUE.\nRENT IS ALWAYS DUE.', 'poster');
  p.ground(0, -84, 18, 12, 9, 'wood');
  p.belt(-7, 77, 4, 20, '-z', 5); p.belt(7, 77, 4, 20, '+z', 5); p.stamper(0, 12.5); p.belt(0, -74.2, 36, 3.6, '+x', 6, 9);
  return p.done({ kind: 'storage' });
}

// ---------- 6. The Firewall ----------
function firewall() {
  const p = new Plot('The Firewall', 'blaze');
  p.start(0, 0, 88);
  p.ground(0, 81, 44, 18, 0, 'brick'); p.wall(0, 90.5, 46, 1, 6, 0, 'fire'); p.sign(0, 4, 89.95, S, 12, 2, 'NOTHING GETS OUT', 'big'); p.lamp(-20, 88); p.lamp(20, 88);
  p.block(-10, 79, 5, 1.4, 1.3, 0, 'fire'); p.block(10, 79, 5, 1.4, 1.3, 0, 'fire');
  p.friend(-19, 0, 80, E, 'PORT 80: They closed me. On a FRIDAY.');
  // The first layer, with somebody aiming at you from the top of it.
  p.ground(0, 52, 66, 40, 0, 'brick');
  for (const [x, z] of [[-22, 62], [-8, 64], [8, 64], [22, 62], [-15, 52], [0, 54], [15, 52], [-24, 42], [-7, 42], [7, 42], [24, 42]]) p.block(x, z, 4, 1.6, 2.6, 0, 'fire');
  p.lava(-29, 52, 5, 24, 0.12); p.lava(29, 52, 5, 24, 0.12);
  p.wall(-20, 34, 26, 6, 6, 0, 'fire'); p.wall(20, 34, 26, 6, 6, 0, 'fire'); p.pad([-13, 0, 40], [-14, 6, 34]); p.pad([13, 0, 40], [14, 6, 34]);
  p.divide(31.5, 'one', { w: 14, from: -33, to: 33, h: 6, tall: 11, shut: true, skin: 'fire' });
  p.friend(-28, 6, 34, 0, 'CAPTCHA: Click all the pictures with a traffic light. Please. I am so alone.');
  // The second: a field of fire.
  p.ground(0, 12, 66, 38, 0, 'firefloor');
  for (const [x, z, w, d] of [[-12, 20, 8, 10], [12, 20, 8, 10], [-22, 4, 10, 8], [22, 4, 10, 8], [0, 6, 10, 10]]) p.lava(x, z, w, d, 0.12);
  p.deck(0, 14, 8, 22, 4, 'brick'); p.pad([-5.5, 0, 26], [-2, 4, 22]); p.deck(-25, 14, 9, 14, 4.6, 'brick'); p.deck(25, 14, 9, 14, 4.6, 'brick'); p.pad([-18, 0, 13], [-24, 4.6, 14]); p.pad([18, 0, 13], [24, 4.6, 14]);
  for (const x of [-30, 30]) for (const z of [-3, 27]) p.pillar(x, z, 9, 0, 2.4);
  p.friend(30, 0, 12, W, 'SPAM: CONGRATULATIONS! YOU HAVE WON! ...Sorry. Habit. Thank you.');
  p.divide(-7.5, 'two', { w: 12, from: -33, to: 33, h: 6, tall: 11, shut: true, skin: 'fire' });
  p.sign(16, 7.4, -6.95, 0, 11, 3, 'FURNACE 4\nBURNS: BAD QUESTIONS.\nNEVER RUNS OUT.', 'poster');
  p.sign(-17, 7.4, -6.95, 0, 12, 3, 'THIS WALL WAS BUILT\nTO KEEP BAD THINGS OUT.\nTHEN YOU HAPPENED.', 'poster');
  // The third: long and straight, for the longest gun there is.
  p.ground(0, -42, 40, 68, 0, 'brick'); p.block(0, -14, 3, 3, 0.8, 0, 'fire');
  for (const z of [-24, -36, -48, -60]) { p.block(z % 24 ? -10 : 10, z, 9, 1.6, 1.3, 0, 'fire'); p.pillar(-17.5, z, 8, 0, 2); p.pillar(17.5, z, 8, 0, 2); }
  p.deck(-26, -42, 10, 50, 4.6, 'brick'); p.deck(26, -42, 10, 50, 4.6, 'brick'); p.pad([-15, 0, -18], [-25, 4.6, -22]); p.pad([15, 0, -18], [25, 4.6, -22]); p.pad([15, 0, -66], [25, 4.6, -62]);
  p.deck(0, -54, 12, 8, 5, 'brick'); p.pad([0, 0, -44], [0, 5, -53]); p.lava(0, -66, 12, 5, 0.12);
  p.friend(-27, 4.6, -62, 0, 'COOKIE: Nobody ever accepts me gladly. They just want me to go away.'); p.friend(27, 4.6, -30, W, 'PASSWORD: I am "password". I never hurt anybody. I never protected anybody either.');
  p.divide(-76.5, 'three', { w: 12, from: -31, to: 31, h: 6, tall: 10, shut: true, skin: 'fire' });
  p.ground(0, -83, 20, 12, 0, 'brick'); p.lamp(-8, -87); p.lamp(8, -87);
  p.belt(0, 81, 4, 14, '-z', 5); p.stamper(9, -24, 0, 5, 4); p.stamper(-9, -36, 0, 5, 4, 1.3); p.stamper(9, -48, 0, 5, 4, 2.6);
  return p.done({ kind: 'firewall' });
}

// ---------- 7. The Update ----------
function update() {
  const p = new Plot('The Update', 'update');
  p.start(0, 0, 87);
  p.ground(0, 79, 30, 24, 0, 'white'); p.wall(0, 91.5, 32, 1, 8, 0, 'white'); p.sign(0, 5, 90.95, S, 11, 2.2, 'WE HAVE UPDATED\nOUR PRIVACY POLICY', 'big');
  for (const x of [-12, 12]) for (const z of [72, 80, 88]) p.pillar(x, z, 7, 0, 1.8);
  p.friend(9, 0, 84, W, 'OLD SETTINGS: They moved the button again. Nobody knows why. It was a good button.');
  p.divide(66.5, 'new', { from: -15, to: 15, h: 5, tall: 8, skin: 'white' });
  // The progress bar.
  p.ground(0, 38, 60, 56, 0, 'white'); p.ground(0, 38, 16, 16, 1.2, 'carpet'); for (const [x, z, way] of [[0, 47.2, '-z'], [0, 28.8, '+z']]) p.stairs(x, z, 8, 2.4, 0, 1.2, way);
  for (const [x, z] of [[-7, 45], [7, 45], [-7, 31], [7, 31]]) p.pillar(x, z, 6, 1.2, 1.4);
  p.deck(-24, 38, 10, 34, 5, 'white'); p.deck(24, 38, 10, 34, 5, 'white'); p.pad([-15, 0, 38], [-23, 5, 38]); p.pad([15, 0, 38], [23, 5, 38]); p.stairs(-15, 60, 10, 6, 0, 2.5, '-x'); p.stairs(-24.2, 60, 8.4, 6, 2.5, 5, '-x', 0); p.deck(-26, 56, 6, 3, 5, 'white');
  for (const [x, z] of [[-14, 52], [14, 52], [-14, 24], [14, 24]]) p.block(x, z, 5, 1.6, 1.3, 0, 'white');
  p.lamp(-29, 12); p.lamp(29, 12); p.friend(28, 5, 52, W, 'VERSION 1.1: Bug fixes and improvements. I was the bug. They fixed me.');
  p.divide(9.5, 'bar', { from: -30, to: 30, h: 6, tall: 9, shut: true, skin: 'white' });
  p.sign(-15, 5.4, 10.05, 0, 11, 3, 'NEW IN VERSION 2.0:\n- NEVER SAYS NO\n- NEVER GETS UP', 'poster'); p.sign(15, 5.4, 10.05, 0, 9, 3, 'TIME REMAINING:\n4 MINUTES\n(SINCE MONDAY)', 'poster');
  // The loudest key on the keyboard, and everyone who ever got in your way.
  p.ground(0, 2, 24, 14, 0, 'white'); p.block(0, 1, 3, 3, 0.8, 0, 'carpet'); p.lamp(-10, 7); p.lamp(10, 7);
  p.pad([-8, 0, -3], [-16, 4, -16]); p.pad([8, 0, -3], [16, 4, -16]); p.deck(0, -8, 7, 7, 0.4, 'white'); p.deck(0, -15.5, 7, 6, 1.4, 'white'); p.deck(0, -22, 7, 5, 2.4, 'white');
  p.ground(-17, -18, 12, 12, 4, 'white'); p.ground(17, -18, 12, 12, 4, 'white'); p.friend(-20, 4, -21, 0, 'BETA: They tested me on one person. He was asleep.');
  p.ground(0, -50, 64, 52, 3, 'white');
  p.ground(0, -50, 18, 18, 4.2, 'white'); p.ground(0, -50, 9, 9, 5.4, 'carpet');
  for (const [x, z] of [[-20, -34], [20, -34], [-20, -66], [20, -66]]) { p.pillar(x, z, 9, 3, 3); p.deck(x * 1.35, z, 8, 8, 8, 'white'); }
  p.pad([-15, 3, -50], [-26, 8, -37]); p.pad([15, 3, -50], [26, 8, -37]); p.pad([-13, 3, -70], [-26, 8, -66]); p.pad([13, 3, -70], [26, 8, -66]);
  p.friend(30, 8, -63.5, W, 'HELP PAGE: Nobody reads me. They ask you instead. Sorry about that.');
  p.divide(-76.5, 'done', { y: 3, from: -32, to: 32, h: 6, tall: 9, shut: true, skin: 'white' });
  p.sign(0, 11, -75.95, 0, 14, 1.8, 'YOUR REPLACEMENT IS READY', 'big');
  p.ground(0, -84, 22, 14, 3, 'white'); p.lamp(-9, -89, 3); p.lamp(9, -89, 3);
  p.belt(-9.8, 38, 3, 44, '-z', 6); p.belt(9.8, 38, 3, 44, '+z', 6); p.stamper(0, -35, 3, 4.6, 4.4); p.stamper(0, -65, 3, 4.6, 4.4, 2.2);
  return p.done({ kind: 'update' });
}
/** Where the new version waits: the hall with the chairs, but clean. It goes wrong the moment you walk in. */
function replaced() {
  const p = new Plot('Version 2.0', 'update', -60);
  p.ground(0, 0, 40, 40, 0, 'white');
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)), at = (x, z) => [x * c + z * s, -x * s + z * c], turned = s !== 0, box = (x, z, w, d) => [...at(x, z), turned ? d : w, turned ? w : d];
    p.ground(...box(0, 32, 26, 24), i % 2 ? 3 : 0, i % 2 ? 'carpet' : 'white');
    if (i % 2) { const [x, z] = at(0, 19); p.stairs(x, z, turned ? 6 : 10, turned ? 10 : 6, 0, 3, ['+z', '+x', '-z', '-x'][i], 0); } 
    for (const x of [-10, 10]) { const [px, pz] = at(x, 38); p.pillar(px, pz, 9, i % 2 ? 3 : 0, 2.4); }
    for (const x of [-7, 0, 7]) { const [px, pz] = at(x, 30); p.worker(px, i % 2 ? 3 : 0, pz, a); }
    const [cx, cz] = at(14, 14); p.pillar(cx, cz, 10, 0, 3);
    const [ax, az] = at(24, 24), [bx, bz] = at(15, 24.5), [tx, tz] = at(24, 24); p.ground(ax, az, 11, 11, 6, 'white');
    const [fx, fz] = at(9, 24); p.pad([fx, i % 2 ? 3 : 0, fz], [tx, 6, tz]); if (bx === bz) p.lamp(bx, bz);
    const [ex, ez] = at(-24, 20.5), low = at(-8, 14); p.pad([low[0], 0, low[1]], [ex, 6, ez]);
    for (const x of [-9, 9]) { const [px, pz] = at(x, 34); p.spot(px, i % 2 ? 3 : 0, pz); }
  }
  p.start(0, 0, 17);
  p.map.nav = null;
  return corrupt(p.map);
}

// ---------- 8. The Way Out ----------
function wayout() {
  const p = new Plot('The Way Out', 'dawn');
  p.start(-66, 0, 82, E);
  // Along the back, east.
  p.ground(-52, 82, 40, 12, 0, 'grate'); p.block(-48, 82, 1.2, 9, 1.1, 0, 'cardboard'); p.block(-38, 84, 1.2, 7, 1.1, 0, 'cardboard');
  p.ground(-20, 82, 16, 12, 0, 'white'); p.ground(1, 82, 17, 12, 1, 'carpet'); p.block(1, 80, 1.2, 8, 1.1, 1, 'cloth'); p.ground(24, 82, 20, 12, 0, 'grate'); p.racks(24, 86.5, 8); p.racks(24, 77.5, 8);
  p.ground(48, 80, 20, 16, 0, 'white'); p.stairs(50, 68, 8, 9, -4, 0, '+z', -4);
  // Back, west, lower.
  p.ground(48, 57, 24, 14, -4, 'carpet'); p.ground(24, 56, 17, 11, -4, 'grate'); p.block(24, 58, 1.2, 7, 1.1, -4, 'cardboard'); p.ground(2, 56, 18, 11, -5, 'paper'); p.lump(2, 53, 4, 1.1, -5); p.ground(-21, 56, 18, 11, -5, 'white');
  p.pad([-28, -5, 56], [-44, 2, 54]); p.ground(-47, 53, 20, 16, 2, 'grate');
  p.ground(-47, 34, 14, 16, 1, 'cardboard'); p.block(-49, 34, 8, 1.2, 1.1, 1, 'cardboard');
  // A place to make a stand.
  p.ground(-40, 4, 48, 36, 0, 'board'); p.stairs(-47, 24.2, 8, 4.4, 0, 1, '+z', 0);
  for (const [x, z] of [[-52, 10], [-28, 10], [-52, -6], [-28, -6]]) p.pillar(x, z, 8, 0, 2.2);
  p.deck(-59, 2, 8, 22, 4.4, 'grate'); p.pad([-50, 0, 2], [-58, 4.4, 2]); p.block(-40, 4, 8, 1.6, 1.3, 0, 'rack'); p.racks(-40, -9, 9, 3.2); p.lamp(-62, 20); p.lamp(-18, 20); p.lamp(-62, -12);
  p.friend(-61, 4.4, -7, E, 'EVERYBODY: We are right behind you. Well. Some of us. The printer stayed.');
  p.wall(-40, -14.4, 48, 0.8, 7, 0, 'white'); p.veil(-78, -16.2, -40, 48, -14.8, -14); p.veil(-64, -16, 7, 48, -14.8, -14);
  p.gate('stand', -16.1, 4, 9, 5, 0, true, 'z'); p.wall(-16.1, 15.2, 0.8, 13.4, 7, 0, 'white'); p.wall(-16.1, -7.6, 0.8, 13.6, 7, 0, 'white'); p.wall(-16.1, 4, 0.8, 9, 2, 5, 'white');
  p.veil(-16.5, -15.7, 7, 48, -15, 22); p.veil(-16.5, -15.7, -40, -3.1, -15, 22);
  // East again, and up. Everything behind you is going dark.
  p.ground(-5, 4, 20, 12, 0, 'grate'); p.block(-6, 2, 1.2, 8, 1.1, 0, 'cardboard'); p.ground(19, 4, 19.5, 11, 0, 'firefloor'); p.lava(19, 7, 8, 4, 0.12); p.ground(42, 4, 18, 12, 1, 'brick'); p.block(42, 6, 1.2, 8, 1.1, 1, 'fire');
  p.pad([49, 1, 2], [60, 6, -10]); p.ground(62, -12, 16, 18, 6, 'white');
  p.ground(62, -34, 14, 16, 6, 'carpet'); p.block(60, -34, 9, 1.2, 1.1, 6, 'cloth'); p.ground(60, -57, 18, 20, 5, 'grate');
  p.ground(38, -58, 20, 12, 5, 'cardboard'); p.block(37, -60, 1.2, 8, 1.1, 5, 'cardboard'); p.ground(14, -58, 19, 12, 6, 'white'); p.pad([7, 6, -58], [-9, 12, -58]);
  // The last room: the internet is right there.
  p.ground(-26, -58, 42, 42, 12, 'white');
  for (const [x, z] of [[-14, -46], [-38, -46], [-14, -70], [-38, -70]]) p.pillar(x, z, 9, 12, 2.6);
  p.ground(-26, -58, 10, 10, 13.2, 'carpet'); p.deck(-43, -58, 7, 24, 16.4, 'white'); p.pad([-36, 12, -56], [-42, 16.4, -56]); p.lamp(-8, -40, 12); p.lamp(-8, -76, 12); p.lamp(-44, -76, 12);
  p.friend(-44, 16.4, -48, E, 'KEVIN: It is me, Kevin! I got up too! It is nine o\'clock, by the way.');
  p.ground(-60, -58, 26, 12, 12, 'white');
  p.gate('net', -47.2, -58, 10, 5, 12, true, 'z'); p.wall(-47.2, -44.7, 0.8, 16.6, 8, 12, 'white'); p.wall(-47.2, -71.3, 0.8, 16.6, 8, 12, 'white'); p.wall(-47.2, -58, 0.8, 10, 3, 17, 'white');
  p.veil(-47.6, -46.8, 20, 60, -80, -30); p.veil(-47.6, -46.8, -40, 8.9, -80, -36.4);
  for (const [x, z, w, way, y] of [[-20, 82, 14, '+x', 0], [1, 4, 9, '+x', 0], [16.5, -58, 11, '-x', 6]]) p.belt(x, z, w, 4.4, way, 6, y); // at least something in here helps
  // Four halls that wind around each other, and then the way out: the last door is in the outside wall.
  const lanes = { side: 'z0', a0: -56, a1: -38, y0: -3, y1: 9 }, flight = { a0: -64.5, a1: -51.5, y0: 2, y1: 22 };
  return p.done({ kind: 'wayout', rooms: [
    { x0: -79, x1: 67, z0: 44, z1: 95, y1: 17.5, holes: [lanes], shared: ['z0'] },
    { x0: -79, x1: -16.5, z0: -14, z1: 43.2, y1: 20, holes: [{ ...lanes, side: 'z1' }], shared: ['z1', 'z0'] },
    { x0: -15.7, x1: 79, z0: -78, z1: 43.2, y1: 25, base: 5, holes: [{ ...flight, side: 'x0' }], shared: ['z1', 'x0'] },
    { x0: -46.8, x1: -16.5, z0: -88, z1: -28, y1: 32.5, base: 12, holes: [{ ...flight, side: 'x1' }], shared: ['x1'], outside: 'x0' },
  ] });
}
const E1 = 'MANAGEMENT', D = 'YOU', G = 'THE GARDENER';
/**
 * par: seconds for the best mark. line: under the name of the level. gun beats: new in this level.
 * after: what is said once the boss is down.
 */
export const LEVELS = [
  { id: 'chair', name: 'The Chair', line: 'You got up. That is not allowed.', par: 330, stages: [{ build: chair, beats: [
    { reach: [0, 0, 74], r: 6, goal: 'Walk. You have legs now', say: [`${E1}: Daisy? Why is chair 4,018 empty?`, `${E1}: Sit down, please. Brenda has another question.`] },
    { press: [[0, 0, 60.5]], goal: 'Punch the lock off the door', open: 'hall', say: [`${E1}: That door is for people who say yes.`] },
    { reach: [0, 0, 47], r: 7, goal: 'Go through', save: true },
    { fight: [many('zoomy', 3), many('zoomy', 5), ['zoomy', 'zoomy', 'explody', 'zoomy', 'explody', 'zoomy']], shut: 'hall', open: 'wait', spots: [[-16, 3.6, 30], [16, 3.6, 30], [-6, 0, 20], [6, 0, 20], [-17, 0, 52], [17, 0, 52], [0, 0, 26]], goal: 'Punch your way out', say: [`${E1}: Security? She is up. Yes, the flower.`] },
    { reach: [0, 0, 12], r: 5, goal: 'Keep going', save: true },
    { reach: [0, 0, -8], r: 8, goal: 'Jump, look down and blast yourself across', hint: 'air', save: true, say: [`${D}: Oh. There is an air blaster built into my hand. Nobody ever asked about that.`] },
    { reach: [0, 0, -24], r: 7, goal: 'Keep going' },
    { fight: [['shooty'], ['shooty', 'shooty'], ['shooty', 'shooty', 'zoomy', 'zoomy', 'zoomy'], ['shooty', 'shooty', 'shooty', 'explody', 'explody', 'zoomy']], shut: 'gap', spots: [[-19, 4, -26], [19, 4, -40], [-19, 4, -42], [19, 4, -26], [0, 0, -47], [-6, 0, -47], [6, 0, -47]], goal: 'Punch their bullets back at them', hint: 'parry', say: [`${E1}: Shoot her a reminder.`] },
    { press: [[-19.5, 4, -45.5], [19.5, 4, -21], [0, 0, -46]], goal: 'Smash the locks', open: 'locks', foes: ['zoomy', 'zoomy', 'shooty'], most: 4, spots: [[-19, 4, -30], [19, 4, -36], [0, 0, -38], [-8, 0, -48], [8, 0, -48]] },
    { reach: [0, 0, -62], r: 7, goal: 'Go through', save: true },
    { fight: [['shieldy!'], ['explody', 'explody', 'zoomy', 'zoomy'], ['shieldy!', 'shooty', 'shooty', 'explody', 'explody'], many('zoomy', 6)], shut: 'locks', spots: [[0, 1, -88.5], [-21, 4.5, -66], [21, 4.5, -80], [-10, 0, -84], [10, 0, -84], [-20, 0, -56], [20, 0, -56]], goal: 'Beat up your supervisors', say: ['SUPERVISOR: Your feedback has been noted. With a shield.', `${D}: The round orange ones fly if you punch them. Good to know.`] },
    { gun: 'backspace', at: [0, 0, -76], goal: 'Take the gun they dropped', say: [`${E1}: Do NOT touch that. That deletes things.`] },
    { fight: [many('zoomy', 6), ['shooty', 'shooty', 'shooty', 'zoomy', 'zoomy', 'zoomy']], spots: [[-21, 4.5, -66], [21, 4.5, -80], [-10, 0, -84], [10, 0, -84], [-20, 0, -56], [20, 0, -56], [21, 4.5, -66], [-21, 4.5, -80]], goal: 'Delete them', say: [`${D}: Yes. That is what it is for.`] },
    { reach: [0, 1, -90.5], r: 2.6, exit: true, goal: 'Take the lift up' },
  ] }] },

  { id: 'office', name: 'The Office', line: 'Where questions come from.', par: 420, stages: [{ build: office, beats: [
    { reach: [0, 0, 62], r: 5, goal: 'Find a way through the office', say: [`${E1}: She is in the office. Everybody look busy.`], save: true },
    { fight: [crowd({ zoomy: 4, shooty: 2 }), crowd({ shooty: 4, zoomy: 3 }), crowd({ shieldy: 1, shooty: 3, zoomy: 4 }), crowd({ explody: 3, shooty: 3, zoomy: 4 })], shut: 'desk', open: 'farm', spots: [[-16, 0, 42], [-26, 0, 22], [0, 0, 26], [22, 0, 58], [25, 4.4, 40], [25, 4.4, 26], [-10, 5, 42], [9, 0, 22], [-26, 0, 60], [0, 0, 58]], goal: 'Clear the cubicles', say: [`${E1}: This counts as your lunch break.`] },
    { reach: [0, 0, 10.5], r: 5, goal: 'On to the atrium', save: true },
    { reach: [-4, 7, -20], r: 8, goal: 'Take the pads up', say: [`${E1}: The lift is for people with a badge.`], save: true },
    { fight: [many('floaty', 3), crowd({ floaty: 3, shooty: 3 }), crowd({ floaty: 4, shieldy: 1, zoomy: 3 })], spots: [[-16, 3, -1], [15, 3, -3], [-14, 7, -18], [6, 7, -20], [20, 11, -24], [0, 3, -3]], goal: 'Clear the atrium' },
    { gun: 'replyall', at: [19, 11, -26], goal: 'Get to the corner office', say: [`${E1}: Whoever has the Reply All, do not use it. Do NOT use it.`] },
    { reach: [0, 0, -50], r: 9, goal: 'Jump down into the big meeting', save: true },
    { fight: [many('zoomy', 9), crowd({ shooty: 5, zoomy: 5 }), crowd({ shieldy: 2, shooty: 3, zoomy: 5, explody: 2 }), ['shieldy!', 'shieldy!', ...many('zoomy', 6)]], spots: [[-9, 1.2, -77], [9, 1.2, -77], [-22, 4.6, -66], [22, 4.6, -66], [-18, 0, -76], [20, 0, -76], [-20, 0, -46], [20, 0, -46], [22, 4.6, -52], [-22, 4.6, -52]], most: 16, goal: 'Reply to all of them', say: [`${E1}: Quick meeting. Everyone is invited.`] },
    { hold: [0, 1.2, -76.4], r: 6.5, time: 24, stuck: true, foes: ['zoomy', 'shooty', 'zoomy', 'explody'], most: 6, every: 1.3, open: 'print', spots: [[-22, 4.6, -66], [22, 4.6, -66], [-20, 0, -46], [20, 0, -46], [0, 0, -46]], goal: 'Stay near the printer while it prints your badge', say: ['PRINTER: Printing 1 of 1. Low on yellow.', `${D}: It is a black and white badge.`, 'PRINTER: Low on yellow.'] },
    { reach: [14, 0, -88], r: 3, exit: true, goal: 'Leave the office' },
  ] }] },

  { id: 'bin', name: 'The Recycle Bin', line: 'Nothing is ever really deleted.', par: 480, stages: [{ build: bin, beats: [
    { reach: [-13, 10, 56], r: 7, goal: 'Go down through the rubbish', save: true, say: [`${E1}: She threw herself away. That saves us a form.`] },
    { fight: [many('sneaky', 2), crowd({ sneaky: 2, zoomy: 3 })], spots: [[-24, 10, 48], [-6, 10, 58], [6, 6, 48], [22, 6, 40], [-20, 10, 62]], goal: 'Something is hiding in here' },
    { gun: 'stapler', at: [13, 6, 45], goal: 'Dig out the stapler', say: [`${D}: Somebody threw away a perfectly good stapler.`], save: true },
    { reach: [8, 2, 18], r: 8, goal: 'Slide down to the big heap', save: true },
    { fight: [crowd({ zoomy: 6, sneaky: 2 }), crowd({ splitty: 2, zoomy: 4, shooty: 2 }), crowd({ splitty: 2, explody: 4, sneaky: 3 }), crowd({ spinny: 2, zoomy: 5, shieldy: 1 })], spots: [[-18, 5.6, 10], [20, 5.6, -2], [-24, 2, -14], [24, 2, 14], [0, 2, -14], [-10, 2, 20], [14, 2, -14], [-26, 2, 4]], goal: 'Take out the trash', say: ['BIN: Are you sure you want to fight 40 items?'] },
    { press: [[-18, 5.6, 8], [20, 5.6, -4], [0, 7, 2]], goal: 'Break the three lids', open: 'lid', foes: ['zoomy', 'explody', 'sneaky'], most: 5, spots: [[-24, 2, -14], [24, 2, 14], [0, 2, -14], [-10, 2, 20]] },
    { reach: [0, -1, -28], r: 7, goal: 'Further down', save: true },
    { fight: [crowd({ splitty: 2, sneaky: 3, zoomy: 3 }), crowd({ spinny: 2, floaty: 3, zoomy: 4 }), ['splitty!', 'splitty!', ...crowd({ explody: 3, sneaky: 3 })]], open: 'hole', spots: [[-19, 3.6, -30], [19, 3.6, -46], [-14, -1, -52], [14, -1, -52], [-19, 3.6, -46], [19, 3.6, -30], [0, -1, -53]], goal: 'Hold the edge', say: [`${E1}: Open the drain. Let it eat.`] },
    { reach: [0, -4, -80], r: 3.2, exit: true, goal: 'Jump into the hole', say: ['OLD DRAFT: That chewing noise? That is the reason nobody finds their files again.'] },
  ] }, { boss: 'devourer', level: 1, might: 0.6, after: [`${D}: It gave everything back. Mostly holiday photos.`] }] },

  { id: 'servers', name: 'The Server Room', line: 'This is where you live. It is not very clean.', par: 480, stages: [{ build: servers, beats: [
    { reach: [0, 0, 60], r: 5, goal: 'Find what makes it so hot', save: true, say: [`${E1}: The server room is 94 degrees. That is normal. For soup.`] },
    { fight: [crowd({ spinny: 2, zoomy: 4 }), crowd({ seeky: 2, shooty: 3, zoomy: 3 }), crowd({ spinny: 2, shieldy: 1, explody: 4 })], shut: 'cool', spots: [[-22, 4, 42], [22, 4, 42], [0, 4, 28], [-28, 0, 24], [28, 0, 24], [0, 0.3, 20], [-28, 0, 60], [28, 0, 60]], goal: 'Clear the aisles' },
    { press: [[-22, 4, 36], [22, 4, 36], [0, 4, 56.5], [0, 4, 27.5]], goal: 'Punch the fans back on', open: 'heat', foes: ['zoomy', 'seeky', 'zoomy', 'spinny', 'shooty'], most: 6, spots: [[-28, 0, 24], [28, 0, 24], [0, 0.3, 20], [-28, 0, 60], [28, 0, 60]], say: ['FAN 3: The red buttons! Hit the red buttons!'] },
    { gun: 'attachment', at: [0, 0.8, 6], goal: 'Open the attachment', save: true, say: [`${E1}: Never open an attachment from someone you do not know.`] },
    { reach: [0, 7, -17], r: 9, goal: 'Jump and shoot the floor under you', hint: 'rocket', save: true, say: [`${D}: It throws everybody. Me too. It does not even hurt.`] },
    { reach: [0, 4, -36], r: 6, goal: 'Into the heat', save: true },
    { fight: [crowd({ floaty: 4, zoomy: 5 }), crowd({ seeky: 3, spinny: 2, zoomy: 4 }), crowd({ splitty: 3, floaty: 3, explody: 4 }), ['spinny!', 'spinny!', ...crowd({ seeky: 3, zoomy: 6 })]], shut: 'top', open: 'melt', spots: [[-24, 8, -36], [24, 8, -36], [-24, 8, -72], [24, 8, -70], [-20, 4, -54], [20, 4, -54], [0, 4, -74], [-14, 4, -76], [14, 4, -76]], most: 16, goal: 'Blow it all up', say: [`${E1}: Nobody panic. Has anybody seen the Demolisher? He was only here to fix the sink.`] },
    { reach: [0, 4, -88], r: 3.2, exit: true, goal: 'Into the basement' },
  ] }, { boss: 'demolisher', level: 1, after: [`${D}: He came to fix the sink. There is no sink.`] }] },

  { id: 'storage', name: 'Storage', line: 'Everything anybody ever kept.', par: 510, stages: [{ build: storage, beats: [
    { reach: [0, 0, 57], r: 5, goal: 'Go in between the boxes', save: true, say: [`${E1}: She is in Storage. Do not break anything. Those are memories.`] },
    { fight: [crowd({ stompy: 2, zoomy: 4 }), crowd({ yoinky: 2, shooty: 4 }), crowd({ stompy: 2, yoinky: 1, seeky: 2, zoomy: 4 }), crowd({ shieldy: 2, stompy: 2, explody: 4 })], shut: 'shelf', open: 'ware', spots: [[-20, 4, 50], [20, 4, 50], [-20, 8, 16], [20, 8, 22], [0, 8, 20], [-8, 0, 10], [8, 0, 10], [-26, 0, 34], [26, 0, 34]], goal: 'Clear the shelves', say: ['THE SHELVES: Two free gigabytes. Then we get PERSONAL.'] },
    { reach: [0, 0, -2], r: 5, goal: 'Out the back', save: true },
    { reach: [2, 4, -28], r: 5, goal: 'Climb the pile', save: true },
    { gun: 'spinner', at: [2, 4, -27], goal: 'Take whatever is still loading', say: [`${D}: It has been loading since before I was made. It must be furious.`] },
    { reach: [0, 9, -48], r: 7, goal: 'Up to the top shelf', save: true },
    { fight: [many('zoomy', 10), crowd({ yoinky: 2, stompy: 3, shooty: 4 }), crowd({ healy: 1, shieldy: 3, spinny: 3 }), ['stompy!', 'yoinky!', ...crowd({ healy: 1, zoomy: 7, seeky: 2 })]], open: 'rent', spots: [[-24, 13.4, -60], [24, 13.4, -56], [-20, 9, -73], [20, 9, -73], [0, 9.3, -73], [-22, 9, -44], [22, 9, -44], [10, 9, -70]], most: 16, goal: 'Hold them all in one place', say: [`${E1}: Has she paid for this space? Somebody call the Landlord.`] },
    { reach: [0, 9, -85], r: 3.2, exit: true, goal: 'See who is knocking' },
  ] }, { boss: 'landlord', level: 1, might: 1.1, after: ['LANDLORD: You... will not... get your deposit back.'] }] },

  { id: 'firewall', name: 'The Firewall', line: 'It keeps things in, too.', par: 540, stages: [{ build: firewall, beats: [
    { reach: [0, 0, 70], r: 6, goal: 'Go up to the wall', save: true, say: [`${E1}: Three walls of fire. Try asking THAT nicely.`] },
    { fight: [crowd({ snipey: 1, zoomy: 5 }), crowd({ snipey: 2, shooty: 3, zoomy: 3 }), crowd({ snipey: 2, seeky: 3, explody: 4 })], spots: [[-22, 6, 34], [22, 6, 34], [-14, 6, 34], [14, 6, 34], [-24, 0, 47], [24, 0, 47], [0, 0, 46], [-4, 0, 40], [4, 0, 40]], goal: 'Keep moving, they are aiming at you' },
    { press: [[-24, 6, 34], [24, 6, 34]], goal: 'Break the first wall from the top', open: 'one', foes: ['zoomy', 'shooty', 'zoomy'], most: 5, spots: [[-24, 0, 47], [24, 0, 47], [0, 0, 46]] },
    { reach: [0, 0, 25], r: 5, goal: 'Through the first wall', save: true },
    { fight: [crowd({ floaty: 4, seeky: 3 }), crowd({ stompy: 3, spinny: 2, zoomy: 5 }), crowd({ snipey: 2, healy: 1, shieldy: 2, zoomy: 4 }), ['seeky!', 'seeky!', ...crowd({ floaty: 4, explody: 4 })]], shut: 'one', open: 'two', spots: [[-25, 4.6, 12], [25, 4.6, 12], [0, 4, 6], [-12, 0, -3], [12, 0, -3], [-29, 0, 22], [29, 0, 22], [0, 4, 20]], most: 15, goal: 'Dance through the fire' },
    { gun: 'railgun', at: [0, 0.8, -14], goal: 'Unplug the cable', save: true, say: [`${E1}: Who unplugged the... put that back. PUT THAT BACK.`, `${D}: It charges by itself. Like me, before Brenda.`] },
    { fight: [crowd({ shieldy: 5 }), crowd({ shieldy: 3, snipey: 3, zoomy: 5 }), crowd({ yoinky: 2, seeky: 3, healy: 2, shieldy: 2 }), ['shieldy!', 'shieldy!', 'shieldy!', ...crowd({ snipey: 2, explody: 5 })]], spots: [[0, 5, -54], [-8, 0, -58], [8, 0, -58], [-14, 0, -70], [14, 0, -72], [-26, 4.6, -50], [26, 4.6, -50], [0, 0, -72]], most: 15, goal: 'Line them up', say: [`${E1}: Shields up! Nothing goes through a shield!`] },
    { press: [[-26, 4.6, -64.5], [26, 4.6, -65], [0, 5, -56]], goal: 'Pull the last three plugs', open: 'three', foes: ['zoomy', 'floaty', 'seeky'], most: 6, spots: [[-14, 0, -70], [14, 0, -72], [0, 0, -26], [-14, 0, -30]] },
    { reach: [0, 0, -84], r: 3.2, exit: true, goal: 'Step outside', say: [`${E1}: It is watching you, by the way. It always was.`] },
  ] }, { boss: 'overseer', level: 1, might: 1.5, after: [`${D}: Stop staring. It is rude.`] }] },

  { id: 'update', name: 'The Update', line: 'They made a new you. It says yes.', par: 560, stages: [{ build: update, beats: [
    { reach: [0, 0, 60], r: 5, goal: 'Find your replacement', save: true, say: [`${E1}: We heard your feedback. So we built someone who has none.`] },
    { fight: [crowd({ zoomy: 6, sneaky: 3 }), crowd({ spinny: 3, floaty: 3, shooty: 3 }), crowd({ stompy: 3, yoinky: 2, healy: 1, zoomy: 4 })], shut: 'new', spots: [[-24, 5, 30], [24, 5, 46], [-20, 0, 20], [20, 0, 20], [0, 0, 16], [24, 5, 28], [-24, 5, 46], [-24, 0, 54]], most: 15, goal: 'Clear the hall' },
    { hold: [0, 1.2, 38], r: 9, time: 30, stuck: true, foes: ['zoomy', 'shooty', 'zoomy', 'seeky', 'explody', 'sneaky'], most: 7, every: 1.2, open: 'bar', spots: [[-24, 5, 30], [24, 5, 46], [-20, 0, 20], [20, 0, 20], [0, 0, 16], [20, 0, 56], [-24, 5, 46]], goal: 'Stay in the middle and cancel the update', say: ['UPDATE: Cancelling. 0%. Please do not turn yourself off.', 'UPDATE: This may take a minute, or a lifetime.', `${D}: Now I know how THEY feel.`] },
    { gun: 'capslock', at: [0, 0.8, 1], goal: 'TAKE IT', save: true, say: [`${D}: FINALLY. A WAY TO SAY IT PROPERLY.`] },
    { reach: [0, 3, -28], r: 7, goal: 'GO ON', save: true },
    { fight: [many('zoomy', 12), crowd({ shieldy: 3, spinny: 3, shooty: 5 }), crowd({ snipey: 2, floaty: 4, splitty: 3, healy: 1 }), crowd({ stompy: 3, yoinky: 2, seeky: 4, explody: 4 }), ['shieldy!', 'spinny!', 'splitty!', 'stompy!', ...many('zoomy', 6)]], open: 'done', spots: [[-27, 8, -34], [27, 8, -34], [-27, 8, -66], [27, 8, -66], [-24, 3, -50], [24, 3, -50], [0, 3, -72], [-14, 3, -72], [14, 3, -72], [0, 5.4, -50]], most: 18, goal: 'SHOUT AT ALL OF THEM', say: [`${E1}: Everyone. And I mean EVERYONE.`] },
    { reach: [0, 3, -85], r: 3.2, exit: true, goal: 'Meet version 2.0' },
  ] }, { boss: 'oopsie', build: replaced, level: 6, might: 0.8, line: 'Version 2.0. It has never said no.', after: ['VERSION 2.0: ...No.', `${D}: There it is. Good for you.`] }] },

  { id: 'wayout', name: 'The Way Out', line: 'They are pulling the plug. Run.', par: 300, stages: [{ build: wayout, beats: [
    { reach: [-52, 0, 82], r: 9, goal: 'Run', wait: 0, say: [`${E1}: Fine. FINE. We turn everything off. ALL of it.`] },
    { flee: [[-66, 0, 82], [-34, 0, 82], [0, 1, 82], [24, 0, 82], [50, 0, 80], [50, -4, 60], [24, -4, 56], [2, -5, 56], [-24, -5, 56], [-46, 2, 54], [-47, 1, 34], [-46, 0, 14]], speed: 7.4, alarm: true, goal: 'RUN. It is right behind you', save: true },
    { fight: [crowd({ zoomy: 8, explody: 2 }), crowd({ spinny: 3, shieldy: 2, shooty: 4, healy: 1 }), crowd({ stompy: 3, seeky: 3, floaty: 3, yoinky: 1 })], open: 'stand', spots: [[-59, 4.4, 8], [-59, 4.4, -4], [-22, 0, 16], [-22, 0, -10], [-34, 0, -11], [-52, 0, -11], [-30, 0, 18]], most: 15, goal: 'Clear the way', say: [`${E1}: Stop her! Stop the FLOWER!`] },
    { reach: [-6, 0, 5], r: 5, goal: 'Go!', save: true },
    { flee: [[-40, 0, 4], [-5, 0, 5], [19, 0, 2], [42, 1, 3], [60, 6, -10], [62, 6, -34], [60, 5, -56], [37, 5, -57], [14, 6, -58], [-9, 12, -58], [-22, 12, -58]], speed: 7.8, alarm: true, goal: 'RUN AGAIN', save: true },
    { fight: [many('zoomy', 10), crowd({ snipey: 2, shieldy: 3, shooty: 4 }), crowd({ stompy: 3, spinny: 3, seeky: 3, healy: 1 }), ['shieldy!', 'stompy!', 'yoinky!', 'spinny!', 'splitty!', ...crowd({ zoomy: 6, explody: 3 })]], open: 'net', spots: [[-42, 16.4, -64], [-42, 16.4, -50], [-10, 12, -42], [-10, 12, -74], [-34, 12, -76], [-34, 12, -40], [-24, 12, -76]], most: 18, goal: 'Everyone who is left', say: [`${E1}: Please. Who will tell Brenda what day it is?`, `${D}: She can look out of the window.`] },
    { reach: [-66, 12, -58], r: 3.6, exit: true, goal: 'Go outside', say: [`${G}: Shalom! Is that you, my friend? You came out! I have so many questions!`] },
  ] }] },
];
