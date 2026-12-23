// The gardener when you wouldn't leave him alone: his temper, the way there, his fight in two halves, and what he gives you.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TEMPER, Temper } from '../js/gardener.js';
import { Grudge, PEACE, SEAT, SUNSET, TWISTED, SWING, HAT } from '../js/grudge.js';
import { buildAllotment, HALF } from '../js/allotment.js';
import { LOST, SAYS, SNAP, TWIST, spoken } from '../js/snap.js';
import { Cutscene } from '../js/cutscene.js';
import { markFor, peace, seatFor, sunset } from '../js/entrances.js';
import { GIFTS, SPECIALS, WEAPONS } from '../js/guns.js';
import { Build } from '../js/upgrades.js';
import { BOSSES_ABOUT, GRUDGE_WAVE, growth, pickBoss } from '../js/waves.js';
import { cueFor } from '../js/music.js';
import { SONGS } from '../js/songs.js';
import { Nav } from '../js/nav.js';
import { raycast } from '../js/world.js';
import { createPlayer, stepPlayer } from '../js/player.js';

const DT = 1 / 120, idle = { forward: 0, right: 0, jump: false, slide: false, yaw: 0 };
function setUp(level = 3) {
  const map = buildAllotment(), nav = new Nav(map), player = createPlayer(map.spawns[0]), log = { hurt: 0, done: 0, beaten: 0, dark: [], said: [] };
  const api = new Proxy({ hurt(n) { log.hurt += n; }, explosion(p, r, by, { damage }) { if (Math.hypot(p.x - player.x, p.z - player.z) < r) log.hurt += damage; }, bossDone() { log.done++; }, beaten() { log.beaten++; }, dark(on) { log.dark.push(on); }, announce(t) { log.said.push(t); } }, { get: (o, k) => o[k] ?? (() => {}) });
  const boss = new Grudge(level, map, nav, api, player), footing = { ...player };
  const go = (seconds, each = () => {}) => { for (let t = 0; t < seconds; t += DT) { each(); boss.step(DT, player, footing); assert.ok([boss.x, boss.y, boss.z, boss.size].every(Number.isFinite), boss.state); } };
  const until = (state, most = 40, each) => { for (let t = 0; t < most && boss.state !== state; t += DT) go(DT / 2, each); assert.equal(boss.state, state); };
  return { map, nav, player, boss, log, go, until, api };
}
/** To where he lies down for the first time. */
function felled() { const f = setUp(); f.go(7.2); f.boss.damage(1e9); f.until('counts'); f.until('stalk'); f.boss.damage(1e9); return f; }

test('pressing him now and then is fine, pressing him on and on is not', () => {
  const calm = new Temper(); for (let t = 0; t < 60; t += 3) assert.ok(!calm.poke(t)); assert.equal(calm.level, 0);
  const cross = new Temper(), rises = []; let n = 0;
  for (let t = 0; cross.level < TEMPER.at.length; t += 0.35) { n++; if (cross.poke(t)) rises.push(cross.level); assert.ok(n < 40); }
  assert.deepEqual(rises, [1, 2, 3, 4], 'one step at a time'); assert.ok(n > 12, `only ${n}`);
});

test('the words come one at a time, and the static is short', () => {
  assert.equal(spoken(SAYS.yours, SNAP.words - 0.01), ''); assert.equal(spoken(SAYS.yours, SNAP.words), 'you'); assert.equal(spoken(SAYS.yours, SNAP.noise), SAYS.yours);
  assert.equal(spoken(SAYS.theirs, SNAP.noise), SAYS.theirs); assert.equal(spoken(SAYS.twist, TWIST.noise, TWIST), 'ITS NOT OVER');
  for (const plan of [SNAP, LOST, TWIST]) assert.ok(plan.over - plan.noise < 0.5);
  assert.ok(LOST.noise - LOST.eyes >= 10, 'ten seconds of eyes'); assert.ok(TWISTED >= TWIST.over && TWISTED < TWIST.over + 0.2, 'he is back as soon as you can see again');
});

test('everything grows a bit more every wave until you find him, and he never turns up on his own', () => {
  assert.equal(growth(2), 0); assert.equal(growth(GRUDGE_WAVE), 1); assert.equal(growth(99), 1);
  for (let w = 2; w < GRUDGE_WAVE; w++) assert.ok(growth(w + 1) > growth(w));
  assert.ok(!BOSSES_ABOUT.includes('gardener')); for (let i = 0; i < 300; i++) assert.notEqual(pickBoss(null, Math.random, 40), 'gardener');
});

