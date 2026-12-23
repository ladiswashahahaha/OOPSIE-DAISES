// The Toelicker, its soul and the Reaper: the bosses that only turn up once you are good at this.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFootbath, FLOOD } from '../js/footbath.js';
import { buildStomach } from '../js/stomach.js';
import { buildGraveyard } from '../js/graveyard.js';
import { BREATH, LICK, Toelicker } from '../js/toelicker.js';
import { KICK, Sole } from '../js/sole.js';
import { Reaper, SCYTHE } from '../js/reaper.js';
import { Hunger, SWEEP } from '../js/hunger.js';
import { buildLarder } from '../js/larder.js';
import { reachable } from '../js/entrances.js';
import { BONES } from '../js/specials.js';
import { Horde } from '../js/enemies.js';
import { Nav } from '../js/nav.js';
import { createPlayer, stepPlayer, pushPlayer } from '../js/player.js';
import { BOSSES_ABOUT, HARD_BOSSES, HARD_FROM, pickBoss } from '../js/waves.js';

const DT = 1 / 120, idle = { forward: 0, right: 0, jump: false, slide: false, yaw: 0 };
const KINDS = [['The Toelicker', Toelicker, buildFootbath], ['The Sole', Sole, buildStomach], ['The Reaper', Reaper, buildGraveyard], ['The Hunger', Hunger, buildLarder]];

function setUp(Fight, arena, at, level = 2) {
  const map = arena(), nav = new Nav(map), player = createPlayer(at ?? map.spawns[0]), log = { hurt: 0, done: 0, raised: 0, dismissed: 0, beaten: 0 };
  const api = new Proxy({
    hurt(n, from, { shove = 0 } = {}) { log.hurt += n; const dx = player.x - from.x, dz = player.z - from.z, l = Math.hypot(dx, dz) || 1; if (shove) pushPlayer(player, (dx / l) * shove, 5, (dz / l) * shove); },
    explosion(p, r, by, { damage }) { if (Math.hypot(p.x - player.x, p.y - player.y - 0.9, p.z - player.z) < r) log.hurt += damage; },
    bossDone() { log.done++; }, beaten() { log.beaten++; }, raise() { log.raised++; }, dismiss() { log.dismissed++; }, minionsLeft: () => 0,
  }, { get: (o, k) => o[k] ?? (() => {}) });
  const boss = new Fight(level, map, nav, api, player), footing = { x: player.x, y: player.y, z: player.z };
  const go = (seconds, move = () => idle, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      each(t); stepPlayer(player, move(t), DT, map); player.events.length = 0;
      if (player.y < map.lavaLevel + 0.3) Object.assign(player, { y: map.lavaLevel + 0.3, vy: 17, grounded: false, jumped: true });
      if (player.grounded) Object.assign(footing, { x: player.x, y: player.y, z: player.z });
      boss.step(DT, player, footing);
      assert.ok([boss.x, boss.y, boss.z, player.x, player.y, player.z].every(Number.isFinite), boss.state);
    }
  };
  const start = () => { go(7.1); log.hurt = 0; };
  return { map, nav, player, boss, footing, log, go, start };
}
/** Keeps the player on one spot, whatever pushes them. */
const pinned = (f, s) => () => Object.assign(f.player, { x: s.x, y: s.y + 0.02, z: s.z, vx: 0, vy: 0, vz: 0, grounded: true });

