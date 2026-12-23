// The game moves in steps of 1/120 second, and a screen hardly ever asks for a picture exactly on a step. Drawn as they
// stand, things would move two steps in one picture and one or three in the next, which looks like stuttering.
// So everything is drawn a little way between its last two steps. No graphics in here.
//
//   keep(things)      just before the last step of a picture: remembers where they are
//   show(k, draw)     puts them k (0 to 1) of the way from there to where they are now, draws, and puts them back
//
// The game itself never sees the places in between: hits, damage and timing are the same as without this.
const FAR = 2.5;   // metres in one step. Anything faster was put somewhere else, and doesn't slide there
const BIG = 1;     // for other numbers: more than this is a jump, or an angle that went full circle
const PLACE = new Set(['x', 'y', 'z']);
const DEEP = 4;
// What a thing knows about others. Those are remembered on their own, or not at all.
const NOT_ITS_OWN = new Set(['map', 'nav', 'api', 'prey', 'boss', 'input', 'support', 'events', 'tuning', 'crowd', 'target', 'link', 'game', 'battle', 'voice', 'script', 'stats', 'own', 'traits', 'trail', 'health', 'maxHealth', 'g', 'on', 'path', 'met', 'graves', 'last']);

const plain = (v) => v !== null && typeof v === 'object' && !(v instanceof Map) && !(v instanceof Set) && !ArrayBuffer.isView(v);
const moodOf = (thing) => thing.state ?? thing.act;

export class Between {
  constructor() { this.notes = []; this.seen = new Set(); }
  clear() { this.notes.length = 0; this.seen.clear(); }
  /** things: objects with numbers in them, also deeper down, or [object, names] for only a few of its numbers. */
  keep(things) {
    this.clear();
    for (const thing of things) if (Array.isArray(thing)) this.notes.push([thing[0], { keys: thing[1], values: thing[1].map((key) => thing[0][key]), parts: null, mood: undefined, few: true }]); else if (thing) this.list(thing);
  }
  /** Something that stays the same object from step to step. */
  list(thing, deep = 0) { if (!this.seen.has(thing) && deep <= DEEP) this.notes.push([thing, this.note(thing, deep)]); }
  note(thing, deep) {
    this.seen.add(thing);
    const note = { keys: [], values: [], parts: null, mood: moodOf(thing), x: thing.x, y: thing.y, z: thing.z };
    for (const key of Object.keys(thing)) {
      if (NOT_ITS_OWN.has(key)) continue;
      const v = thing[key];
      if (typeof v === 'number') { note.keys.push(key); note.values.push(v); continue; }
      if (!plain(v) || this.seen.has(v)) continue;
      if (Array.isArray(v)) { if (plain(v[0])) for (const o of v) if (plain(o)) this.list(o, deep + 1); } // things come and go, so their numbers in the row mean nothing
      else if (deep < DEEP) (note.parts ??= []).push([key, this.note(v, deep + 1)]); // by name, since many are made anew every step
    }
    return note;
  }
  show(k, draw) {
    if (!this.notes.length || k >= 1) return draw();
    const moved = [];
    for (const [thing, note] of this.notes) this.shift(thing, note, k, moved);
    try { return draw(); } finally { for (let i = moved.length - 3; i >= 0; i -= 3) moved[i][moved[i + 1]] = moved[i + 2]; }
  }
  shift(thing, { keys, values, parts, mood, few, x, y, z }, k, moved) {
    const changed = !few && moodOf(thing) !== mood; // on to the next move: its clock and the rest start again
    const gone = Math.abs(thing.x - x) > FAR || Math.abs(thing.y - y) > FAR || Math.abs(thing.z - z) > FAR;
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i], from = values[i], now = thing[key], by = now - from;
      if (!by || typeof now !== 'number' || !Number.isFinite(by)) continue;
      if (PLACE.has(key) ? gone : changed || Math.abs(by) > BIG || (key === 'clock' && by < 0) || (Number.isInteger(now) && Number.isInteger(from))) continue;
      moved.push(thing, key, now);
      thing[key] = from + by * k;
    }
    if (parts) for (const [key, part] of parts) if (plain(thing[key])) this.shift(thing[key], part, k, moved);
  }
}
