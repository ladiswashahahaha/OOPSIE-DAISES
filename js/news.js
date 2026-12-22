// Compares two builds, so The Garden can show what a friend just picked.
import { BODY, GROWTHS, MODS } from './upgrades.js';

/** What someone has now that they didn't have before, as things to fit. */
export function news(old, build) {
  const kind = (id) => ([...BODY, ...GROWTHS].some((u) => u.id === id) ? 'body' : MODS.some((u) => u.id === id) ? 'weapon' : 'equipment');
  return [
    ...build.loadout.flatMap((id, slot) => (id === old.loadout[slot] ? [] : [{ kind: 'swap', id, slot, time: 0 }])),
    ...Object.keys(build.levels).filter((id) => build.levels[id] > (old.levels[id] ?? 0)).map((id) => ({ kind: kind(id), id, level: build.levels[id], slot: MODS.find((u) => u.id === id)?.gun, time: 0 })),
  ];
}
