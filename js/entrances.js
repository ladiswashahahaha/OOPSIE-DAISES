// The bosses' entrances, as scripts for cutscene.js. The boss does what it always does in its 'intro'; this only
// films it, in time with the boss's own clock, so friends see the same thing at the same moment.
import { BODY } from './demolisher.js';
import { raycast } from './world.js';
import { GRAB } from './footbath.js';
import { PEACE, SEAT, SUNSET } from './grudge.js';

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
  // A bathtub, bubbles, two eyes. It licks one of them. Then it looks at your feet.
  toelicker(boss, mark) {
    const l = Math.hypot(mark.x, mark.z), f = { x: mark.x / l, z: mark.z / l }, at = (out, side, y) => ({ x: f.x * out + f.z * side, y, z: f.z * out - f.x * side });
    return [
      { until: 3.1, fov: 54, view: (t, k) => ({ at: at(mix(20.5, 16, ease(k)), mix(-6, -3.5, k), mix(-1.5, -3.4, k)), look: at(4, 0, -4.6), roll: 0.04 }) },
      { until: 4.6, fov: 68, view: (t, k) => ({ at: at(l + mix(3.6, 4.4, k), -1.6, mark.y + mix(0.8, 1.2, k)), look: at(0, 0, mix(-2, 5, ease(k))) }) },
      { until: 6.1, fov: 50, view: (t, k) => ({ at: at(mix(20, 17, ease(k)), 3.5, 5.5), look: at(3, 0, 3.6), roll: -0.06 }) },
      { until: 6.9, fov: 26, view: (t, k) => ({ at: at(l - 12, -2.6, mark.y + 1.3), look: { x: mark.x, y: mark.y + mix(1.5, 0.45, ease(k)), z: mark.z }, roll: 0.05 }) }, // your feet
    ];
  },
  // The oldest joke there is, and it is on you.
  sole(boss, mark) {
    const l = Math.hypot(mark.x, mark.z), f = { x: mark.x / l, z: mark.z / l }, at = (out, side, y) => ({ x: f.x * out + f.z * side, y, z: f.z * out - f.x * side });
    return [
      { until: 2.2, fov: 60, view: (t, k) => ({ at: at(l - mix(4, 3.4, k), 1.6, mark.y + 1), look: { x: mark.x, y: mark.y + 1, z: mark.z }, roll: -0.08 }) },
      { until: 3.9, fov: 60, view: (t, k) => ({ at: at(mix(17, 14, k), -5, 1), look: at(0, 0, mix(1, 8, ease(k))) }) },
      { until: 5.5, fov: 48, view: (t, k) => ({ at: at(mix(13, 9.5, ease(k)), 0, 6), look: at(0, 0, 6) }) },
      { until: 6.9, fov: 62, view: (t, k) => ({ at: at(l + mix(3.4, 4.2, k), 1.3, mark.y + 1.6), look: at(0, 0, 6), roll: 0.05 }) },
    ];
  },
  // He is only watering his plants. Then he isn't.
  gardener(boss, mark) {
    const l = Math.hypot(mark.x, mark.z), f = { x: mark.x / l, z: mark.z / l }, at = (out, side, y) => ({ x: f.x * out + f.z * side, y, z: f.z * out - f.x * side });
    return [
      { until: 2.2, fov: 40, view: (t, k) => ({ at: at(mix(5.6, 4.4, ease(k)), 1.3, 1.1), look: at(0, 0, 0.95) }) },
      { until: 3.5, fov: 34, view: (t, k) => ({ at: at(mix(3.6, 3.2, k), 0, 0.85), look: at(0, 0, 1) }) },
      { until: 5.5, fov: 62, view: (t, k) => ({ at: at(mix(9, 17, ease(k)), mix(1, 3, k), 0.9), look: at(0, 0, mix(0.8, 6.6, ease(k))), roll: -0.04 }) },
      { until: 6.9, fov: 58, view: (t, k) => ({ at: at(mix(18, 15, k), -3.5, 2.2), look: at(0, 0, 6.4), roll: 0.08 }) },
    ];
  },
  // Something is folded up in the middle of the floor, eating. It stops. It is a lot taller than that.
  hunger(boss, mark) {
    const l = Math.hypot(mark.x, mark.z), f = { x: mark.x / l, z: mark.z / l }, at = (out, side, y) => ({ x: f.x * out + f.z * side, y, z: f.z * out - f.x * side });
    return [
      { until: 2.1, fov: 46, view: (t, k) => ({ at: at(mix(16, 11.5, ease(k)), 2.5, mix(1.7, 2.3, k)), look: at(0, 0, 2.6) }) },
      { until: 4.4, fov: 66, view: (t, k) => ({ at: at(mix(8.5, 9.5, k), -2.2, 0.8), look: at(0.5, 0, mix(2.8, 8, ease(k))), roll: 0.05 }) },
      { until: 5.35, fov: 32, view: (t, k) => ({ at: at(mix(12, 10.5, k), 1.4, 6.6), look: at(0.6, 0, mix(9.4, 7.6, ease(k))), roll: -0.05 }) },
      { until: 6.9, fov: 68, view: (t, k) => ({ at: at(mix(11.5, 8.6, ease(k)), 0.6, 4.4), look: at(0, 0, 7.2), roll: 0.08 }) },
    ];
  },
  // He has his back to you. He heard that. His head comes round first.
  reaper(boss, mark) {
    const l = Math.hypot(mark.x, mark.z), f = { x: mark.x / l, z: mark.z / l }, at = (out, side, y) => ({ x: f.x * out + f.z * side, y, z: f.z * out - f.x * side });
    return [
      { until: 2.2, fov: 58, view: (t, k) => ({ at: at(l - mix(2, 6, ease(k)), 2.4, mark.y + mix(1.2, 1.9, k)), look: at(0, 0, mix(3, 4.4, k)) }) },
      { until: 4.2, fov: 46, view: (t, k) => ({ at: at(mix(11, 8.5, ease(k)), -1.5, mix(5.4, 6.2, k)), look: at(0, 0, 6.2), roll: 0.04 }) },
      { until: 5.5, fov: 34, view: (t, k) => ({ at: at(mix(9, 8, k), -1.8, 5), look: at(1.2, 0, 6.6), roll: -0.05 }) },
      { until: 6.9, fov: 64, view: (t, k) => ({ at: at(mix(12, 9.5, k), 2, 1.5), look: at(0, 0, 6), roll: 0.09 }) },
    ];
  },
};

