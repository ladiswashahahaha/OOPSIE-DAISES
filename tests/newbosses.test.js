// The Landlord and the Overseer, and which boss turns up when.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBackyard } from '../js/backyard.js';
import { buildObservatory } from '../js/observatory.js';
import { Landlord } from '../js/landlord.js';
import { GAZE, Overseer } from '../js/overseer.js';
import { Nav } from '../js/nav.js';
import { createPlayer, stepPlayer, pushPlayer } from '../js/player.js';
import { RALLY } from '../js/boss.js';
import { BOSSES_ABOUT, pickBoss } from '../js/waves.js';

const DT = 1 / 120, idle = { forward: 0, right: 0, jump: false, slide: false, yaw: 0 };
const KINDS = [['The Landlord', Landlord, buildBackyard], ['The Overseer', Overseer, buildObservatory]];

function setUp(Fight, arena, at, level = 1) {
  const map = arena(), nav = new Nav(map), player = createPlayer(at ?? map.spawns[0]), log = { hurt: 0, done: 0, falls: 0 };
  const api = new Proxy({
    hurt(n, from, { shove = 0 } = {}) { log.hurt += n; const dx = player.x - from.x, dz = player.z - from.z, l = Math.hypot(dx, dz) || 1; if (shove) pushPlayer(player, (dx / l) * shove, 5, (dz / l) * shove); },
    explosion(p, r, by, { damage }) { if (Math.hypot(p.x - player.x, p.y - player.y - 0.9, p.z - player.z) < r) log.hurt += damage; },
    bossDone() { log.done++; }, minionsLeft: () => 0,
  }, { get: (o, k) => o[k] ?? (() => {}) });
  const boss = new Fight(level, map, nav, api, player), footing = { x: player.x, y: player.y, z: player.z };
  const go = (seconds, move = () => idle, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      each(t); stepPlayer(player, move(t), DT, map); player.events.length = 0;
      if (player.y < map.lavaLevel + 0.3) { Object.assign(player, { y: map.lavaLevel + 0.3, vy: 17, grounded: false, jumped: true }); log.falls++; }
      if (player.grounded) Object.assign(footing, { x: player.x, y: player.y, z: player.z });
      boss.step(DT, player, footing);
      assert.ok([boss.x, boss.y, boss.z, player.x, player.y, player.z].every(Number.isFinite));
    }
  };
  return { map, nav, player, boss, footing, log, go };
}

test('any boss can come first, and never the same one twice in a row', () => {
  const met = new Set();
  let last = null;
  for (let i = 0; i < 400; i++) { const kind = pickBoss(last); assert.notEqual(kind, last); met.add(last = kind); }
  assert.deepEqual([...met].sort(), [...BOSSES_ABOUT].sort());
  assert.deepEqual(new Set([0, 0.3, 0.6, 0.99].map((r) => pickBoss(null, () => r))).size, 4);
});

