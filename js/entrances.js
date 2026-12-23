// The bosses' entrances, as scripts for cutscene.js. The boss does what it always does in its 'intro'; this only
// films it, in time with the boss's own clock, so friends see the same thing at the same moment.
import { BODY } from './demolisher.js';

const ease = (k) => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k;
const between = (a, b, k) => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k) });
const APART = 1.7; // metres between friends
const CRIES = new Set(['roar', 'screech']); // all you hear of an entrance you skip

/** Where you stand while a boss arrives: a safe spot across from it, next to your friends. n: your number. */
export function markFor(map, boss, n = 0) {
  const to = map.boss === 'demolisher' ? boss : { x: 0, z: 0 }, far = (s) => Math.hypot(s.x - to.x, s.z - to.z);
  const { x, y, z } = [...map.spawns].sort((a, b) => far(b) - far(a))[0], dx = to.x - x, dz = to.z - z, l = Math.hypot(dx, dz);
  const side = [0, 1, -1, 2][n] * APART;
  return { x: x - (dz / l) * side, y, z: z + (dx / l) * side, yaw: Math.atan2(-dx, -dz), pitch: 0.14 };
}

const SHOTS = {
  // Eyes first, then the rest of it, then the roar.
  demolisher(boss, mark) {
    const l = Math.hypot(mark.x - boss.x, mark.z - boss.z), f = { x: (mark.x - boss.x) / l, z: (mark.z - boss.z) / l };
    /** So far in front of the boss, so far to its left, this high. */
    const front = (out, side, y) => ({ x: boss.x + f.x * out + f.z * side, y, z: boss.z + f.z * out - f.x * side });
    const head = () => boss.place(BODY.head);
    return [
      { until: 3.2, fov: 58, view: (t, k) => ({ at: front(mix(27, 17, ease(k)), mix(6, 1.5, k), mix(-3.2, 1.5, ease(k))), look: { ...head(), y: Math.max(boss.lava + 1, head().y) }, roll: -0.05 }) },
      { until: 5.6, fov: 62, view: (t, k) => ({ at: front(l + mix(3.6, 4.6, k), 1.5, mark.y + mix(0.7, 1.1, k)), look: front(0, 0, mix(7, 13, ease(k))) }) },
      { until: 6.8, fov: 56, view: (t, k) => ({ at: front(mix(19, 16, k), -5, boss.lava + 18), look: head(), roll: 0.09 }) },
    ];
  },
  // Something under the acid, the stairs go, and then it looks at you.
  devourer(boss, mark) {
    const { stairs } = boss.map, z = stairs.z, head = () => ({ x: boss.head.x, y: boss.head.y, z: boss.head.z });
    return [
      { until: 1.9, fov: 60, view: (t, k) => ({ at: { x: mix(-10, -8, k), y: -5.5, z: z + 9 }, look: { x: mix(20, 9, k), y: -7, z }, roll: 0.05 }) },
      { until: 3.9, fov: 74, view: (t, k) => ({ at: { x: -13, y: mix(1, 3, k), z: z + 11 }, look: { x: 1, y: 2, z }, roll: -0.06 }) },
      { until: 5.6, fov: 64, view: (t, k) => ({ at: { x: 1.4, y: mark.y + mix(0.8, 1.2, k), z: mark.z + mix(3.4, 4.2, k) }, look: { x: 0, y: mix(2, 6, ease(k)), z } }) },
      { until: 6.9, fov: 60, view: (t, k) => ({ at: { x: mix(4.4, 3.4, k), y: mix(8.6, 9.6, k), z: mix(35, 32.5, k) }, look: between({ x: 0, y: 8, z: z + 1 }, head(), 0.7), roll: -0.08 }) },
    ];
  },
  // A house in the road. A light goes on. Then it has legs.
  landlord(boss, mark) {
    const l = Math.hypot(mark.x, mark.z), f = { x: mark.x / l, z: mark.z / l }, at = (out, side, y) => ({ x: f.x * out + f.z * side, y, z: f.z * out - f.x * side });
    return [
      { until: 2.4, fov: 50, view: (t, k) => ({ at: at(mix(27, 22, ease(k)), mix(4, 2, k), 1.8), look: at(0, 0, mix(9, 8.6, k)) }) },
      { until: 4, fov: 66, view: (t, k) => ({ at: at(mix(20, 21, k), -9, 1.9), look: at(5, -3, mix(3, 9, ease(k))), roll: 0.07 }) },
      { until: 5.6, fov: 64, view: (t, k) => ({ at: at(l + mix(3.6, 4.6, k), 1.4, mark.y + mix(0.8, 1.2, k)), look: at(0, 0, mix(8, 15, ease(k))) }) },
      { until: 6.8, fov: 60, view: (t, k) => ({ at: at(mix(24, 20, k), 3.5, mix(12, 14, k)), look: { ...boss.centre() }, roll: -0.08 }) },
    ];
  },
  // It drops out of the clouds with its lids shut. Then they aren't.
  overseer(boss, mark) {
    const l = Math.hypot(mark.x, mark.z), f = { x: mark.x / l, z: mark.z / l }, at = (out, side, y) => ({ x: f.x * out + f.z * side, y, z: f.z * out - f.x * side });
    return [
      { until: 2.7, fov: 70, view: (t, k) => ({ at: at(17, 5, 1.4), look: { x: 0, y: Math.min(40, boss.y), z: 0 }, roll: 0.06 }) },
      { until: 4.6, fov: 48, view: (t, k) => ({ at: at(mix(17, 12.5, ease(k)), 0, mix(9, 9.8, k)), look: boss.centre() }) },
      { until: 5.6, fov: 64, view: (t, k) => ({ at: at(l + mix(3.6, 4.4, k), 1.2, mark.y + 1.8), look: at(0, 0, mix(6, 9, k)) }) },
      { until: 6.9, fov: 58, view: (t, k) => ({ at: at(mix(18, 15, k), -5, 5), look: boss.centre(), roll: 0.09 }) },
    ];
  },
};

/** The script for this boss. */
export function entrance(kind, boss, mark, { name, line }, skipped) {
  return { shots: SHOTS[kind](boss, mark), time: () => (boss.state === 'intro' ? boss.clock : Infinity), name: { big: name, small: line, from: 5.75 }, skipped };
}

/** Shows each boss's entrance once, when it turns up. */
export class Entrances {
  met = null; hurried = false;
  /** game: what main.js offers a battle; from it, free() and stand(). names: BOSSES from battle.js. */
  constructor(battle, game, names) { Object.assign(this, { battle, game, names }); }
  meet() {
    const { battle, game } = this, { boss, map, link } = battle;
    if (boss === this.met) return;
    this.met = boss;
    if (!boss || boss.state !== 'intro' || boss.clock > 1 || !SHOTS[map.boss] || !game.free()) return; // you can also come in too late for it
    const mark = markFor(map, boss, link?.me ?? 0);
    game.stand(mark);
    // With friends the others may still be watching, so then you just wait in your own body.
    battle.scene.play(entrance(map.boss, boss, mark, this.names[map.boss], () => { if (!link) this.hurry(); }));
  }
  /** Nobody is watching any more: the boss gets its entrance over with at once. */
  hurry() {
    const { battle, game } = this, { boss } = battle;
    this.hurried = true;
    try { for (let t = 0; t < 12 && boss.state === 'intro'; t += 1 / 60) boss.think(1 / 60, game.player(), battle.footing); } finally { this.hurried = false; }
  }
  /** Is this something you shouldn't notice while it hurries? */
  muffles(name, what) { return this.hurried && name !== 'crumble' && !CRIES.has(what); }
}
