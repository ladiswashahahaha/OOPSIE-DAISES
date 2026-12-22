import test from 'node:test';
import assert from 'node:assert/strict';
import { Aim } from '../js/aim.js';
import { WEAPONS, weapon } from '../js/guns.js';
import { readBinds, defaultBinds, actionFor } from '../js/keybinds.js';

const hold = (aim, seconds, gun, wants = true, zoomOnly = false) => { for (let t = 0; t < seconds; t += 1 / 60) aim.step(1 / 60, wants, gun, zoomOnly); return aim; };
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

test('every weapon can aim, and lets go again', () => {
  for (const g of WEAPONS) {
    const aim = hold(new Aim(), 0.6, g);
    assert.ok(g.zoom > 1, g.name);
    near(aim.zoom, g.zoom); near(aim.up, 1);
    assert.equal(aim.scoped, !!g.scope);
    hold(aim, 0.6, g, false);
    near(aim.zoom, 1); near(aim.up, 0);
    assert.equal(aim.scoped, false);
  }
});

test('zoom-only keeps the gun at the hip but still zooms, except on weapons with a scope', () => {
  assert.ok(WEAPONS.some((g) => g.scope));
  for (const g of WEAPONS) {
    const aim = hold(new Aim(), 0.6, g, true, true);
    near(aim.zoom, g.zoom);
    near(aim.up, g.scope ? 1 : 0);
    assert.equal(aim.scoped, !!g.scope);
  }
});

test('the multiplier only counts while aiming, on top of the zoom', () => {
  const aim = new Aim();
  near(aim.slow(0.5), 1);
  hold(aim, 0.6, weapon.thorn);
  near(aim.slow(1), 1 / weapon.thorn.zoom);
  near(aim.slow(0.5), 0.5 / weapon.thorn.zoom);
  hold(aim, 0.6, weapon.thorn, false);
  near(aim.slow(0.5), 1);
});

test('the zoom never jumps, not even when you swap guns while aiming', () => {
  const aim = hold(new Aim(), 0.6, weapon.thorn);
  let last = aim.zoom;
  for (const g of [weapon.shotgun, weapon.thorn, weapon.rifle]) for (let i = 0; i < 30; i++) {
    aim.step(1 / 60, true, g);
    assert.ok(Math.max(aim.zoom / last, last / aim.zoom) < 2, `${last} to ${aim.zoom}`);
    last = aim.zoom;
  }
  assert.equal(aim.scoped, false);
});

test('players with saved keys get aiming on right click, unless they use it already', () => {
  const old = defaultBinds(); delete old.aim;
  assert.equal(actionFor(readBinds(old), 'Mouse2'), 'aim');
  old.jump = ['Mouse2', null];
  assert.equal(actionFor(readBinds(old), 'Mouse2'), 'jump');
});