test('the hard ones wait until wave 20, and are then the likeliest', () => {
  for (let i = 0; i < 300; i++) assert.ok(BOSSES_ABOUT.includes(pickBoss(null, Math.random, HARD_FROM - 10)));
  const met = {};
  for (let i = 0; i < 4000; i++) { const k = pickBoss('landlord', Math.random, HARD_FROM); met[k] = (met[k] ?? 0) + 1; }
  assert.ok(!met.landlord);
  for (const h of HARD_BOSSES) for (const b of ['demolisher', 'devourer', 'overseer']) assert.ok(met[h] > met[b]);
  assert.ok(!met.sole, 'the soul never takes a turn of its own');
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
    const spots = [], { map } = setUp(Fight, arena);
    for (const s of [...map.spots].sort((a, b) => b.y - a.y)) if (!spots.some((o) => Math.hypot(o.x - s.x, o.y - s.y, o.z - s.z) < 9)) spots.push(s);
    assert.ok(spots.length > 4);
    for (const s of spots.slice(0, 14)) {
      const f = setUp(Fight, arena, s); f.go(40, () => idle, pinned(f, s));
      assert.ok(f.log.hurt > 200, `only ${Math.round(f.log.hurt)} damage at ${JSON.stringify(s)}`);
    }
  });
  test(`${name}: shows everything it can do, never skips a part of the fight, and dies once`, () => {
    const states = new Set();
    for (let i = 0; i < 5; i++) {
      const f = setUp(Fight, arena, arena().spawns[i % 4], 1 + i); f.start();
      const run = (t) => ({ ...idle, forward: 1, jump: t % 1 < 0.1, yaw: Math.atan2(f.player.x, f.player.z) + (Math.floor(t / 1.4) % 2 ? 1.5 : -1.5) });
      for (const part of [...f.boss.parts, 0]) {
        f.go(45, run, () => states.add(f.boss.state));
        if (!part) break;
        const stage = f.boss.stage;
        assert.ok(!f.boss.damage(1e6), 'one enormous blow can not end it');
        assert.ok(Math.abs(f.boss.health - f.boss.maxHealth * part) < 1);
        f.go(14, run, () => states.add(f.boss.state)); assert.equal(f.boss.stage, stage + 1);
      }
      assert.ok(f.boss.enraged);
      assert.ok(f.boss.damage(1e6)); assert.ok(!f.boss.damage(1e6)); assert.ok(!f.boss.alive);
      const before = f.log.hurt; f.go(12); assert.equal(f.log.hurt, before, 'a dead boss hurts nobody');
      assert.equal(f.log.done, 1); assert.equal(f.boss.state, 'gone');
    }
    const all = { [Toelicker.name]: ['sniff', 'hungry', 'starving', 'lick', 'sweep', 'gulp', 'spit', 'nails', 'flop', 'breath'], [Sole.name]: ['hop', 'drops', 'stomp', 'kick', 'piggy', 'twirl', 'prints'], [Reaper.name]: ['glide', 'overtime', 'serious', 'reap', 'drop', 'toss', 'point', 'souls', 'rites', 'deadline', 'raise', 'dark'], [Hunger.name]: ['prowl', 'hungrier', 'starving', 'slap', 'sweep', 'swallow', 'retch', 'crawl', 'roots', 'scream', 'listen', 'lunge', 'hang'] }[Fight.name];
    assert.deepEqual(all.filter((s) => !states.has(s)), []);
  });
  test(`${name}: tougher every time it comes back`, () => {
    const [a, b, c] = [1, 2, 5].map((l) => setUp(Fight, arena, null, l).boss);
    assert.ok(a.maxHealth < b.maxHealth && b.maxHealth < c.maxHealth && a.power < b.power && b.power < c.power && a.tempo < c.tempo);
  });
}

