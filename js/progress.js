// What you have defeated so far, remembered between visits. It unlocks pages of the Index.
export const ENEMY_GOAL = 15, BOSS_GOAL = 1;
const SAVE = 'oopsie-index';

export class Progress {
  /** goals: { kind: how many it takes }. store: localStorage, or anything like it. */
  constructor(goals, store) {
    this.goals = goals; this.store = store;
    this.counts = Object.fromEntries(Object.keys(goals).map((kind) => [kind, 0]));
    try {
      const saved = JSON.parse(store.getItem(SAVE)) ?? {};
      for (const kind of Object.keys(goals)) if (Number.isInteger(saved[kind]) && saved[kind] > 0) this.counts[kind] = saved[kind];
    } catch { /* storage may be blocked */ }
  }
  unlocked(kind) { return this.counts[kind] >= this.goals[kind]; }
  /** Counts one more. Returns true if that unlocked it. */
  add(kind) {
    if (!(kind in this.counts)) return false;
    const before = this.unlocked(kind);
    this.counts[kind]++;
    try { this.store.setItem(SAVE, JSON.stringify(this.counts)); } catch { /* fine */ }
    return !before && this.unlocked(kind);
  }
}