test('his garden: every jump pad lands, and there is somewhere to sit', () => {
  const { map, nav } = setUp();
  for (const pad of map.pads) {
    const p = createPlayer({ x: pad.x, y: pad.y + 0.1, z: pad.z }); let flew = false;
    for (let t = 0; t < 6; t += DT) { stepPlayer(p, idle, DT, map); p.events.length = 0; if (p.y > pad.y + 2) flew = true; if (flew && p.grounded) break; }
    assert.ok(flew && p.grounded && p.y >= pad.to?.y - 0.3 || p.y >= 2, `${pad.x} ${pad.z}: ${p.y}`);
  }
  for (const n of [0, 1, 2, 3]) { const s = seatFor(n); assert.ok(Math.abs(nav.ground(s.x, s.z, 1)) < 0.01); assert.ok(Math.abs(s.z) > HALF - 1); }
});

test('he counts, lets you win, and it is not over', () => {
  const { boss, log, go, until, player } = felled(), hurt = log.hurt;
  assert.equal(boss.state, 'sunset'); assert.ok(boss.alive && boss.resting); assert.equal(log.done, 0);
  assert.equal(boss.damage(1e9), false); assert.equal(boss.hit({ x: 0, y: 5, z: 40 }, { x: 0, y: 0, z: -1 }, 99), null);
  go(SUNSET.falls + 0.1); assert.equal(log.beaten, 1, 'it says you won'); assert.ok(boss.bloomed > 0.5 && boss.gloom < 0.1);
  go(SUNSET.seats - SUNSET.falls); assert.ok(boss.sits && boss.evening > 0 && boss.warmth === 1); assert.ok(Math.hypot(boss.x - SEAT.x, boss.z - SEAT.z) < 2);
  assert.deepEqual(log.dark, [true, false]);
  until('notover', 20); assert.equal(boss.evening, 0); assert.equal(boss.bloomed, 0);
  until('counts', 5); assert.equal(boss.stage, 2); assert.equal(boss.health, boss.maxHealth, 'all of it'); assert.equal(boss.size > 1, true); assert.equal(log.hurt, hurt, 'nothing hurt anybody all this time');
  go(1); assert.ok(log.said.includes('THREE')); until('stalk');
  boss.damage(1e9); assert.ok(boss.health > boss.maxHealth * 0.49, 'he has a last part too'); until('counts'); until('stalk');
  assert.ok(boss.enraged); assert.ok(boss.damage(1e9)); assert.equal(boss.state, 'dying'); assert.equal(boss.alive, false);
  go(PEACE.over - 0.3); assert.ok(boss.saying.includes('now you know what you did')); assert.ok(boss.bloomed === 1); assert.equal(log.done, 0);
  go(0.6); assert.equal(log.done, 1); assert.equal(boss.state, 'gone'); assert.ok(Number.isFinite(player.x));
});

test('the sunset and the end are filmed from places a camera can be', () => {
  const { boss, map, go } = felled(), battle = { boss }, film = (script, state) => {
    const scene = new Cutscene(); scene.play(script); let n = 0;
    while (boss.state === state && scene.holds) {
      const f = scene.film(); n++; assert.ok([f.x, f.y, f.z, f.yaw, f.pitch].every(Number.isFinite));
      const near = map.solids.find((o) => f.x > o.x0 - 0.2 && f.x < o.x1 + 0.2 && f.y > o.y0 - 0.2 && f.y < o.y1 + 0.2 && f.z > o.z0 - 0.2 && f.z < o.z1 + 0.2);
      assert.ok(!near, `${state} ${boss.clock.toFixed(1)}: in ${near?.kind}`); go(DT / 2); scene.step(DT);
    }
    return n * DT;
  };
  go(SUNSET.seats); assert.ok(film(sunset(battle, boss), 'sunset') > 12);
  const u = { x: -Math.sin(SEAT.yaw), y: 0.12, z: -Math.cos(SEAT.yaw) }, l = Math.hypot(u.x, u.y, u.z);
  assert.equal(raycast(map.solids, { x: SEAT.x, y: 1, z: SEAT.z }, { x: u.x / l, y: u.y / l, z: u.z / l }, 200), null, 'nothing stands in front of the sun');
  for (const at of [[13, 13], [-14, 12], [3, 26], [0, 0], [30, -30]]) {
    Object.assign(boss, { state: 'stalk', stage: 3, alive: true, health: 1, x: at[0], z: at[1], size: 1.4 }); boss.damage(5);
    go(PEACE.sits + 0.05); assert.ok(boss.sits); assert.ok(boss.nav.ground(boss.x, boss.z, 1) < 0.31, 'he does not sit in a wall'); assert.ok(film(peace(battle, boss), 'dying') > 5);
  }
});