/**
 * The Toelicker isn't as dead as it looks: a hand comes out of its mouth for you. at: where you stand; carry(place)
 * puts you somewhere, dark() turns the lights out.
 */
export function taken(battle, boss, at, { carry, dark, skipped }) {
  const maw = boss.maw(), l = Math.hypot(at.x - maw.x, at.z - maw.z) || 1, f = { x: (at.x - maw.x) / l, z: (at.z - maw.z) / l };
  const from = (out, side, y) => ({ x: maw.x + f.x * out + f.z * side, y, z: maw.z + f.z * out - f.x * side }), hand = () => boss.handFor(at);
  return {
    time: () => (battle.boss === boss && boss.state === 'grab' ? boss.clock : Infinity), skipped,
    shots: [
      { until: 2.1, fov: 52, view: (t, k) => ({ at: from(mix(13, 10.5, ease(k)), mix(-5, -3, k), maw.y + mix(3.4, 2.2, k)), look: { ...maw, y: maw.y + 0.6 }, roll: 0.06 }) },
      { until: GRAB.hold + 0.1, fov: 74, view: (t, k) => ({ at: { ...from(l + 3.4, -1.6, at.y + 1.3) }, look: between({ ...maw }, hand(), 0.65) }) },
      { until: GRAB.pull, fov: 58, view: (t, k) => ({ at: from(l - mix(4.6, 4, k), -2.4, at.y + 1.9), look: { x: at.x, y: at.y + 1.1, z: at.z }, roll: -0.09 }) },
      { until: GRAB.end, fov: 80, view: (t, k) => { const h = hand(), b = ease(k); return { at: { x: mix(h.x + f.x * 5, maw.x + f.x * 1.2, b * b), y: mix(h.y + 1.6, maw.y + 0.4, b), z: mix(h.z + f.z * 5, maw.z + f.z * 1.2, b * b) }, look: { x: maw.x - f.x * 3, y: maw.y, z: maw.z - f.z * 3 }, roll: b * 0.7 }; } },
    ],
    step: (dt, t) => {
      const h = hand();
      carry(t < GRAB.hold ? at : { x: h.x, y: h.y - 0.9, z: h.z });
      if (t > GRAB.end - 0.25) dark();
    },
  };
}
/** Where the hand finds you: on the toe in front of its face, next to your friends. n: your number. */
export function reachable(map, boss, n = 0) {
  const s = Math.sin(boss.yaw), c = Math.cos(boss.yaw), toe = map.slabs.filter((o) => !o.gone).sort((a, b) => (b.x * s + b.z * c) - (a.x * s + a.z * c))[0], l = Math.hypot(toe.x, toe.z), out = [0, 1, -1, 0][n] * APART, side = n > 2 ? -3.5 : -1.8; // clear of the knuckle
  return { x: toe.x + (toe.x / l) * out + (toe.z / l) * side, y: toe.y, z: toe.z + (toe.z / l) * out - (toe.x / l) * side, yaw: Math.atan2(toe.x, toe.z) };
}

