import test from 'node:test';
import assert from 'node:assert/strict';
import { PAGES, Story, PageDrop } from '../js/story.js';
import { KINDS } from '../js/enemies.js';
import { BOSS_ORDER } from '../js/waves.js';
import { generateMap } from '../js/mapgen.js';
import { buildLavaPit } from '../js/lavapit.js';

const shelf = () => { const kept = {}; return { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }; };
const lying = PAGES.filter((p) => p.how === 'found');

test('every page is short enough to read in a fight and has a picture, and every boss guards one', () => {
  assert.equal(new Set(PAGES.map((p) => p.id)).size, PAGES.length);
  for (const p of PAGES) {
    assert.ok(p.text.join(' ').split(/\s+/).length <= 75, p.title);
    assert.ok(['player', 'daisy', 'fortress'].includes(p.photo) || p.photo in KINDS || BOSS_ORDER.includes(p.photo) || p.photo === p.boss, p.title);
  }
  assert.deepEqual(PAGES.filter((p) => p.boss && !p.secret).map((p) => p.boss).sort(), [...BOSS_ORDER].sort());
  assert.equal(PAGES.filter((p) => !p.secret).at(-1).how, 'end');
});

test('pages turn up in order, are remembered, and the ending comes last', () => {
  const store = shelf();
  let story = new Story(store);
  assert.deepEqual(story.add('grew').map((p) => p.id), ['grew']);
  assert.deepEqual(story.add('grew'), []); // only once
  for (const p of lying) { assert.equal(story.next, p); story.add(p.id); story = new Story(store); }
  assert.equal(story.next, null);
  assert.equal(story.beaten('devourer').length, 1);
  assert.equal(story.has('home'), false);
  assert.deepEqual(story.beaten('demolisher').map((p) => p.id), ['whistle', 'home']);
  story = new Story(store);
  assert.deepEqual(story.count, { have: 16, all: 16 }); // the secret page is not missed, and doesn't count
  assert.deepEqual(story.beaten('oopsie').map((p) => p.id), ['first']);
  assert.deepEqual(story.count, { have: 16, all: 16 });
});

test('opening a page marks it as read, and broken or blocked saves do no harm', () => {
  const store = shelf(), story = new Story(store);
  story.add('grew');
  story.open('welcome'); // not found yet
  assert.deepEqual(story.unread.map((p) => p.id), ['grew']);
  story.open('grew');
  assert.deepEqual(new Story(store).unread, []);
  for (const bad of ['7', '[]', 'nope', '{"found":["x",3]}', '{"found":5}']) assert.equal(new Story({ getItem: () => bad }).found.size, 0);
  assert.equal(new Story(null).add('grew').length, 1);
});

test('one page a wave, out of reach at first, and picked up by touching it', () => {
  const story = new Story(null), drop = new PageDrop(story);
  for (let i = 0; i < 6; i++) {
    const map = generateMap(`pages ${i}`), at = map.spawns[0], player = { x: at.x, y: at.y, z: at.z, height: 1.8 };
    drop.clear(); drop.begin(1, map, player);
    assert.ok(drop.at, map.seed);
    assert.deepEqual(drop.step(player), []);
    const spot = drop.at;
    drop.begin(2, map, player);
    assert.equal(drop.at, spot); // the old one is still waiting
    Object.assign(player, { x: spot.x + 1, y: spot.y - 1.2, z: spot.z });
    assert.equal(drop.step(player).length, 1);
    drop.begin(2, map, { x: at.x, z: at.z });
    assert.equal(drop.at, null); // no second one in the same wave
  }
  drop.clear(); drop.begin(10, buildLavaPit(), { x: 0, y: 0, z: 0 });
  assert.equal(drop.at, null); // you have enough to do there
});

test('a page only lies where you can get to it', () => {
  const drop = new PageDrop(new Story(null)), map = generateMap('reach'), only = map.spots.find((s) => Math.hypot(s.x, s.z) > 30);
  drop.begin(1, map, { x: 0, z: 0 }, (s) => s === only);
  assert.deepEqual([drop.at.x, drop.at.z], [only.x, only.z]);
});
