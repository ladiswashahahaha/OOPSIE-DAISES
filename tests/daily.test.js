import test from 'node:test';
import assert from 'node:assert/strict';
import { Daily, dayOf, dayName, untilNext, diceFor, mapOf } from '../js/daily.js';
import { pickBoss, waveEnemies, waveTheme, summons } from '../js/waves.js';
import { Build, offer, offerWeapons } from '../js/upgrades.js';
import { Events } from '../js/events.js';
import { NIGHTMARE } from '../js/nightmare.js';

const NOON = Date.UTC(2026, 11, 23, 12), DAY = 864e5;
const store = () => { const kept = {}; return { getItem: (k) => kept[k] ?? null, setItem(k, v) { kept[k] = String(v); } }; };
const days = Array.from({ length: 4000 }, (_, i) => dayOf(NOON + i * DAY));

/** Everything chance shapes in a run, for someone who picks the nth thing on offer every time. */
function run(day, choose = () => 0) {
  const dice = (what, n) => diceFor(day, what, n), build = new Build(), out = [mapOf(day)];
  const events = new Events({}, {});
  let boss = null;
  for (let wave = 1; wave <= 40; wave++) {
    if (wave % 10 === 0) out.push(boss = pickBoss(boss, dice('boss', wave), wave));
    else { const theme = waveTheme(wave, dice('theme', wave)); out.push(theme?.name, waveEnemies(wave, dice('enemies', wave), 1, theme).join()); }
    events.random = dice('break', wave);
    if (events.due(wave, wave % 2 === 1)) { events.random = dice('event', wave); out.push(events.next(), events.stock().join()); }
    if (wave % 2) continue;
    const random = dice('garden', wave), o = { ...offer(build, random), swap: offerWeapons(build, random) };
    out.push(Object.values(o).map((list) => list.map((u) => u.id).join()).join('|'));
    for (const list of [o.body, o.equipment, o.weapon]) build.take(list[choose(wave) % list.length].id);
  }
  return out;
}

test('the same day is the same run for two people who choose the same', () => {
  for (const day of days.slice(0, 40)) assert.deepEqual(run(day), run(day));
});
test('another day is another run', () => {
  assert.equal(new Set(days.slice(0, 60).map((d) => run(d).join())).size, 60);
  assert.ok(new Set(days.slice(0, 60).map(mapOf)).size > 55);
});
test('other choices still meet the same waves, bosses and events, and nearly the same Garden', () => {
  let same = 0, all = 0;
  for (const day of days.slice(0, 30)) {
    const a = run(day), b = run(day, (wave) => wave);
    assert.equal(a.length, b.length);
    a.forEach((x, i) => {
      if (!x?.includes('|')) { assert.equal(x, b[i]); return; }
      const theirs = b[i].split(/[|,]/);
      for (const id of x.split(/[|,]/)) { all++; if (theirs.includes(id)) same++; }
    });
  }
  assert.ok(same / all > 0.75, `${same} of ${all} offers are the same`);
});
test('the dice are fair: bosses, nightmares and maps come as often as on any other run', () => {
  const count = {};
  for (const day of days) { const b = pickBoss(null, diceFor(day, 'boss', 10), 10); count[b] = (count[b] ?? 0) + 1; assert.ok(!summons(mapOf(day))); }
  for (const n of Object.values(count)) assert.ok(n > 850 && n < 1150, JSON.stringify(count));
  const bad = days.filter((d) => diceFor(d, 'nightmare', 7)() < NIGHTMARE.chance).length / days.length;
  assert.ok(bad > 0.02 && bad < 0.04, `${bad}`);
});
test('picking things by rank is fair too', () => {
  const count = {};
  for (const day of days) for (const u of offer(new Build(), diceFor(day, 'garden', 2)).equipment) count[u.id] = (count[u.id] ?? 0) + 1;
  const rest = Object.entries(count).filter(([id]) => id !== 'perfume').map(([, n]) => n);
  assert.ok(Math.max(...rest) / Math.min(...rest) < 1.3, JSON.stringify(count));
});

test('a day begins at the same moment everywhere', () => {
  const midnight = Date.UTC(2026, 11, 24);
  assert.equal(dayOf(midnight - 1), '2026-12-23'); assert.equal(dayOf(midnight), '2026-12-24');
  assert.equal(dayName('2026-12-23'), '23 December 2026');
  assert.equal(untilNext(NOON), '12 h'); assert.equal(untilNext(midnight - 90 * 60e3), '1 h 30 min'); assert.equal(untilNext(midnight - 1), '1 min');
});
test('one try a day, also after closing the page', () => {
  let now = NOON;
  const kept = store(), open = () => new Daily(kept, 'https://example.test/', () => now), a = open();
  assert.equal(a.dice('boss', 10), Math.random);
  assert.equal(a.start(), mapOf('2026-12-23'));
  assert.equal(a.tried, null, 'closing the page before the first wave costs nothing');
  a.reach(1); a.reach(7);
  const b = open();
  assert.equal(b.tried.wave, 7); assert.equal(b.start(), null);
  assert.match(b.tried.text, /23 December 2026\nI reached wave 7\.\nhttps/);
  a.finish(9, 'the whole story');
  assert.deepEqual(open().tried, { day: '2026-12-23', wave: 9, text: 'the whole story' });
  assert.equal(a.running, null); a.reach(12); assert.equal(open().tried.wave, 9);
  now += DAY;
  assert.equal(open().tried, null); assert.equal(open().start(), mapOf('2026-12-24'));
});
test('a run that goes on past midnight stays the run of its own day', () => {
  let now = Date.UTC(2026, 11, 23, 23, 50);
  const d = new Daily(null, '', () => now);
  d.start(); d.reach(1); now += 36e5; d.reach(5);
  assert.equal(d.running.day, '2026-12-23'); assert.equal(d.dice('boss', 10)(), diceFor('2026-12-23', 'boss', 10)());
  d.finish(5); assert.equal(d.tried, null, 'the next one is waiting');
});
test('it works without storage, and with rubbish in it', () => {
  const d = new Daily(null, '', () => NOON);
  d.start(); d.reach(3); d.stop(); assert.equal(d.tried.wave, 3);
  for (const junk of ['{', 'null', '3', '{"day":"2026-12-23"}']) assert.equal(new Daily({ getItem: () => junk, setItem() {} }, '', () => NOON).tried, null);
});