for (const [name, Fight, arena] of KINDS) {
  test(`${name}: every jump pad lands on something`, () => {
    const map = arena();
    assert.ok(map.pads.length > 1);
    for (const p of map.pads) {
      const player = createPlayer({ x: p.x, y: p.y + 0.05, z: p.z }); player.grounded = false;
      let left = false;
      for (let t = 0; t < 6 && !(left && player.grounded); t += DT) { stepPlayer(player, idle, DT, map); left ||= player.events.includes('pad'); player.events.length = 0; }
      assert.ok(left && player.grounded && Math.hypot(player.x - p.to.x, player.z - p.to.z) < 3, `${JSON.stringify(p.to)}: ended at ${[player.x, player.y, player.z].map((v) => v.toFixed(1))}`);
    }
  });
  test(`${name}: nothing hurts before the fight starts`, () => {
    for (const s of arena().spawns) { const f = setUp(Fight, arena, s); f.go(6.9); assert.equal(f.boss.state, 'intro'); assert.equal(f.log.hurt, 0); assert.equal(f.boss.hit({ x: 0, y: 30, z: 0 }, { x: 0, y: -1, z: 0 }, 99), null); }
  });
  test(`${name}: there is no safe spot to stand and shoot from`, () => {
    // Every place you can stand, thinned out, the high ones first.
    const spots = [], { map } = setUp(Fight, arena);
    for (const s of [...map.spots].sort((a, b) => b.y - a.y)) if (!spots.some((o) => Math.hypot(o.x - s.x, o.y - s.y, o.z - s.z) < 9)) spots.push(s);
    assert.ok(spots.length > 4);
    for (const s of spots.slice(0, 16)) {
      const hurt = [0, 1].map(() => { const f = setUp(Fight, arena, s); f.go(37, () => idle, () => Object.assign(f.player, { x: s.x, y: s.y + 0.02, z: s.z, vx: 0, vy: 0, vz: 0, grounded: true })); return f.log.hurt; });
      assert.ok(hurt[0] + hurt[1] > 100, `only ${hurt.map(Math.round)} damage in 30 s at ${JSON.stringify(s)}`);
    }
  });
  test(`${name}: shows everything it can do, gets angry, dies once, and is never away for long`, () => {
    const states = new Set();
    let away = 0;
    for (let i = 0; i < 4; i++) {
      const f = setUp(Fight, arena, arena().spawns[i % arena().spawns.length], 1 + i);
      f.go(7.1);
      f.go(75, (t) => ({ ...idle, forward: 1, jump: t % 1 < 0.1, yaw: Math.atan2(f.player.x, f.player.z) + (Math.floor(t / 1.4) % 2 ? 1.5 : -1.5) }), () => {
        states.add(f.boss.state); away = f.boss.hidden ? away + DT : 0; assert.ok(away < 1.5);
        if (Math.random() < DT) f.boss.damage(f.boss.maxHealth * 0.006, (f.boss.feet ?? f.boss.lenses).find((p) => p.health > 0));
      });
      f.boss.health = f.boss.maxHealth * 0.3; f.go(16, () => idle, () => states.add(f.boss.state));
      assert.ok(f.boss.enraged);
      assert.ok(f.boss.damage(1e6)); assert.ok(!f.boss.damage(1e6)); assert.ok(!f.boss.alive);
      const before = f.log.hurt; f.go(6); assert.equal(f.log.hurt, before, 'a dead boss hurts nobody');
      assert.equal(f.log.done, 1); assert.equal(f.boss.state, 'gone');
    }
    const all = Fight === Landlord ? ['stalk', 'rage', 'stomp', 'leap', 'swing', 'notices', 'evict', 'trample'] : ['drift', 'rage', 'petals', 'spiral', 'spin', 'stare', 'storm'];
    assert.deepEqual(all.filter((s) => !states.has(s)), []);
  });
  test(`${name}: touching it costs a lot and throws you off`, () => {
    const f = setUp(Fight, arena); f.go(7.1);
    const p = createPlayer({ x: f.boss.x, y: f.boss.centre?.().y - 0.9 || f.boss.y, z: f.boss.z }); Object.assign(f.player, p); f.log.hurt = 0;
    f.boss.bump(DT, f.player);
    assert.ok(f.log.hurt > 20); assert.ok(Math.hypot(f.player.vx, f.player.vz) > 8);
    const once = f.log.hurt; f.boss.bump(DT, f.player); assert.equal(f.log.hurt, once, 'not every frame');
  });
  test(`${name}: tougher every time it comes back`, () => {
    const [a, b, c] = [1, 2, 5].map((l) => setUp(Fight, arena, null, l).boss);
    assert.ok(a.maxHealth < b.maxHealth && b.maxHealth < c.maxHealth && a.power < b.power && b.power < c.power && a.tempo < c.tempo);
  });
}