/** Your place on the edge of his garden, next to him and your friends. n: your number. */
export const seatFor = (n = 0) => ({ x: SEAT.x + n * 1.3, y: 0, z: SEAT.z, yaw: SEAT.yaw, pitch: 0 });
/** You won. The two of you watch the sun go down. */
export function sunset(battle, boss, skipped) {
  const u = { x: -Math.sin(SEAT.yaw), z: -Math.cos(SEAT.yaw) }, at = (out, side, y) => ({ x: SEAT.x - 0.7 + u.x * out + u.z * side, y, z: SEAT.z + u.z * out - u.x * side });
  return {
    time: () => (battle.boss === boss && boss.state === 'sunset' ? boss.clock - SUNSET.seats : Infinity), sit: true, skipped,
    name: { big: 'you won', small: '', from: SUNSET.won - SUNSET.seats },
    shots: [
      { until: 4, fov: 46, view: (t, k) => ({ at: at(mix(-5.4, -4.6, k), -0.5, mix(1.7, 1.5, k)), look: at(20, 0, mix(1.9, 1.2, k)) }) },
      { until: 6.2, fov: 40, view: (t, k) => ({ at: at(mix(3.4, 3.1, k), mix(-1.5, -1, k), 1.1), look: at(0, 0, 0.75) }) },
      { until: SUNSET.over - SUNSET.seats, fov: 50, view: (t, k) => ({ at: at(mix(-6, -9, k), 0.4, mix(1.8, 2.6, k)), look: at(20, 0, mix(2, 1.6, k)) }) },
    ],
  };
}
/** You did win. He sits down, and he has something for you. */
export function peace(battle, boss) {
  const s = Math.sin(boss.yaw), c = Math.cos(boss.yaw), at = (out, side, y) => ({ x: boss.x + s * out + c * side, y, z: boss.z + c * out - s * side });
  const back = (out, side, y) => { // as far as there is room for
    const to = at(out, side, y), from = { x: boss.x, y: 0.6, z: boss.z }, dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, l = Math.hypot(dx, dy, dz), wall = raycast(boss.map.solids, from, { x: dx / l, y: dy / l, z: dz / l }, l + 0.8)?.t ?? l + 0.8, spot = (k) => ({ x: from.x + dx * k, y: from.y + dy * k, z: from.z + dz * k });
    let k = Math.min(1, (wall - 0.8) / l); const tight = (p) => boss.map.solids.some((o) => p.x > o.x0 - 0.4 && p.x < o.x1 + 0.4 && p.y > o.y0 - 0.4 && p.y < o.y1 + 0.4 && p.z > o.z0 - 0.4 && p.z < o.z1 + 0.4);
    while (k > 0.1 && tight(spot(k))) k -= 0.03;
    return spot(k);
  };
  return {
    time: () => (battle.boss === boss && boss.state === 'dying' ? boss.clock - PEACE.sits : Infinity),
    shots: [
      { until: 3.6, fov: 38, view: (t, k) => ({ at: back(mix(3.6, 2.7, ease(k)), 0.7, 0.9), look: at(0, 0, 0.62) }) },
      { until: PEACE.over - PEACE.sits, fov: 56, view: (t, k) => ({ at: back(mix(4, 8, ease(k)), mix(0.7, 2, k), mix(1.1, 3, ease(k))), look: at(-3, 0, mix(0.7, 1.6, k)) }) },
    ],
  };
}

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
    if (boss?.state === 'grab' && this.gone !== boss) {
      this.gone = boss;
      boss.prey = (link?.team ?? [battle.solo]).map((m) => ({ from: reachable(map, boss, m.id), now: m.body })); // a hand for everyone
      if (boss.clock < 1 && game.free()) {
        const at = reachable(map, boss, link?.me ?? 0);
        game.stand(at);
        battle.scene.play(taken(battle, boss, at, { carry: (p) => Object.assign(game.player(), { x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0 }), dark: () => game.fade(true), skipped: () => { if (!link) this.hurry(); } }));
      }
    }
    this.gardener(boss);
    if (boss === this.met) return;
    this.met = boss;
    if (!boss || boss.state !== 'intro' || boss.clock > 1 || !SHOTS[map.boss] || !game.free()) return; // you can also come in too late for it
    const mark = markFor(map, boss, link?.me ?? 0);
    game.stand(mark);
    // With friends the others may still be watching, so then you just wait in your own body.
    battle.scene.play(entrance(map.boss, boss, mark, this.names[map.boss], () => { if (!link) this.hurry(); }));
  }
  /** The first time he goes down it is a lovely evening, and then it isn't. The second time it really is over. */
  gardener(boss) {
    const { battle, game } = this, { map, link } = battle, now = boss?.state === 'sunset' && boss.clock >= SUNSET.seats - 0.1 ? 'sunset' : boss?.state === 'notover' ? 'notover' : boss?.state === 'dying' && boss.sits && boss.clock > PEACE.sits ? 'peace' : null;
    if (map?.boss !== 'gardener' || now === this.moment) return;
    this.moment = now;
    if (now === 'notover') { battle.scene.clear(); if (game.free()) game.stand(markFor(map, boss, link?.me ?? 0)); game.twist?.(); }
    if (now === 'peace') game.rise?.(); // nobody misses the end
    if (!now || !game.free()) return;
    if (now === 'sunset') { game.stand(seatFor(link?.me ?? 0)); battle.scene.play(sunset(battle, boss, () => { if (!link) boss.clock = SUNSET.over; })); }
    if (now === 'peace') battle.scene.play(peace(battle, boss));
  }
  /** Nobody is watching any more: the boss gets its entrance, or its hand, over with at once. */
  hurry() {
    const { battle, game } = this, { boss } = battle;
    const { state } = boss;
    this.hurried = true;
    try { for (let t = 0; t < 12 && boss.state === state; t += 1 / 60) boss.think(1 / 60, game.player(), battle.footing); } finally { this.hurried = false; }
  }
  /** Is this something you shouldn't notice while it hurries? */
  muffles(name, what) { return this.hurried && !['crumble', 'swallowed', 'fade'].includes(name) && !CRIES.has(what); }
}
