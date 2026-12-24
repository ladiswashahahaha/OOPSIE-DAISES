// The weapons you chose for Practice and for boss fights from the Index, remembered between visits.
// No graphics in here: armoury.js is the page where you choose.
import { WEAPONS, CAMPAIGN, SPECIALS, GIFTS, SLOTS, START, weapon } from './guns.js';
import { FISTS } from './fists.js';

const SAVE = 'oopsie-picks';
const RARE = [...SPECIALS, ...GIFTS]; // only here once you've had one in a run

export class Picks {
  /** storage: localStorage, or anything like it. has(kind): is this in your Index, or for 'campaign': did you win it? */
  constructor(storage, has = () => false) {
    Object.assign(this, { storage, has, loadout: [...START], met: new Set() });
    try {
      const saved = JSON.parse(storage.getItem(SAVE)) ?? {};
      for (const w of RARE) if (Array.isArray(saved.met) && saved.met.includes(w.id)) this.met.add(w.id);
      if (Array.isArray(saved.loadout)) for (const id of saved.loadout) this.choose(id, false);
    } catch { /* storage may be blocked */ }
  }
  save() { try { this.storage.setItem(SAVE, JSON.stringify({ loadout: this.loadout, met: [...this.met] })); } catch { /* fine */ } }
  /** Everything you can pick for a slot. What you haven't found yet isn't in it, so it stays a surprise. */
  options(slot) { return [...WEAPONS, ...CAMPAIGN, ...FISTS, ...RARE].filter((w) => w.slot === slot && (!w.needs || this.has(w.needs)) && (!RARE.includes(w) || this.met.has(w.id))); }
  choose(id, save = true) {
    const slot = Object.hasOwn(weapon, id) ? weapon[id].slot : -1;
    if (slot < 0 || !this.options(slot).some((w) => w.id === id)) return false;
    this.loadout[slot] = id;
    if (save) this.save();
    return true;
  }
  /** You are carrying these, so from now on you know them. */
  meet(ids) {
    const fresh = RARE.filter((w) => ids.includes(w.id) && !this.met.has(w.id));
    for (const w of fresh) this.met.add(w.id);
    if (fresh.length) this.save();
  }
  usual() { this.loadout = [...START]; this.save(); }
  surprise(random = Math.random) { this.loadout = SLOTS.map((_, slot) => { const all = this.options(slot); return all[Math.floor(random() * all.length)].id; }); this.save(); }
}
