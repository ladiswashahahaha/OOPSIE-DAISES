// Once the gardener has gone away angry, the enemies know who is waiting at GRUDGE_WAVE, and it gets to them more every
// wave: they look over their shoulder, freeze, and in the end some of them run. Thinking only; the poses are in enemymodels.js.
// It never lasts: a scare is short, only a few have one at the same time, each of them runs only so often, and the last
// ones of a wave always fight, so a wave stays a fight and can always be finished.
import { GRUDGE_WAVE, growth } from './waves.js';

export const DREAD = {
  start: 0.25,            // how scared they are right after he left; 1 at the end
  often: 0.5,            // chance of a scare each second, for each of them, when they are as scared as can be
  crowd: [0.1, 0.22],     // the part of them that can have one at the same time: at the start, and at the end
  calm: [9, 5],           // seconds before the same one gets scared again
  runs: 2,                // times one of them will run away, ever
  runFrom: 0.3,           // before that nobody runs yet
  last: 3,                // this many left, and they all fight
  near: 6, far: 32,       // too close to you to think of anything else, or too far off for you to notice
  time: { peek: [1, 1.4], balk: [0.7, 1.3], bolt: [1.6, 2.6] },
};
/** The three ways to be scared: a look behind, freezing on the spot, running away. */
export const SCARED = new Set(Object.keys(DREAD.time));

const mix = ([a, b], k) => a + (b - a) * k;
/** How scared everyone is, from 0 to 1. left: enemies still to come or still standing in this wave. */
export const dreadOf = ({ grudge, wave, left, map }) => (!grudge || wave >= GRUDGE_WAVE || left <= DREAD.last || map?.boss || map?.dream ? 0 : DREAD.start + (1 - DREAD.start) * growth(wave));

/** Mixed into Horde, so `this` is the horde. this.dread is how scared they are. */
export const dread = {
  /** Is this one too scared to do anything else right now? If so this says what it does. */
  scared(e, dt, player) {
    const d = this.dread ?? 0;
    if (SCARED.has(e.act)) {
      const hit = e.flash > 0 && e.act !== 'bolt'; // being shot at wakes it up
      if (d > 0 && !hit && e.clock < e.scare) { this[e.act](e, dt, player); return true; }
      e.act = 'chase'; e.clock = 0; e.nerve = mix(DREAD.calm, d) * (0.8 + Math.random() * 0.4);
      return false;
    }
    if (!d) return false;
    e.nerve = (e.nerve ?? 1 + Math.random() * 3) - dt;
    if (e.nerve > 0 || (e.act !== 'chase' && e.act !== 'mend') || Math.random() > DREAD.often * d * dt) return false;
    const far = Math.hypot(player.x - e.body.x, player.z - e.body.z);
    if (!e.sees || far < DREAD.near || far > DREAD.far) return false; // out of your sight it would be wasted
    let busy = 0;
    for (const o of this.list) if (SCARED.has(o.act)) busy++;
    if (busy >= Math.max(1, Math.round(this.list.length * mix(DREAD.crowd, d)))) return false;
    const runs = d > DREAD.runFrom && (e.ran ?? 0) < DREAD.runs && Math.random() < 0.6 * d;
    if (runs) e.ran = (e.ran ?? 0) + 1;
    e.act = runs ? 'bolt' : Math.random() < 0.55 ? 'peek' : 'balk';
    e.clock = 0; e.scare = mix(DREAD.time[e.act], Math.random());
    this[e.act](e, dt, player);
    return true;
  },
  /** Looks over its shoulder. That is only in the pose, but Shieldy's shield turns with it: see blocks(). */
  peek(e, dt, player) { this.facePlayer(e, player, dt); },
  /** Freezes and shakes. */
  balk(e, dt, player) { this.facePlayer(e, player, dt); },
  /** Runs to wherever it is furthest from you, one step of the map at a time, so never off an edge. Nowhere left to go: it freezes. */
  bolt(e, dt) {
    if (e.kind === 'floaty') return; // see fly()
    const { nav } = this, b = e.body, here = nav.locate(b.x, b.y, b.z);
    if (!e.bolting || !here || Math.hypot(e.bolting.x - b.x, e.bolting.z - b.z) < 0.4 || e.boltFrom !== here.id) {
      const { dist } = nav.way(e.prey?.way ?? 0);
      let best = null, most = here ? dist[here.id] + 0.2 : Infinity;
      for (const l of here?.into ?? []) if (l.kind === 'walk' && !l.from.onPad && dist[l.from.id] > most && dist[l.from.id] < Infinity && nav.canWalk(b, l.from)) { best = l.from; most = dist[l.from.id]; }
      e.bolting = best; e.boltFrom = here?.id;
    }
    if (!e.bolting) { e.act = 'balk'; e.clock = 0; e.scare = Math.min(e.scare, 0.9); return; }
    this.go(e, { x: e.bolting.x - b.x, z: e.bolting.z - b.z }, dt);
  },
};
