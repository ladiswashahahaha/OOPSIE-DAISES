// Choosing your weapons before Practice or a boss fight. The page itself needs a browser; this is what you can pick.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Picks } from '../js/picks.js';
import { START, SLOTS, SPECIALS, GIFTS, weapon } from '../js/guns.js';

const shelf = (saved) => { const all = new Map(saved ? [['oopsie-picks', saved]] : []); return { getItem: (k) => all.get(k) ?? null, setItem: (k, v) => all.set(k, v) }; };
const every = (picks) => SLOTS.flatMap((_, slot) => picks.options(slot).map((w) => w.id));

test('you start with the usual, and can take one of everything for each slot', () => {
  const picks = new Picks(shelf());
  assert.deepEqual(picks.loadout, START);
  for (const id of every(picks)) { assert.ok(picks.choose(id)); assert.equal(picks.loadout[weapon[id].slot], id); }
  assert.ok(picks.loadout.every((id, slot) => weapon[id].slot === slot));
  picks.usual(); assert.deepEqual(picks.loadout, START);
});
test('what you chose is still there next time', () => {
  const store = shelf(), picks = new Picks(store);
  picks.choose('bow'); picks.choose('jack');
  assert.deepEqual(new Picks(store).loadout, ['bow', 'shotgun', 'blaster', 'jack']);
  assert.deepEqual(START, ['rifle', 'shotgun', 'blaster', 'fist'], 'a normal run still starts the same');
});
test('secrets stay secret until you have found them', () => {
  const store = shelf(), rare = [...SPECIALS, ...GIFTS].map((w) => w.id);
  let picks = new Picks(store);
  for (const id of ['scooter', ...rare]) { assert.ok(!every(picks).includes(id)); assert.equal(picks.choose(id), false); }
  picks.meet(['rifle', 'pinball', 'wateringcan', 'fist']);
  picks = new Picks(store, (kind) => kind === 'gardener');
  assert.deepEqual(every(picks).filter((id) => ['scooter', ...rare].includes(id)).sort(), ['pinball', 'scooter', 'wateringcan']);
});
test('whatever was saved, you end up with four real weapons', () => {
  for (const bad of ['', '{', 'null', '[]', '{"loadout":5,"met":7}', '{"loadout":["scooter","toString","fist","fist"],"met":["rifle",null]}'])
    assert.deepEqual(new Picks(shelf(bad)).loadout, START, bad);
  const picks = new Picks(null);
  picks.surprise(); assert.ok(picks.loadout.every((id, slot) => weapon[id].slot === slot));
});
