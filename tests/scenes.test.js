import test from 'node:test';
import assert from 'node:assert/strict';
import { Cutscene } from '../js/cutscene.js';
import { entrance, markFor, Entrances } from '../js/entrances.js';
import { buildLavaPit } from '../js/lavapit.js';
import { buildAcidWell } from '../js/acidwell.js';
import { Demolisher } from '../js/demolisher.js';
import { Devourer } from '../js/devourer.js';
import { Landlord } from '../js/landlord.js';
import { Overseer } from '../js/overseer.js';
import { Toelicker } from '../js/toelicker.js';
import { Sole } from '../js/sole.js';
import { Hunger } from '../js/hunger.js';
import { buildLarder } from '../js/larder.js';
import { Reaper } from '../js/reaper.js';
import { Grudge } from '../js/grudge.js';
import { buildAllotment } from '../js/allotment.js';
import { buildFootbath } from '../js/footbath.js';
import { buildStomach } from '../js/stomach.js';
import { buildGraveyard } from '../js/graveyard.js';
import { buildBackyard } from '../js/backyard.js';
import { buildObservatory } from '../js/observatory.js';
import { Nav } from '../js/nav.js';
import { createPlayer } from '../js/player.js';
import { raycast } from '../js/world.js';

const DT = 1 / 120, still = () => ({ at: { x: 0, y: 0, z: 0 }, look: { x: 0, y: 0, z: -5 } });
const quiet = (extra = {}) => new Proxy(extra, { get: (o, k) => o[k] ?? (() => {}) });

test('a scene plays its shots in order, ends by itself, and can be skipped', () => {
  const scene = new Cutscene(), log = [], script = () => ({ shots: [{ until: 1, fov: 40, view: still }, { until: 2, fov: 50, view: still }], name: { big: 'A', small: 'b', from: 1.5 }, step: (dt, t) => { log.last = t; }, done: () => log.push('done'), skipped: () => log.push('skipped') });
  assert.equal(scene.film(), null); assert.equal(scene.skip(), false);
  scene.play(script());
  scene.step(0.1); assert.equal(scene.skip(), false, 'not by accident, right at the start');
  assert.equal(scene.film().fov, 40); assert.ok(Math.abs(scene.film().yaw) < 1e-9);
  for (let t = 0; t < 1.5; t += 0.1) scene.step(0.1);
  assert.equal(scene.film().fov, 50); assert.equal(scene.name.big, 'A');
  for (let t = 0; t < 1; t += 0.1) scene.step(0.1);
  assert.ok(!scene.holds); assert.deepEqual([...log], ['done']);
  scene.play(script()); scene.step(0.5);
  assert.ok(scene.skip()); assert.ok(!scene.holds); assert.deepEqual([...log], ['done', 'done', 'skipped']);
});

for (const [kind, Fight, arena] of [['demolisher', Demolisher, buildLavaPit], ['devourer', Devourer, buildAcidWell], ['landlord', Landlord, buildBackyard], ['overseer', Overseer, buildObservatory], ['toelicker', Toelicker, buildFootbath], ['sole', Sole, buildStomach], ['reaper', Reaper, buildGraveyard], ['hunger', Hunger, buildLarder], ['gardener', Grudge, buildAllotment]]) {
  test(`the ${kind}'s entrance: the camera never ends up in a wall, and you stand somewhere safe`, () => {
    const spawns = arena().spawns;
    for (const spawn of spawns) for (const n of [0, 1, 2, 3]) {
      const map = arena(), player = createPlayer(spawn), nav = new Nav(map), boss = new Fight(1, map, nav, quiet(), player), mark = markFor(map, boss, n), scene = new Cutscene();
      assert.ok(Math.abs(nav.ground(mark.x, mark.z, mark.y + 0.5) - mark.y) < 0.05, 'there is floor under your feet');
      assert.ok(!map.stairs || !map.stairs.solids.some((o) => mark.x > o.x0 - 1 && mark.x < o.x1 + 1 && mark.z > o.z0 - 1 && mark.z < o.z1 + 1), 'not on the stairs that get eaten');
      scene.play(entrance(kind, boss, mark, { name: 'N', line: 'l' }));
      let watched = 0;
      while (boss.state === 'intro') {
        scene.step(DT);
        if (scene.holds) {
          watched += DT;
          const f = scene.film();
          assert.ok([f.x, f.y, f.z, f.yaw, f.pitch, f.roll].every(Number.isFinite));
          assert.ok(f.y > map.lavaLevel + 0.5, 'above the lava');
          const near = map.solids.find((o) => !o.slab?.gone && f.x > o.x0 - 0.3 && f.x < o.x1 + 0.3 && f.y > o.y0 - 0.3 && f.y < o.y1 + 0.3 && f.z > o.z0 - 0.3 && f.z < o.z1 + 0.3);
          assert.ok(!near, `at ${boss.clock.toFixed(1)} s the camera is in a wall: ${JSON.stringify([f.x, f.y, f.z])}`);
          const c = Math.cos(f.pitch), wall = raycast(map.solids, f, { x: -Math.sin(f.yaw) * c, y: Math.sin(f.pitch), z: -Math.cos(f.yaw) * c }, 5);
          assert.ok(!wall, `at ${boss.clock.toFixed(1)} s something is right in front of the camera`);
        }
        boss.think(DT, player, player);
      }
      assert.ok(!scene.holds, 'over before the fight starts');
      assert.ok(watched > 6 && watched < 7.2);
    }
  });
}