test('punching the blow away at the right moment leaves each of them wide open, and hurts you nothing', () => {
  const cases = [[Toelicker, buildFootbath, 'lick', LICK.aim + LICK.lash * 0.6], [Sole, buildStomach, 'kick', KICK.wind + 0.02], [Reaper, buildGraveyard, 'reap', SCYTHE.back - 0.03], [Hunger, buildLarder, 'sweep', SWEEP.wind + SWEEP.lash * 0.45]];
  for (const [Fight, arena, move, moment] of cases) {
    const f = setUp(Fight, arena), { boss, player } = f; f.start();
    if (Fight !== Toelicker) Object.assign(player, { x: boss.x + Math.sin(boss.yaw) * 8, y: 0.05, z: boss.z + Math.cos(boss.yaw) * 8 });
    const stay = pinned(f, { x: player.x, y: player.y, z: player.z });
    boss.enter(move); assert.equal(boss.parried(player, { x: 0, y: 0, z: 1 }), null, 'far too early');
    f.go(moment / boss.tempo, () => idle, stay);
    const b = boss.blow, eye = { x: player.x, y: player.y + 1.6, z: player.z }; assert.ok(b, `${move}: nothing to punch`);
    f.log.hurt = 0;
    const d = Math.hypot(b.x - eye.x, b.y - eye.y, b.z - eye.z) || 1;
    assert.ok(boss.parried(eye, { x: (b.x - eye.x) / d, y: (b.y - eye.y) / d, z: (b.z - eye.z) / d }), move);
    assert.equal(boss.state, 'dazed');
    const had = boss.health; boss.damage(100); assert.ok(had - boss.health > 150);
    f.go(0.5, () => idle, stay); assert.equal(f.log.hurt, 0);
  }
});

