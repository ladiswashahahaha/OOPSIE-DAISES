import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, SLOTS, FIRST, SKINS, Closet, cleanStyle, howTo, reskin } from '../js/cosmetics.js';
import { readFileSync } from 'node:fs';
import { KINDS } from '../js/enemies.js';
import { Progress } from '../js/progress.js';
import { Coop } from '../js/coop.js';

const GOALS = { ...Object.fromEntries(Object.keys(KINDS).map((k) => [k, 15])), demolisher: 1, devourer: 1, oopsie: 1, gardener: 1, hunger: 1 };
const shelf = (kept = {}) => ({ getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } });
const closet = (store = shelf(), best = 0) => new Closet(new Progress(GOALS, store), store, best);
const item = (c, slot, id) => c.list(slot).find((i) => i.id === id);

test('everything can be earned, says how, and exists as a drawing or a colour', () => {
  for (const [slot] of SLOTS) for (const [id, i] of Object.entries(ITEMS[slot])) {
    assert.equal(!i.how, id === FIRST[slot], `${slot} ${id}`);
    assert.ok(howTo(i).length > 5 && i.name && i.line);
    if (i.how) assert.ok(i.how[1] > 0);
    assert.equal(['oopsie', 'gardener', 'hunger'].includes(i.how?.[0]), !!i.secret, 'the secret bosses stay a secret');
  }
  const drawings = readFileSync(new URL('../js/costumes.js', import.meta.url), 'utf8'); // needs a browser to run
  for (const id of [...Object.keys(ITEMS.hat), ...Object.keys(ITEMS.scarf)]) assert.match(drawings, new RegExp(`^  ${id}: \\{`, 'm'));
  assert.deepEqual(Object.keys(SKINS), Object.keys(ITEMS.gun));
});

test('you start with the plain things, and can only wear what you have earned', () => {
  const c = closet();
  assert.deepEqual(c.style, FIRST);
  assert.deepEqual(c.unseen, []);
  assert.equal(c.wear(item(c, 'hat', 'pot')), false);
  assert.deepEqual(c.reach('clear', 2).map((i) => i.id), ['stripes', 'tape']);
  assert.deepEqual(c.reach('clear', 1), [], 'a worse run takes nothing away');
  assert.deepEqual(c.reach('clear', 3).map((i) => i.id), ['pot']);
  assert.equal(c.wear(item(c, 'hat', 'pot')), true);
  assert.equal(c.style.hat, 'pot');
});

test('kills from the Index count, and news comes once', () => {
  const store = shelf(), progress = new Progress(GOALS, store), c = new Closet(progress, store);
  progress.add('demolisher');
  assert.deepEqual(c.news().map((i) => i.id).sort(), ['horns', 'magma']);
  assert.deepEqual(c.news(), []);
  assert.equal(c.unseen.length, 2);
  c.look(c.unseen[0]);
  assert.equal(c.unseen.length, 1);
});

test('it is all remembered, older runs count, and a broken or cheeky save is repaired', () => {
  const store = shelf(), c = closet(store, 5); // best wave 5: cleared 4
  c.wear(item(c, 'scarf', 'stripes'));
  for (let i = 0; i < 5; i++) c.add('falls');
  const again = closet(store);
  assert.equal(again.style.scarf, 'stripes');
  assert.ok(again.unlocked(item(again, 'paint', 'rust')) && again.unlocked(item(again, 'hat', 'pot')));
  for (const bad of ['{', 'null', '7', '{"style":{"hat":"crown","gun":"__proto__"},"stats":{"clear":"x","falls":-4},"seen":3}']) assert.deepEqual(closet(shelf({ 'oopsie-wardrobe': bad })).style, FIRST);
});

test('a style from someone else can only hold things that exist', () => {
  for (const bad of [undefined, null, 4, 'x', {}, { hat: 'toString', scarf: 3, paint: ['gold'], gun: {} }]) assert.deepEqual(cleanStyle(bad), FIRST);
  assert.equal(cleanStyle({ hat: 'cone', extra: 1 }).hat, 'cone');
});

test('friends hear what you wear, also through the host', () => {
  const sent = [], dressed = [], c = new Coop({ battle: {}, look: () => ({ levels: {}, loadout: ['a'], style: { hat: 'cone' } }), changed() {}, dressed: (m) => dressed.push(m) });
  Object.assign(c, { role: 'host', code: 'ABCDE', room: { all: (m) => sent.push(m), send() {} } });
  c.game.version = '1';
  c.hearGuest(2, { k: 'hi', v: '1', name: 'Bo' });
  assert.equal(sent.at(-1).style.hat, 'cone');
  c.hearGuest(2, { k: 'look', levels: {}, loadout: ['b'], style: { hat: 'tophat', gun: 'nonsense' } });
  assert.deepEqual([dressed[0].style.hat, dressed[0].style.gun], ['tophat', 'factory']);
  assert.equal(sent.at(-1).style.hat, 'tophat');
});

test('a skin changes the colours of a gun and nothing else', () => {
  assert.deepEqual(reskin('factory', 3, 4, [1, 2, 3]), [1, 2, 3]);
  for (const id of Object.keys(SKINS)) for (let x = 0; x < 77; x++) for (const p of [[0, 0, 0], [90, 90, 96], [200, 90, 40], [255, 255, 255]]) for (const v of reskin(id, x, x % 32, p)) assert.ok(v >= 0 && v <= 255);
});

test('Versus, punches and nukes have goals too, and a good old best wave counts', () => {
  const c = closet(shelf(), 47), ids = (items) => items.map((i) => i.id).sort();
  for (const [slot, id] of [['hat', 'volcano'], ['paint', 'chrome'], ['gun', 'rainbow']]) assert.ok(c.unlocked(item(c, slot, id)), id);
  assert.ok(!c.unlocked(item(c, 'hat', 'planets')));
  assert.deepEqual(ids(c.add('wins')), ['laurel']);
  assert.deepEqual(ids(c.add('flawless')), ['mint']);
  assert.deepEqual(ids(c.add('nukes')), ['warhead']);
  assert.deepEqual([c.add('duels'), c.add('duels'), ids(c.add('duels'))], [[], [], ['bandana']]);
});
