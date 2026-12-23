import test from 'node:test';
import assert from 'node:assert/strict';
import { FACE, mouthAt, paintEyes, paintFace, skinAt } from '../js/wrongface.js';

test('the wrong face fits its picture, fades into the dark and opens its mouth', () => {
  const dark = (open) => {
    let mouth = 0, brightest = 0;
    paintFace(open, (u, v, grey) => { assert.ok(u >= 0 && v >= 0 && u < FACE.wide && v < FACE.high && grey >= 0 && grey <= 255); brightest = Math.max(brightest, grey); });
    for (let y = -1.8; y < 0; y += 0.02) for (let x = -0.5; x < 0.5; x += 0.02) if (mouthAt(x, y, open)) { mouth++; assert.ok(skinAt(x, y, open) > 0, 'the mouth is in the face'); }
    assert.ok(brightest > 120, 'you can see it');
    return mouth;
  };
  assert.ok(dark(1) > dark(0) * 5);
  let dots = 0; paintEyes((u, v) => { dots++; assert.ok(u >= 0 && v >= 0 && u < FACE.wide && v < FACE.high); }); assert.ok(dots > 100);
});