/** As much of a battle as an entrance needs. */
function meeting(kind, link = null) {
  const heard = [], stood = [], map = kind === 'demolisher' ? buildLavaPit() : buildAcidWell(), player = createPlayer(map.spawns[0]);
  const game = quiet({ player: () => player, free: () => true, stand: (m) => { stood.push(m); Object.assign(player, { x: m.x, y: m.y, z: m.z }); } });
  const b = { map, link, scene: new Cutscene(), footing: { ...player }, game, share(name, ...args) { if (!b.entrances.muffles(name, args[0])) heard.push(name === 'sound' ? args[0] : name); } };
  b.entrances = new Entrances(b, game, { demolisher: { name: 'D', line: '' }, devourer: { name: 'E', line: '' } });
  const api = quiet({ sound: (...a) => b.share('sound', ...a), crumble: () => b.share('crumble', 0) });
  b.boss = new (kind === 'demolisher' ? Demolisher : Devourer)(1, map, new Nav(map), api, player);
  return { b, heard, stood };
}
test('skipping alone gets the entrance over with, and the fight starts from where it would have', () => {
  for (const kind of ['demolisher', 'devourer']) {
    const { b, heard, stood } = meeting(kind);
    b.entrances.meet(); assert.ok(b.scene.holds); assert.equal(stood.length, 1);
    for (let t = 0; t < 0.6; t += DT) { b.scene.step(DT); b.boss.think(DT, b.game.player(), b.footing); }
    heard.length = 0;
    assert.ok(b.scene.skip());
    assert.notEqual(b.boss.state, 'intro'); assert.ok(!b.entrances.hurried);
    assert.deepEqual(heard, kind === 'demolisher' ? ['roar'] : ['crumble', 'screech']);
    if (kind === 'demolisher') assert.equal(b.boss.up, 1); else assert.ok(b.map.stairs.gone);
    b.entrances.meet(); assert.ok(!b.scene.holds, 'only once');
  }
});
test('with friends, skipping is only for yourself, and whoever comes in late misses it', () => {
  const { b } = meeting('demolisher', { me: 2, tell() {} });
  b.entrances.meet(); b.scene.step(0.6); assert.ok(b.scene.skip());
  assert.equal(b.boss.state, 'intro');
  const late = meeting('devourer', { me: 1, tell() {} });
  late.b.boss.clock = 3; late.b.entrances.meet();
  assert.ok(!late.b.scene.holds);
});

test('a scene that something else cuts short puts its things away, and is not done', () => {
  const scene = new Cutscene(), log = [], script = (n) => ({ shots: [{ until: 1, view: () => ({ at: { x: 0, y: 0, z: 0 }, look: { x: 0, y: 0, z: -1 } }) }], done: () => log.push(`done ${n}`), dropped: () => log.push(`dropped ${n}`) });
  scene.play(script(1)); scene.clear(); scene.play(script(2)); scene.play(script(3)); scene.step(2);
  assert.deepEqual(log, ['dropped 1', 'dropped 2', 'done 3']); scene.clear(); assert.equal(log.length, 3);
});