test('The Toelicker: the shockwave of its tongue reaches every toe, and you can jump it', () => {
  const toes = buildFootbath().spots;
  for (const s of toes) for (const jumps of [false, true]) {
    const f = setUp(Toelicker, buildFootbath, s, 1); f.start(); f.boss.enter('gone'); f.boss.alive = true;
    f.boss.ripple({ x: -s.x, y: 0, z: -s.z }, 17, 13, 60, 2, 1);
    let waves = 0;
    f.go(3.6, () => { const w = f.boss.waves[0], near = w && Math.hypot(w.x - s.x, w.z - s.z) - w.r; if (w) waves++; return { ...idle, jump: jumps && near > 0 && near < 4.2 }; });
    assert.ok(waves); assert.equal(f.log.hurt > 0, !jumps, `${JSON.stringify(s)} ${jumps}`);
  }
});
test('The Toelicker: somewhere is dry when the bath rises, and every toe has a knuckle that stops its breath', () => {
  const { map, boss } = setUp(Toelicker, buildFootbath);
  assert.ok(map.spots.filter((s) => s.y > FLOOD).length >= 4); assert.ok(map.spots.some((s) => s.y < FLOOD));
  assert.ok(BREATH.warn > 1.5);
  boss.y = -4.5;
  for (const s of map.slabs) {
    boss.yaw = Math.atan2(s.x, s.z);
    let hidden = 0;
    for (let x = -3.8; x <= 3.8; x += 0.4) for (let z = -3.8; z <= 3.8; z += 0.4) { const at = { x: s.x + x, y: s.y, z: s.z + z }; if (!s.solids.some((o) => o.y1 > s.y + 0.5 && at.x > o.x0 - 0.4 && at.x < o.x1 + 0.4 && at.z > o.z0 - 0.4 && at.z < o.z1 + 0.4) && !boss.sees(at)) hidden++; }
    assert.ok(hidden > 5, `nowhere to hide on the toe at ${s.x.toFixed()}, ${s.z.toFixed()}`);
  }
});
test('The Toelicker: goes dark, falls over, looks beaten, and then the hand takes everybody into its mouth', () => {
  const f = setUp(Toelicker, buildFootbath), { boss } = f; f.start(); boss.stage = 2; boss.damage(1e6);
  f.go(3.4); assert.equal(boss.dark, 1); assert.equal(boss.fall, 1); assert.ok(boss.mouth > 0.7); assert.equal(f.log.beaten, 1); assert.equal(f.log.done, 0);
  f.go(2.2); assert.equal(boss.state, 'grab');
  const marks = [0, 1, 2, 3].map((n) => reachable(f.map, boss, n));
  for (const [i, m] of marks.entries()) {
    assert.ok(Math.abs(f.nav.ground(m.x, m.z, m.y + 0.5) - m.y) < 0.05, 'on a toe');
    for (const o of marks.slice(i + 1)) assert.ok(Math.hypot(o.x - m.x, o.z - m.z) > 1.2);
  }
  const maw = boss.maw(); let last = null;
  while (boss.state === 'grab') {
    for (const m of marks) { const h = boss.handFor(m); assert.ok([h.x, h.y, h.z].every(Number.isFinite)); if (boss.clock > 3.3 && boss.clock < 3.8) assert.ok(h.closed === 1 && Math.hypot(h.x - m.x, h.z - m.z) < 0.1); last = h; }
    f.go(DT);
  }
  assert.ok(Math.hypot(last.x - maw.x, last.y - maw.y, last.z - maw.z) < 1.5); assert.equal(f.log.done, 1);
});
test('The Reaper: raises skeletons, and they all go when he does', () => {
  const f = setUp(Reaper, buildGraveyard); f.start(); f.boss.woke = true; f.boss.enter('raise'); f.go(2.5);
  assert.ok(f.log.raised >= 3);
  f.boss.stage = 2; f.boss.damage(1e6); assert.equal(f.log.dismissed, 1);
});
test('The Reaper: a dead boss he digs up fights with him, can be beaten on its own, and friends see and hit the same one', () => {
  for (const kind of ['landlord', 'overseer']) {
    const f = setUp(Reaper, buildGraveyard), friend = setUp(Reaper, buildGraveyard).boss, { boss, player } = f; f.start(); boss.wake(kind, player);
    const { body } = boss.raised;
    assert.ok(body.health < boss.health * 0.2 && Math.hypot(body.x - player.x, body.z - player.z) > 20, 'small, and not on top of you');
    const states = new Set(); let thrown = 0;
    f.go(25, (t) => ({ ...idle, forward: 1, yaw: t }), () => { states.add(body.state); thrown += body.bolts.length + body.waves.length + body.blobs.length + body.strikes.length; assert.equal(body.bolts, boss.bolts); });
    assert.ok(states.size > 3, [...states].join()); assert.ok(thrown);
    friend.unpack(JSON.parse(JSON.stringify(boss.pack())));
    assert.equal(friend.raised.kind, kind); assert.ok(Math.abs(friend.raised.body.x - body.x) < 1e-6);
    const part = (body.feet ?? body.lenses)[1];
    assert.equal(boss.part(friend.nameOf((friend.raised.body.feet ?? friend.raised.body.lenses)[1])), part);
    assert.equal(boss.part(friend.nameOf(friend.raised.body)), body); assert.equal(boss.part(friend.nameOf(friend)), boss);
    const had = boss.health; body.boss.damage(1e6); assert.ok(!body.alive); assert.equal(boss.health, had);
    f.go(6); assert.equal(boss.raised, null); assert.equal(f.log.done, 0);
    friend.unpack(JSON.parse(JSON.stringify(boss.pack()))); assert.equal(friend.raised, null);
  }
});
test('Bony: falls apart the first time, gets up again, and stays down the second time', () => {
  const map = buildGraveyard(), horde = new Horde(map, new Nav(map), new Proxy({}, { get: () => () => {} })), e = horde.add('bony', { x: 4, y: 0, z: 14 }, { health: 1, damage: 1, speed: 1 }), player = createPlayer({ x: 4, y: 0.05, z: 26 });
  for (let t = 0; t < 1; t += DT) horde.lead(DT, [{ body: player, way: 0 }], -20);
  assert.ok(horde.collapses(e)); assert.equal(e.act, 'heap'); assert.ok(e.health > 0 && e.health < e.maxHealth / 2); assert.ok(!horde.collapses(e), 'once');
  assert.equal(horde.hit({ x: e.body.x, y: e.body.y + 1.6, z: e.body.z + 5 }, { x: 0, y: 0, z: -1 }, 20), null, 'nothing left standing there');
  assert.ok(horde.hit({ x: e.body.x, y: e.body.y + 0.3, z: e.body.z + 5 }, { x: 0, y: 0, z: -1 }, 20));
  for (let t = 0; t < BONES.down + 0.2; t += DT) horde.lead(DT, [{ body: player, way: 0 }], -20);
  assert.notEqual(e.act, 'heap'); assert.ok(e.health > e.maxHealth / 2);
});