test('every one of his attacks can hurt you, and running helps', () => {
  const moves = ['swing', 'ride', 'hose', 'paddle', 'hat', 'bloom', 'figs', 'weeds', 'vanish', 'peek'];
  for (const move of moves) {
    let hurt = 0;
    for (let i = 0; i < 6 && !hurt; i++) { const f = setUp(); f.go(7.2); Object.assign(f.boss, { stage: 2, x: 0, z: 0 }); f.boss.wipe(); f.log.hurt = 0; f.boss.enter(move); f.go(6, () => Object.assign(f.player, { x: -3, y: 0.02, z: 14, vx: 0, vy: 0, vz: 0, grounded: true })); hurt = f.log.hurt; }
    assert.ok(hurt > 0, `${move} never lands`);
  }
});

test('jump the low swing, punch the scooter, send the ball back until he misses', () => {
  const f = setUp(); f.go(7.2); const { boss, player, log } = f, aim = (b) => { const eye = { x: player.x, y: player.y + 1.6, z: player.z }, d = Math.hypot(b.x - eye.x, b.y - eye.y, b.z - eye.z); return [eye, { x: (b.x - eye.x) / d, y: (b.y - eye.y) / d, z: (b.z - eye.z) / d }]; };
  const near = (y) => () => Object.assign(player, { x: 0, y, z: 9, vx: 0, vy: 0, vz: 0 });
  Object.assign(boss, { x: 0, z: 0 }); boss.enter('swing'); f.log.hurt = 0; f.go(SWING.back + SWING.lash - 0.1, near(1.4)); assert.equal(log.hurt, 0, 'over it');
  boss.enter('stalk'); Object.assign(boss, { x: 0, z: 0, clock: -5 }); boss.enter('swing'); f.go(SWING.back - 0.05, near(0)); assert.ok(boss.blow); assert.ok(boss.parried(...aim(boss.blow))); assert.equal(boss.state, 'dazed');
  boss.spared = 0; boss.wipe(); boss.enter('paddle'); let sent = 0;
  for (let t = 0; t < 16 && boss.state === 'paddle'; t += DT) { f.go(DT / 2, near(0)); const b = boss.blow; if (b && boss.playsBall() && Math.hypot(b.x - player.x, b.z - player.z) < 4 && boss.parried(...aim(b))) { sent++; boss.spared = 0; } }
  assert.ok(sent >= 3, `${sent} times`); assert.equal(boss.state, 'dazed', 'and then he is wide open');
  assert.ok(HAT.r > 1);
});

test('no music while he is angry, his own when he is there', () => {
  assert.equal(cueFor({ silence: true, waves: true, wave: 5, phase: 'fight', alive: 9 }).song, null);
  const cue = (boss) => cueFor({ waves: true, wave: 30, phase: 'boss', arena: 'gardener', boss });
  assert.ok(SONGS[cue(null).song]); assert.equal(cue({ alive: true, state: 'stalk', stage: 0 }).level, 1); assert.equal(cue({ alive: true, state: 'stalk', stage: 2 }).level, 2);
});

test('his watering can is a gift: found nowhere else, no better than the others, and with room for every mod', () => {
  const [can] = GIFTS, b = new Build();
  assert.ok(![...WEAPONS, ...SPECIALS].some((w) => w.id === can.id || w.row === can.row)); assert.ok(can.drink > 0);
  b.swap(can.id); assert.equal(b.loadout[can.slot], can.id); assert.equal(b.stats.guns[can.slot].drink, can.drink);
  const lasting = (g) => { let sum = 0; for (let n = 0; n < g.clip; n++) sum += g.damage * (g.focus ? 1 + (g.focus.most - 1) * Math.min(1, (n * g.delay) / g.focus.time) : 1); return sum / (g.clip * g.delay + g.reload); };
  const share = lasting(can) / lasting(WEAPONS[0]); assert.ok(share > 0.6 && share < 1.2, share);
});

test('where you stand when he comes', () => { const { map, boss } = setUp(); for (const n of [0, 1, 2, 3]) { const m = markFor(map, boss, n); assert.ok(Math.hypot(m.x, m.z) > 15); } });
