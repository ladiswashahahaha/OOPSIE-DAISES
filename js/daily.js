// The daily run: a run of waves mode where chance is the same for everybody who plays on the same day.
// There is no server. Everything follows from the date, and the date changes at the same moment all over the world.
//
// Every question to chance ("which boss on wave 20?") has its own dice, made from the day, the question and the wave.
// So whatever you did before, the answer stays the same. Only what is decided in the middle of a fight, such as
// where an enemy runs or which attack a boss picks next, is still real chance: it depends on what you do anyway.
import { makeRng, randomSeedName } from './rng.js';

const SAVE = 'oopsie-daily', HOUR = 3600e3;

/** Which day it is, for everybody: a new one starts at midnight UTC. */
export const dayOf = (now) => new Date(now).toISOString().slice(0, 10);
export const dayName = (day) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
/** How long until the next one, in words. */
export function untilNext(now) {
  const left = 24 * HOUR - (now % (24 * HOUR)), h = Math.floor(left / HOUR), m = Math.ceil((left % HOUR) / 60e3);
  return h ? `${h} h${m && m < 60 ? ` ${m} min` : ''}` : `${m} min`;
}

/**
 * The dice for one question on one day. Use it like Math.random.
 * rank(id) is for picking a few things out of a list: every id has a fixed place in the queue, so two players
 * whose lists differ a little are still offered nearly the same.
 */
export function diceFor(day, what, n = 0) {
  const key = `${day}/${what}/${n}`, { next } = makeRng(key);
  return Object.assign(() => next(), { rank: (id) => makeRng(`${key}/${id}`).next() });
}
export const mapOf = (day) => randomSeedName(diceFor(day, 'map'));

export class Daily {
  /** storage: localStorage or null. link: where friends can play it too. */
  constructor(storage, link, now = () => Date.now()) { Object.assign(this, { storage, link, now, running: null, saved: null }); }

  /** The dice for something chance decides. Outside a daily run that is just chance. */
  dice(what, n) { return this.running ? diceFor(this.running.day, what, n) : Math.random; }

  /** Today's try, or null if you still have it: { day, wave, text } */
  get tried() {
    let last = this.saved;
    try { last = JSON.parse(this.storage?.getItem(SAVE)) ?? last; } catch { /* never mind */ }
    return last?.day === dayOf(this.now()) && Number.isFinite(last.wave) ? last : null;
  }
  save(result) {
    this.saved = result;
    try { this.storage?.setItem(SAVE, JSON.stringify(result)); } catch { /* it counts until you close the page */ }
  }

  /** Returns the name of the first map, or null if you had your go. */
  start() {
    if (this.tried) return null;
    const day = dayOf(this.now());
    this.running = { day, name: dayName(day) };
    return mapOf(day);
  }
  /** A wave begins. From the first one on, today's try is used, also if you close the page. */
  reach(wave) { if (this.running) this.save({ day: this.running.day, wave, text: this.brief(wave) }); }
  /** It is over. text: what you can send to a friend. */
  finish(wave, text) {
    if (!this.running) return;
    this.save({ day: this.running.day, wave, text: text ?? this.brief(wave) });
    this.running = null;
  }
  /** You went off to do something else. What you reached still counts. */
  stop() { this.running = null; }
  brief(wave) { return `OOPSIE DAISIES\nDaily run, ${this.running.name}\nI reached wave ${wave}.\n${this.link}`; }
}