test('The Landlord: a broken knee brings it down, and the knee mends stronger', () => {
  const f = setUp(Landlord, buildBackyard); f.go(7.1);
  const foot = f.boss.feet[0], k = f.boss.knee(foot), out = { x: k.x - foot.x, z: k.z - foot.z };
  const from = { x: k.x + Math.sign(k.x) * 20, y: k.y, z: k.z }, shot = f.boss.hit(from, { x: -Math.sign(k.x), y: 0, z: 0 }, 99);
  assert.equal(shot.target, foot); assert.ok(shot.crit, String(out.x));
  const most = foot.most;
  f.boss.damage(most + 1, foot); f.boss.enter('stalk');
  f.go(2); assert.equal(f.boss.state, 'kneel');
  f.go(1.5); assert.ok(f.boss.h < 4, 'down where you can reach it');
  const before = f.boss.health; f.boss.damage(100); assert.equal(before - f.boss.health, 150);
  f.go(3.5); assert.ok(foot.health > most); assert.notEqual(f.boss.state, 'kneel');
});
test('The Landlord: burns whoever hides underneath, after a warning', () => {
  const f = setUp(Landlord, buildBackyard); f.go(7.1);
  f.boss.enter('stalk'); f.boss.turn = () => {}; Object.assign(f.player, { x: f.boss.x, y: 0.05, z: f.boss.z }); f.log.hurt = 0;
  let warned = 0;
  f.go(4, () => idle, () => { Object.assign(f.player, { x: f.boss.x, z: f.boss.z }); if (f.boss.vent && !f.boss.vent.live) warned += DT; });
  assert.ok(warned > 0.5, 'time to leave'); assert.ok(f.log.hurt > 25);
});
test('The Overseer: without lenses it is blind and helpless for a while, then grows them back', () => {
  const f = setUp(Overseer, buildObservatory); f.go(7.2);
  for (const l of f.boss.lenses) f.boss.damage(l.health, l);
  f.boss.enter('drift'); f.go(1.6); assert.equal(f.boss.state, 'blind');
  const before = f.boss.health; f.boss.damage(100); assert.ok(before - f.boss.health > 150);
  f.go(6); assert.notEqual(f.boss.state, 'blind'); assert.ok(f.boss.lenses.filter((l) => l.health > 0).length >= 4);
});
test('The Overseer: walls stop its stare, and it locks its aim before it fires', () => {
  const f = setUp(Overseer, buildObservatory); f.go(7.2); f.boss.enter('stare');
  let last = null, turned = 0, fired = false;
  f.go(GAZE.warn + GAZE.lock + 0.3, () => idle, () => { const l = f.boss.facing; if (last && f.boss.gaze?.live) fired = true; else if (last && f.boss.clock > GAZE.warn + 0.03) turned += Math.hypot(l.x - last.x, l.y - last.y, l.z - last.z); last = { ...l }; });
  assert.ok(fired); assert.ok(turned < 0.05, `turned ${turned}`);
  f.boss.map.solids.push({ x0: f.boss.x + f.boss.facing.x * 9 - 3, x1: f.boss.x + f.boss.facing.x * 9 + 3, y0: -50, y1: 50, z0: f.boss.z + f.boss.facing.z * 9 - 3, z1: f.boss.z + f.boss.facing.z * 9 + 3 });
  f.boss.measure(); assert.ok(f.boss.gaze.length < 12);
});
test('a whole burst in your face hurts as much as one bullet, and then the next one counts again', () => {
  const f = setUp(Overseer, buildObservatory), { boss, player } = f, volley = () => { for (let i = 0; i < 20; i++) boss.shoot({ x: player.x, y: player.y + 0.9, z: player.z }, { x: 0, y: 0, z: 1 }, 10, 7); };
  boss.time = 0; volley(); boss.harm(DT, player, player); assert.equal(Math.round(f.log.hurt), 7);
  for (let t = 0; t < 0.12; t += DT) boss.harm(DT, player, player);
  boss.bolts.length = 0; volley(); boss.harm(DT, player, player); assert.equal(Math.round(f.log.hurt), 14, 'also on a computer that does not run the boss');
});
for (const [name, Fight, arena] of KINDS) {
  test(`${name}: one parried burst takes a bite, not a third of its health, and only from that punch`, () => {
    const { boss } = setUp(Fight, arena), send = (n, damage) => { let sum = 0; for (let i = 0; i < n; i++) sum += boss.rally(boss.punch, damage); return sum; };
    boss.punched(); assert.equal(send(1, 130), 130, 'one shot counts in full');
    boss.punched(); assert.equal(send(1, 260), 260, 'a big one too');
    boss.punched(); assert.equal(send(60, 130), RALLY.cap); assert.equal(send(5, 130), 0, 'nothing left in this punch');
    boss.punched(); assert.equal(send(1, 130), 130, 'the next parry counts again');
    assert.ok((RALLY.cap * 1.5) / boss.maxHealth < 0.06);
  });
  test(`${name}: the first visit is the gentle one, later ones fight meaner and not just harder`, () => {
    const [a, b, c] = [1, 2, 4].map((l) => setUp(Fight, arena, null, l).boss);
    assert.ok(![2, 3].some((l) => a.mad(l))); assert.ok(b.mad(2) && !b.mad(3) && c.mad(3));
    assert.equal(a.breather(1), 1); assert.equal(a.angryAt(0.4), 0.4); assert.equal(a.power, Fight === Landlord ? 0.75 : 1);
    assert.ok(b.breather(1) < 1 && c.breather(1) < b.breather(1)); assert.ok(a.angryAt(0.4) < b.angryAt(0.4) && b.angryAt(0.4) < c.angryAt(0.4));
    assert.ok(c.maxHealth > a.maxHealth * 4);
  });
}
test('The Landlord: from the second visit its knees lock for a while after it got up, and then they can break again', () => {
  for (const level of [1, 2]) {
    const f = setUp(Landlord, buildBackyard, null, level); f.go(7.1);
    const foot = f.boss.feet[0]; f.boss.damage(foot.health + 1, foot); f.boss.enter('stalk');
    f.go(7, () => idle, () => { f.player.y = Math.max(f.player.y, 0); }); assert.notEqual(f.boss.state, 'kneel');
    assert.equal(f.boss.braced, level > 1);
    const other = f.boss.feet[1], had = other.health; f.boss.damage(50, other); assert.equal(other.health, level > 1 ? had : had - 50);
    assert.equal(f.boss.pack().feet[1][3], level > 1 ? 0 : 1, 'friends see the lights go out');
    f.go(10); assert.ok(!f.boss.braced); f.boss.damage(1, other); assert.ok(other.health < had + 1);
  }
});
